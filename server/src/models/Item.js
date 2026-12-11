import mongoose from 'mongoose';
import { CATEGORIES, FLOORS, ZONES, getCategory, getZone } from '../config/campus.js';

const imageSchema = new mongoose.Schema(
  {
    path: { type: String, required: true, trim: true },
    alt: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const itemSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['lost', 'found'],
      required: true,
    },
    refCode: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    category: {
      type: String,
      required: true,
      enum: CATEGORIES.map((c) => c.id),
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    color: {
      type: String,
      trim: true,
      maxlength: 40,
      default: '',
    },
    brand: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    zone: {
      type: String,
      required: true,
      enum: ZONES.map((z) => z.id),
    },
    floor: {
      type: String,
      enum: FLOORS.map((f) => f.id),
      default: undefined,
    },
    locationDetail: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    date: {
      type: Date,
      required: true,
      validate: {
        validator(value) {
          if (!(value instanceof Date) || Number.isNaN(value.getTime())) return false;
          return value.getTime() <= Date.now() + 5 * 60 * 1000;
        },
        message: 'Date cannot be in the future',
      },
    },
    images: {
      type: [imageSchema],
      default: [],
      validate: {
        validator(arr) {
          return Array.isArray(arr) && arr.length <= 3;
        },
        message: 'At most 3 images are allowed',
      },
    },
    hiddenDetail: {
      type: String,
      trim: true,
      maxlength: 300,
      select: false,
    },
    isSensitive: {
      type: Boolean,
      default: false,
    },
    // Cached text embedding for the learned matcher (never sent to clients).
    embedding: {
      type: [Number],
      select: false,
      default: undefined,
    },
    embeddingKey: {
      type: String,
      select: false,
      default: undefined,
    },
    heldAt: {
      type: String,
      enum: ['with-finder', 'at-desk'],
      default: undefined,
    },
    status: {
      type: String,
      enum: ['open', 'matched', 'claim-pending', 'returned', 'closed', 'expired'],
      default: 'open',
    },
    isHidden: {
      type: Boolean,
      default: false,
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
    approvedClaim: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Claim',
      default: null,
    },
    handover: {
      collectorUsn: { type: String, trim: true, maxlength: 40, default: '' },
      idVerified: { type: Boolean, default: false },
      handedOverBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      handedOverAt: { type: Date },
    },
  },
  { timestamps: true }
);

itemSchema.pre('validate', function preValidate() {
  const cat = getCategory(this.category);
  this.isSensitive = Boolean(cat?.sensitive);

  if (this.type === 'found') {
    if (this.isSensitive) {
      this.heldAt = 'at-desk';
    } else if (!this.heldAt) {
      this.heldAt = 'with-finder';
    }
  } else {
    this.heldAt = undefined;
    this.hiddenDetail = undefined;
  }

  if (this.floor === '' || this.floor === null) {
    this.floor = undefined;
  }

  if (this.floor !== undefined) {
    const zoneObj = getZone(this.zone);
    if (!zoneObj || !zoneObj.indoor) {
      this.invalidate('floor', 'Floor is only allowed for indoor zones');
    }
  }

  if (this.zone === 'other' && (!this.locationDetail || !this.locationDetail.trim())) {
    this.invalidate('locationDetail', 'Location detail is required when zone is other');
  }
});

itemSchema.index({ title: 'text', description: 'text', brand: 'text', color: 'text' });
itemSchema.index({ type: 1 });
itemSchema.index({ category: 1 });
itemSchema.index({ zone: 1 });
itemSchema.index({ status: 1 });
itemSchema.index({ isHidden: 1 });
itemSchema.index({ date: -1 });

export const Item = mongoose.model('Item', itemSchema);
