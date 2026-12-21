import { Router } from 'express';
import { z } from 'zod';
import { protect, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import * as bizCtrl from '../controllers/business.controller.js';

const createBusinessBody = z.object({
  name: z.string().min(1, 'Business name is required').max(120).trim(),
  propertyType: z.enum(['pg', 'hostel']).default('pg'),
});

const router = Router();

// All business endpoints require an authenticated admin (owner).
router.use(protect, authorize('admin'));

router.get('/', bizCtrl.listBusinesses);
router.post('/', validate(createBusinessBody), bizCtrl.createBusiness);
router.post('/:id/switch', bizCtrl.switchBusiness);
router.put('/:id', bizCtrl.updateBusiness);
router.delete('/:id', bizCtrl.removeBusiness);

export default router;
