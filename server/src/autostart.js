/**
 * Zero-config start for hosts like Render.
 *
 * Fills sensible defaults so the app boots with NO environment variables:
 *   - no MONGO_URI  → demo mode (built-in in-memory DB, demo PG seeded, /demo links on)
 *   - MONGO_URI set → real mode (data kept in that database)
 *   - JWT secrets   → derived from MONGO_URI when present (stable across restarts),
 *                     otherwise random per boot (fine: demo data resets on boot anyway)
 * Anything you set yourself in the host's Environment always wins.
 */
import crypto from 'node:crypto';

const env = process.env;
const def = (k, v) => { if (env[k] === undefined || env[k] === '') env[k] = v; };
const onHost = !!(env.RENDER || env.RENDER_EXTERNAL_URL || env.KOYEB_APP_NAME || env.RAILWAY_ENVIRONMENT || env.PORT);

if (onHost) {
  def('NODE_ENV', 'production');
  const real = !!env.MONGO_URI;
  def('USE_MEMORY_DB', real ? 'false' : 'true');
  def('DEMO_MODE', '1'); // shared demo PG + /demo links (reset nightly, real PGs untouched)
  def('SEED_ON_BOOT', 'true');
  def('KEEP_AWAKE', '1');
  def('BUSINESS_NAME', 'Kirayanama');
  const seed = real ? env.MONGO_URI : crypto.randomBytes(32).toString('hex');
  const derive = (label) => crypto.createHash('sha256').update(`kirayanama:${label}:${seed}`).digest('hex');
  def('JWT_ACCESS_SECRET', derive('access'));
  def('JWT_REFRESH_SECRET', derive('refresh'));
  const url = env.RENDER_EXTERNAL_URL || env.PUBLIC_URL || env.APP_URL;
  if (url) { def('PUBLIC_URL', url); def('APP_URL', url); }
  // Website and API share one address, so CORS is not needed for the app itself.
  // CLIENT_URL is only used for links in emails; fall back so boot never fails.
  def('CLIENT_URL', url || `http://localhost:${env.PORT || 5000}`);
  console.log(`🏠 Kirayanama autostart: ${real ? 'REAL database (MONGO_URI)' : 'DEMO mode (in-memory, resets on restart)'}`);
}

await import('./server.js');
