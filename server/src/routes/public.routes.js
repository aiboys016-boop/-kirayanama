import { Router } from 'express';
import { z } from 'zod';
import * as reviewCtrl from '../controllers/review.controller.js';
import * as ctrl from '../controllers/public.controller.js';
import { validate } from '../middleware/validate.middleware.js';

const reviewBody = z.object({
  rating: z.coerce.number().int().min(1, 'Rating must be between 1 and 5').max(5, 'Rating must be between 1 and 5'),
  categories: z
    .object({
      cleanliness: z.coerce.number().int().min(1).max(5).optional(),
      food: z.coerce.number().int().min(1).max(5).optional(),
      safety: z.coerce.number().int().min(1).max(5).optional(),
      facilities: z.coerce.number().int().min(1).max(5).optional(),
      owner: z.coerce.number().int().min(1).max(5).optional(),
      value: z.coerce.number().int().min(1).max(5).optional(),
    })
    .optional(),
  comment: z.string().trim().max(1000, 'Comment must be under 1000 characters').optional(),
  roomNumber: z.string().trim().max(20).optional(),
  durationMonths: z.coerce.number().min(0).max(120).optional().or(z.literal('')),
  isAnonymous: z.boolean().optional(),
  authorName: z.string().trim().max(100).optional(),
});

// Unauthenticated, read-only endpoints (e.g. QR receipt verification).
const router = Router();

router.get('/config', ctrl.config);
router.get('/pgs', reviewCtrl.listPgs);
router.get('/pgs/:slug/reviews', reviewCtrl.listReviews);
router.post('/pgs/:slug/reviews', validate(reviewBody), reviewCtrl.createReview);
router.get('/org/:slug', ctrl.orgInfo);
router.get('/verify/:id', ctrl.verifyReceipt);
router.get('/pay/:token', ctrl.getPayPage);
router.post('/pay/:token/claim', ctrl.claimPayment);

export default router;
