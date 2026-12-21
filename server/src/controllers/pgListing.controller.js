import { ApiError, asyncHandler } from '../middleware/error.middleware.js';
import PgListing from '../models/PgListing.js';

/* ── Helpers ───────────────────────────────────────────────────────────── */

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function toPublic(listing) {
  // Strip nothing sensitive here — PgListing is discovery-facing by design.
  return listing;
}

/* ── Admin CRUD ───────────────────────────────────────────────────────── */

export const listListings = asyncHandler(async (req, res) => {
  const { cluster } = req.query;
  const filter = { isActive: true };
  if (cluster) filter.cluster = String(cluster).trim();
  const listings = await PgListing.find(filter).sort({ foodRate: -1, createdAt: -1 }).lean();
  res.json({ success: true, data: listings.map(toPublic) });
});

export const getListing = asyncHandler(async (req, res) => {
  const listing = await PgListing.findOne({ slug: String(req.params.slug || '').toLowerCase().trim(), isActive: true }).lean();
  if (!listing) throw new ApiError(404, 'PG listing not found');
  res.json({ success: true, data: toPublic(listing) });
});

export const createListing = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const slug = slugify(body.name || body.slug) || `pg-${Date.now()}`;
  const existing = await PgListing.findOne({ slug }).lean();
  if (existing) throw new ApiError(409, 'A listing with this name already exists');

  const listing = await PgListing.create({
    ...body,
    slug,
    isActive: body.isActive ?? true,
  });
  res.status(201).json({ success: true, data: toPublic(listing.toObject()) });
});

export const updateListing = asyncHandler(async (req, res) => {
  const listing = await PgListing.findOne({ slug: String(req.params.slug || '').toLowerCase().trim() });
  if (!listing) throw new ApiError(404, 'PG listing not found');
  const body = { ...req.body };
  if (body.name) {
    const newSlug = slugify(body.name);
    if (newSlug && newSlug !== listing.slug) {
      const clash = await PgListing.findOne({ slug: newSlug }).lean();
      if (clash) throw new ApiError(409, 'Another listing already uses that name');
      listing.slug = newSlug;
    }
    delete body.slug;
  }
  Object.assign(listing, body);
  await listing.save();
  res.json({ success: true, data: toPublic(listing.toObject()) });
});

export const deleteListing = asyncHandler(async (req, res) => {
  const listing = await PgListing.findOne({ slug: String(req.params.slug || '').toLowerCase().trim() });
  if (!listing) throw new ApiError(404, 'PG listing not found');
  await listing.deleteOne();
  res.json({ success: true, data: { slug: listing.slug } });
});

/* ── Public discovery ────────────────────────────────────────────────── */

export const publicListings = asyncHandler(async (req, res) => {
  const { cluster } = req.query;
  const filter = { isActive: true };
  if (cluster) filter.cluster = String(cluster).trim();
  const listings = await PgListing.find(filter).sort({ foodRate: -1, createdAt: -1 }).lean();
  res.json({ success: true, data: listings.map(toPublic) });
});
