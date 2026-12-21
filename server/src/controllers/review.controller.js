import { ApiError, asyncHandler } from '../middleware/error.middleware.js';
import Review, { REVIEW_CATEGORIES } from '../models/Review.js';
import Organization from '../models/Organization.js';
import Room from '../models/Room.js';
import User from '../models/User.js';
import { validatePhone, last10Digits } from '../lib/phoneValidation.js';

/** GET /api/public/pgs — list all active PGs for browsing/comparison. */
export const listPgs = asyncHandler(async (req, res) => {
  const { area, minRent, maxRent, sort } = req.query;

  const orgs = await Organization.find({ isActive: true })
    .select('name slug propertyType phone')
    .sort({ name: 1 })
    .lean();

  // Enrich each org with room/rent/review data.
  const enriched = await Promise.all(
    orgs.map(async (org) => {
      const rooms = await Room.find({ orgId: org._id, status: { $ne: 'maintenance' } })
        .select('capacity assignedTenants rentAmount roomNumber floor')
        .lean();
      const freeBeds = rooms.reduce((n, r) => n + Math.max(0, r.capacity - (r.assignedTenants?.length || 0)), 0);
      const rents = rooms.map((r) => r.rentAmount).filter(Boolean);
      const rentFrom = rents.length ? Math.min(...rents) : null;
      const rentTo = rents.length ? Math.max(...rents) : null;

      const reviews = await Review.find({ orgId: org._id, isVisible: true, isApproved: true })
        .select('rating')
        .lean();
      const avgRating = reviews.length
        ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
        : null;
      const reviewCount = reviews.length;

      return {
        ...org,
        freeBeds,
        rentFrom,
        rentTo,
        roomCount: rooms.length,
        avgRating,
        reviewCount,
      };
    }),
  );

  // Filters
  let result = enriched;
  if (minRent) result = result.filter((p) => p.rentFrom != null && p.rentFrom >= Number(minRent));
  if (maxRent) result = result.filter((p) => p.rentFrom != null && p.rentFrom <= Number(maxRent));
  if (sort === 'rating') {
    result.sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0));
  } else if (sort === 'rent_low') {
    result.sort((a, b) => (a.rentFrom || 999999) - (b.rentFrom || 999999));
  } else if (sort === 'free_beds') {
    result.sort((a, b) => b.freeBeds - a.freeBeds);
  }

  res.json({ success: true, data: { pgs: result, total: result.length } });
});

/** GET /api/public/pgs/:slug/reviews — get reviews for a specific PG. */
export const listReviews = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').toLowerCase().trim();
  const org = await Organization.findOne({ slug, isActive: true }).lean();
  if (!org) throw new ApiError(404, 'PG not found');

  const { sort } = req.query;
  const q = { orgId: org._id, isVisible: true, isApproved: true };

  let reviews = await Review.find(q)
    .select('rating categories comment roomNumber durationMonths isAnonymous authorName createdAt')
    .sort(sort === 'low' ? { rating: 1, createdAt: -1 } : { rating: -1, createdAt: -1 })
    .lean();

  // Compute summary
  const all = await Review.find({ orgId: org._id, isVisible: true, isApproved: true })
    .select('rating categories')
    .lean();

  const summary = {
    total: all.length,
    avgRating: all.length
      ? Math.round((all.reduce((s, r) => s + r.rating, 0) / all.length) * 10) / 10
      : null,
    breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    categories: {},
  };
  for (const r of all) {
    summary.breakdown[r.rating] = (summary.breakdown[r.rating] || 0) + 1;
    for (const cat of REVIEW_CATEGORIES) {
      if (r.categories?.[cat] != null) {
        if (!summary.categories[cat]) summary.categories[cat] = { sum: 0, count: 0 };
        summary.categories[cat].sum += r.categories[cat];
        summary.categories[cat].count += 1;
      }
    }
  }
  for (const cat of REVIEW_CATEGORIES) {
    const c = summary.categories[cat];
    summary.categories[cat] = c ? Math.round((c.sum / c.count) * 10) / 10 : null;
  }

  // PG info for header
  const rooms = await Room.find({ orgId: org._id, status: { $ne: 'maintenance' } })
    .select('capacity assignedTenants rentAmount')
    .lean();
  const freeBeds = rooms.reduce((n, r) => n + Math.max(0, r.capacity - (r.assignedTenants?.length || 0)), 0);
  const rents = rooms.map((r) => r.rentAmount).filter(Boolean);

  res.json({
    success: true,
    data: {
      pg: {
        name: org.name,
        slug: org.slug,
        propertyType: org.propertyType,
        phone: org.phone || '',
        freeBeds,
        rentFrom: rents.length ? Math.min(...rents) : null,
      },
      summary,
      reviews,
    },
  });
});

