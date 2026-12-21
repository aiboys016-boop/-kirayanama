import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/review.controller.js';
import { protect, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';

const REVIEW_CATEGORIES = ['cleanliness', 'food', 'safety', 'facilities', 'owner', 'value'];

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

const visibilityBody = z.object({
  approved: z.boolean().optional(),
});

const router = Router();

// PUBLIC — no auth required
router.get('/pgs', ctrl.listPgs);
router.get('/pgs/:slug/reviews', ctrl.listReviews);
router.post('/pgs/:slug/reviews', validate(reviewBody), ctrl.createReview);

// Authenticated — owner/admin only
router.use(protect);
router.get('/', authorize('admin'), ctrl.listOrgReviews);
router.patch('/:id/visibility', authorize('admin'), validate(visibilityBody), ctrl.updateReviewVisibility);
router.delete('/:id', authorize('admin'), ctrl.deleteReview);

export default router;
