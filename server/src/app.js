import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { dbReady } from './config/db.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import { corsOrigins, isProduction, isTest } from './config/env.js';
import { sanitizeRequest } from './middleware/sanitize.middleware.js';

import authRoutes from './routes/auth.routes.js';
import roomRoutes from './routes/room.routes.js';
import tenantRoutes from './routes/tenant.routes.js';
import staffRoutes from './routes/staff.routes.js';
import rentRoutes from './routes/rent.routes.js';
import complaintRoutes from './routes/complaint.routes.js';
import noticeRoutes from './routes/notice.routes.js';
import visitorRoutes from './routes/visitor.routes.js';
import foodMenuRoutes from './routes/foodMenu.routes.js';
import documentRoutes from './routes/document.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import reportRoutes from './routes/report.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import expenseRoutes from './routes/expense.routes.js';
import leadRoutes from './routes/lead.routes.js';
import settlementRoutes from './routes/settlement.routes.js';
import occupancyRoutes from './routes/occupancy.routes.js';
import bookingRoutes from './routes/booking.routes.js';
import settingsRoutes from './routes/settings.routes.js';
import vendorRoutes from './routes/vendor.routes.js';
import workOrderRoutes from './routes/workorder.routes.js';
import inspectionRoutes from './routes/inspection.routes.js';
import attendanceRoutes from './routes/attendance.routes.js';
import payrollRoutes from './routes/payroll.routes.js';
import assetRoutes from './routes/asset.routes.js';
import approvalRoutes from './routes/approval.routes.js';
import agreementRoutes from './routes/agreement.routes.js';
import recycleBinRoutes from './routes/recyclebin.routes.js';
import publicRoutes from './routes/public.routes.js';
import platformRoutes from './routes/platform.routes.js';
import billingRoutes from './routes/billing.routes.js';
import searchRoutes from './routes/search.routes.js';
import auditRoutes from './routes/audit.routes.js';
import reviewRoutes from './routes/review.routes.js';
import businessRoutes from './routes/business.routes.js';
import { handleWebhook } from './controllers/billing.controller.js';

import { errorHandler, notFound } from './middleware/error.middleware.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();

// Trust the first proxy hop (nginx / Render / Vercel) so req.ip, rate-limiting
// and secure cookies work correctly behind a reverse proxy.
app.set('trust proxy', 1);

// ── Security & parsing ────────────────────────────────────────────────
// CSP tuned for the app's real dependencies: Razorpay checkout, Cloudinary
// images, inline styles (Tailwind/framer-motion). script-src stays tight (no
// unsafe-inline) — the main XSS lever. connect-src allows https so a split
// deploy (SPA on Vercel, API on Render) still reaches its API.
// ALLOW_EMBED lets the app be shown inside another site's frame (e.g. a live
// preview window or a demo embedded on your own website). Value: '*' or a
// space-separated list of origins. Unset = never embeddable (safest).
const embed = (process.env.ALLOW_EMBED || '').trim();
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  frameguard: embed ? false : { action: 'sameorigin' },
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://checkout.razorpay.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
      fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
      connectSrc: ["'self'", 'https:'],
      frameSrc: ["'self'", 'https://checkout.razorpay.com', 'https://api.razorpay.com'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: embed ? embed.split(/\s+/) : ["'none'"],
    },
  },
}));
app.use(compression());
if (!isTest) app.use(morgan(isProduction ? 'combined' : 'dev'));
app.use(
  cors({
    origin: corsOrigins(),
    credentials: true,
  }),
);
// Razorpay webhook needs the RAW body for HMAC verification, so it is mounted
// BEFORE the JSON parser (which would otherwise consume and re-stringify it).
app.post('/api/billing/webhook', express.raw({ type: '*/*' }), handleWebhook);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb', parameterLimit: 100 }));
app.use(cookieParser());
app.use(sanitizeRequest); // strip NoSQL operator keys ($, .) from inputs

// Real visitor IP. On Render the request passes Cloudflare + Render's load
// balancer, so req.ip is an internal proxy address SHARED by every user — which
// made all users exhaust one rate-limit bucket ("Too many requests"). Prefer the
// headers the edge sets with the true client address.
function clientIp(req) {
  const h = req.headers;
  const xff = typeof h['x-forwarded-for'] === 'string' ? h['x-forwarded-for'].split(',')[0].trim() : '';
  return h['cf-connecting-ip'] || h['true-client-ip'] || xff || req.ip || 'unknown';
}

// Rate limiting (disabled under test to keep suites deterministic).
if (!isTest) {
  // Broad guard across the whole API.
  app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    // A whole PG often shares one WiFi IP, and every open tab polls — be generous.
    max: 5000,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: clientIp,
    validate: false,
    skip: (req) => req.path === '/health' || req.path === '/ready',
    message: { success: false, message: 'Too many requests — please slow down.' },
  }));
  // Stricter brute-force guard on auth endpoints.
  app.use('/api/auth', rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 50,
    standardHeaders: true,
    legacyHeaders: false,
    // A whole PG often shares one WiFi IP — count only failed attempts.
    skipSuccessfulRequests: true,
    keyGenerator: clientIp,
    validate: false,
    // Only password-guessing endpoints count. Session refresh, /me and the
    // one-tap demo fire on every page load and must never lock people out.
    skip: (req) => !/^\/(login|register|forgot-password|reset-password|mfa)/.test(req.path),
    message: { success: false, message: 'Too many attempts — try again in 15 minutes.' },
  }));
}

// Static uploads (dev local storage; swap for Cloudinary in prod)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── Routes ────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => res.json({ success: true, status: 'ok' }));
// Fail fast (instead of hanging) while the database is (re)connecting.
app.use('/api', (req, res, next) => {
  if (process.env.NODE_ENV === 'test' || dbReady() || req.path === '/ready' || req.path === '/public/config') return next();
  res.status(503).json({ success: false, message: 'Server is starting up — please try again in a few seconds.' });
});
// Readiness probe — only 200 once the DB connection is live (for k8s/load balancers).
app.get('/api/ready', (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ success: ready, status: ready ? 'ready' : 'connecting' });
});
app.use('/api/public', publicRoutes); // unauthenticated (QR receipt verification)
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/tenants', tenantRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/rents', rentRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/notices', noticeRoutes);
app.use('/api/visitors', visitorRoutes);
app.use('/api/food-menu', foodMenuRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/settlements', settlementRoutes);
app.use('/api/occupancy', occupancyRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/vendors', vendorRoutes);
app.use('/api/work-orders', workOrderRoutes);
app.use('/api/inspections', inspectionRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/approvals', approvalRoutes);
app.use('/api/agreements', agreementRoutes);
app.use('/api/recyclebin', recycleBinRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/platform', platformRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/audit-logs', auditRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/businesses', businessRoutes);

// ── Single-service deploy: serve the built SPA (client/dist) ──────────
// One Render/VM service = API + website on the same origin (no CORS, no
// cookie headaches). Skipped automatically when the build isn't present.
const CLIENT_DIST = process.env.CLIENT_DIST || path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(path.join(CLIENT_DIST, 'index.html'))) {
  app.use(express.static(CLIENT_DIST, { index: false, maxAge: '7d', setHeaders: (res, file) => {
    if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
  } }));
  app.get(/^\/(?!api\/|uploads\/).*/, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

// ── Errors ────────────────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

export default app;
