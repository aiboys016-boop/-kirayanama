import { Router } from 'express';
import * as ctrl from '../controllers/platform.controller.js';
import { protect } from '../middleware/auth.middleware.js';

const router = Router();
router.use(protect, ctrl.requirePlatform);
router.get('/orgs', ctrl.listOrgs);
router.put('/orgs/:id/plan', ctrl.setPlan);
router.put('/orgs/:id/trial', ctrl.extendTrial);
router.put('/orgs/:id/active', ctrl.setActive);
router.post('/orgs/:id/reset-owner-password', ctrl.resetOwnerPassword);
export default router;
