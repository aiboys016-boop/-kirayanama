import { Router } from 'express';
import * as ctrl from '../controllers/public.controller.js';
import * as pgCtrl from '../controllers/pgListing.controller.js';

// Unauthenticated, read-only endpoints (e.g. QR receipt verification).
const router = Router();

router.get('/config', ctrl.config);
router.get('/org/:slug', ctrl.orgInfo);
router.get('/pgs', pgCtrl.publicListings); // discovery page listings (Kirayanama-linked)
router.get('/verify/:id', ctrl.verifyReceipt);
router.get('/pay/:token', ctrl.getPayPage);
router.post('/pay/:token/claim', ctrl.claimPayment);

export default router;
