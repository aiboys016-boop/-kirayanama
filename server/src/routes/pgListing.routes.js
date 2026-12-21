import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/pgListing.controller.js';
import { protect, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';

const listingBody = z.object({
  name: z.string().trim().min(1).max(120),
  gender: z.enum(['girls', 'boys', 'coed']).optional(),
  type: z.enum(['PG', 'Hostel']).optional(),
  verified: z.boolean().optional(),
  availability: z.enum(['available', 'limited', 'full']).optional(),
  cover: z.string().trim().max(200).optional().default(''),
  price: z.coerce.number().min(0).optional(),
  deposit: z.coerce.number().min(0).optional().default(0),
  notice: z.coerce.number().min(0).optional().default(15),
  food: z.enum(['Included', 'Optional', 'Not available']).optional(),
  foodPrice: z.coerce.number().min(0).optional().default(0),
  foodRate: z.coerce.number().min(1).max(5).optional().default(4.5),
  foodline: z.string().trim().min(1).max(160).optional(),
  distanceKm: z.coerce.number().min(0).optional().default(1),
  distance: z.string().trim().min(1).max(80).optional(),
  eta: z.string().trim().min(1).max(40).optional(),
  cluster: z.string().trim().max(60).optional().default('Haldwani'),
  tags: z.array(z.string().trim().max(60)).optional().default([]),
  sharing: z.array(z.string().trim().max(40)).optional().default([]),
  amenities: z.array(z.string().trim().max(40)).optional().default([]),
  meals: z.array(z.object({
    time: z.string().trim().min(1).max(40),
    emoji: z.string().max(8).optional().default(''),
    items: z.string().trim().min(1).max(200),
  })).optional().default([]),
  menu: z.array(z.object({
    emoji: z.string().max(8).optional().default(''),
    name: z.string().trim().min(1).max(120),
    slot: z.string().trim().min(1).max(40),
    price: z.string().trim().min(1).max(40),
  })).optional().default([]),
  reviews: z.array(z.object({
    name: z.string().trim().min(1).max(80),
    rating: z.coerce.number().min(1).max(5),
    text: z.string().trim().min(1).max(500),
    ago: z.string().trim().max(40).optional().default(''),
  })).optional().default([]),
  feats: z.array(z.string().trim().max(80)).optional().default([]),
  owner: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().min(1).max(20).optional(),
  isActive: z.boolean().optional().default(true),
});

const router = Router();
router.use(protect);

// Admin: manage listings (owner manages from Kirayanama admin)
router.get('/', authorize('admin'), ctrl.listListings);
router.get('/:slug', authorize('admin'), ctrl.getListing);
router.post('/', authorize('admin'), validate(listingBody), ctrl.createListing);
router.put('/:slug', authorize('admin'), validate(listingBody.partial()), ctrl.updateListing);
router.delete('/:slug', authorize('admin'), ctrl.deleteListing);

export default router;