/** POST /api/public/pgs/:slug/reviews — submit a review (no auth required). */
export const createReview = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').toLowerCase().trim();
  const org = await Organization.findOne({ slug, isActive: true });
  if (!org) throw new ApiError(404, 'PG not found');

  const { rating, categories, comment, roomNumber, durationMonths, isAnonymous, authorName } = req.body;

  if (!rating || rating < 1 || rating > 5) {
    throw new ApiError(422, 'Rating must be between 1 and 5');
  }

  // Validate categories if provided
  const catObj = {};
  for (const cat of REVIEW_CATEGORIES) {
    if (categories?.[cat] != null) {
      const v = Number(categories[cat]);
      if (v >= 1 && v <= 5) catObj[cat] = v;
    }
  }

  // Get reviewer name — from auth user or anonymous input
  let reviewerName = 'Anonymous';
  let reviewerId = null;
  if (req.user) {
    reviewerId = req.user._id;
    reviewerName = req.user.name || 'Anonymous';
  } else if (!isAnonymous && authorName) {
    reviewerName = String(authorName).trim().slice(0, 100);
  }

  const review = await Review.create({
    orgId: org._id,
    tenantId: reviewerId,
    rating: Number(rating),
    categories: catObj,
    comment: String(comment || '').trim().slice(0, 1000),
    roomNumber: String(roomNumber || '').trim().slice(0, 20),
    durationMonths: durationMonths != null && durationMonths !== '' ? Number(durationMonths) : null,
    isAnonymous: !!isAnonymous || !req.user,
    authorName: isAnonymous && !req.user ? 'Anonymous' : reviewerName,
  });

  res.status(201).json({ success: true, data: { review } });
});

/** GET /api/reviews (admin) — list reviews for the current org. */
export const listOrgReviews = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const q = { orgId: req.user.orgId };
  if (status === 'hidden') q.isApproved = false;
  else if (status === 'visible') q.isApproved = true;

  const reviews = await Review.find(q)
    .populate('tenantId', 'name phone')
    .sort({ createdAt: -1 })
    .lean();

  const all = await Review.find({ orgId: req.user.orgId })
    .select('rating')
    .lean();
  const avgRating = all.length
    ? Math.round((all.reduce((s, r) => s + r.rating, 0) / all.length) * 10) / 10
    : null;

  res.json({
    success: true,
    data: {
      reviews,
      total: reviews.length,
      avgRating,
      totalCount: all.length,
    },
  });
});

/** PATCH /api/reviews/:id/visibility — owner hides/approves a review. */
export const updateReviewVisibility = asyncHandler(async (req, res) => {
  const review = await Review.findOne({ _id: req.params.id, orgId: req.user.orgId });
  if (!review) throw new ApiError(404, 'Review not found');

  review.isApproved = req.body.approved !== undefined ? !!req.body.approved : !review.isApproved;
  await review.save();

  res.json({ success: true, data: { review } });
});

/** DELETE /api/reviews/:id (admin) — soft delete a review. */
export const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findOne({ _id: req.params.id, orgId: req.user.orgId });
  if (!review) throw new ApiError(404, 'Review not found');

  review.isVisible = false;
  review.isApproved = false;
  await review.save();

  res.json({ success: true, data: { id: review._id } });
});
