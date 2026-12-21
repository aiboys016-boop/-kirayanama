import mongoose from 'mongoose';

/**
 * PgListing — a curated, discovery-facing entry for a PG.
 *
 * This is the "marketing/discovery" view of a PG, separate from the
 * operational Room/Rent data. The owner manages these from the Kirayanama
 * admin; the public /api/public/pgs endpoint serves them to the Find PG
 * discovery page. One backend, two surfaces.
 *
 * Keep fields flat and matching what the frontend card/detail sheet renders,
 * so the discovery page never needs to join operational data.
 */

const mealEntrySchema = new mongoose.Schema(
  {
    time: { type: String, required: true, trim: true, maxlength: 40 },
    emoji: { type: String, default: '', maxlength: 8 },
    items: { type: String, required: true, trim: true, maxlength: 200 },
  },
  { _id: false }
);

const menuItemSchema = new mongoose.Schema(
  {
    emoji: { type: String, default: '', maxlength: 8 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slot: { type: String, required: true, trim: true, maxlength: 40 },
    price: { type: String, required: true, trim: true, maxlength: 40 },
  },
  { _id: false }
);

const reviewSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    ago: { type: String, default: '', trim: true, maxlength: 40 },
  },
  { _id: false }
);

const pgListingSchema = new mongoose.Schema(
  {
    // Identity
    name: { type: String, required: [true, 'Listing name is required'], trim: true, maxlength: 120, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null },

    // Classification
    gender: { type: String, enum: ['girls', 'boys', 'coed'], required: true, default: 'girls' },
    type: { type: String, enum: ['PG', 'Hostel'], default: 'PG' },
    verified: { type: Boolean, default: true },
    availability: { type: String, enum: ['available', 'limited', 'full'], default: 'available', index: true },

    // Cover (CSS gradient fallback if no photo)
    cover: { type: String, default: '', trim: true, maxlength: 200 },

    // Pricing & food (the food-first differentiator)
    price: { type: Number, required: true, min: 0 },
    deposit: { type: Number, required: true, min: 0, default: 0 },
    notice: { type: Number, required: true, min: 0, default: 15 },
    food: { type: String, enum: ['Included', 'Optional', 'Not available'], default: 'Included' },
    foodPrice: { type: Number, default: 0, min: 0 },
    foodRate: { type: Number, min: 1, max: 5, default: 4.5 },
    foodline: { type: String, required: true, trim: true, maxlength: 160 },

    // Location
    distanceKm: { type: Number, required: true, min: 0, default: 1 },
    distance: { type: String, required: true, trim: true, maxlength: 80 },
    eta: { type: String, required: true, trim: true, maxlength: 40 },
    cluster: { type: String, default: 'Haldwani', trim: true, maxlength: 60, index: true },

    // Tags, sharing, amenities
    tags: [{ type: String, trim: true, maxlength: 60 }],
    sharing: [{ type: String, trim: true, maxlength: 40 }],
    amenities: [{ type: String, trim: true, maxlength: 40 }],

    // Food detail
    meals: [mealEntrySchema],
    menu: [menuItemSchema],
    reviews: [reviewSchema],
    feats: [{ type: String, trim: true, maxlength: 80 }],

    // Owner contact
    owner: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },

    // Moderation
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

pgListingSchema.index({ cluster: 1, isActive: 1, verified: 1 });

const PgListing = mongoose.model('PgListing', pgListingSchema);

export default PgListing;
