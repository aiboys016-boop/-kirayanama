import mongoose from 'mongoose';
import { tenantPlugin } from '../lib/tenantPlugin.js';

/** Review categories — tenants rate their PG across these dimensions. */
export const REVIEW_CATEGORIES = ['cleanliness', 'food', 'safety', 'facilities', 'owner', 'value'];

const reviewSchema = new mongoose.Schema(
  {
    // Which org (PG/hostel) this review belongs to.
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },

    // Who left the review. Can be null for anonymous submissions from the
    // public form; if present, the tenant is linked.
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

    // Overall star rating (1-5) plus per-category ratings.
    rating: { type: Number, required: true, min: 1, max: 5 },
    categories: {
      cleanliness: { type: Number, min: 1, max: 5, default: null },
      food: { type: Number, min: 1, max: 5, default: null },
      safety: { type: Number, min: 1, max: 5, default: null },
      facilities: { type: Number, min: 1, max: 5, default: null },
      owner: { type: Number, min: 1, max: 5, default: null },
      value: { type: Number, min: 1, max: 5, default: null },
    },

    // The review text (public).
    comment: { type: String, trim: true, maxlength: 1000, default: '' },

    // Optional — which room/floor the reviewer stayed on. Kept minimal.
    roomNumber: { type: String, trim: true, maxlength: 20, default: '' },
    durationMonths: { type: Number, min: 0, max: 120, default: null },

    // Anonymous reviews are shown with a masked name (e.g. "M. Sharma").
    isAnonymous: { type: Boolean, default: false },

    // Reviewer display name (masked if anonymous).
    authorName: { type: String, trim: true, maxlength: 100, default: 'Anonymous' },

    // Soft delete — removed reviews stay in DB but are hidden from public.
    isVisible: { type: Boolean, default: true, index: true },

    // Approval workflow — owner can hide inappropriate reviews.
    isApproved: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

// Index for sorting by rating / date on a single org.
reviewSchema.index({ orgId: 1, isVisible: 1, isApproved: 1, rating: -1, createdAt: -1 });
reviewSchema.index({ orgId: 1, isVisible: 1, isApproved: 1, createdAt: -1 });

reviewSchema.plugin(tenantPlugin);

export default mongoose.model('Review', reviewSchema);
