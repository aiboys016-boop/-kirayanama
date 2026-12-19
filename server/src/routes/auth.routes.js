import { Router } from 'express';
import * as ctrl from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { upload } from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  updateProfileSchema,
} from '../validators/auth.validators.js';

const router = Router();

router.post('/register', validate(registerSchema), ctrl.register);
router.post('/login', validate(loginSchema), ctrl.login);
router.post('/login/mfa', ctrl.loginMfa);
router.post('/refresh', ctrl.refresh);
router.post('/demo', ctrl.demoLogin);
router.post('/logout', ctrl.logout);
router.post('/forgot-password', validate(forgotPasswordSchema), ctrl.forgotPassword);
router.post('/reset-password', validate(resetPasswordSchema), ctrl.resetPassword);

// Shared demo accounts: nobody may lock others out (email / password / 2FA / delete).
const DEMO_EMAILS = ['owner@kirayanama.in', 'tenant@kirayanama.in', 'staff@kirayanama.in'];
const demoGuard = (req, _res, next) => {
  if (process.env.DEMO_MODE === '1' && process.env.NODE_ENV !== 'test' && DEMO_EMAILS.includes(req.user?.email)) {
    const err = new Error('This is the shared demo account — this setting is locked in the demo.');
    err.statusCode = 403;
    return next(err);
  }
  return next();
};

router.get('/me', protect, ctrl.me);
router.put('/profile', protect, validate(updateProfileSchema), ctrl.updateProfile);
router.put('/avatar', protect, upload.single('avatar'), ctrl.uploadAvatar);
router.put('/change-password', protect, demoGuard, validate(changePasswordSchema), ctrl.changePassword);

// Two-factor auth
router.post('/mfa/setup', protect, ctrl.mfaSetup);
router.post('/mfa/enable', protect, demoGuard, ctrl.mfaEnable);
router.post('/mfa/disable', protect, ctrl.mfaDisable);

// DPDP data rights
router.get('/export-data', protect, ctrl.exportData);
router.delete('/account', protect, demoGuard, ctrl.deleteAccount);

export default router;
