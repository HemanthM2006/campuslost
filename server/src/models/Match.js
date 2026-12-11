import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    lostItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
    },
    foundItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    breakdown: {
      category: { type: Number, required: true },
      text: { type: Number, required: true },
      location: { type: Number, required: true },
      date: { type: Number, required: true },
      attributes: { type: Number, required: true },
    },
    sharedWords: {
      type: [String],
      default: [],
    },
    // How sure the engine is: very-likely >= 85, likely >= 65, otherwise possible.
    tier: {
      type: String,
      enum: ['very-likely', 'likely', 'possible'],
      default: 'possible',
    },
    engine: {
      type: String,
      enum: ['ml', 'rules'],
      default: 'rules',
    },
    modelVersion: {
      type: String,
      default: '',
    },
    // Plain-language evidence shown with the match (built from public fields only).
    reasons: {
      type: [String],
      default: [],
    },
    // Score including the finder's private notes. Admin only: showing it to the
    // lost reporter would let them guess the private notes by editing their report.
    privateScore: {
      type: Number,
      min: 0,
      max: 100,
      select: false,
    },
    // Highest tier the lost reporter has been notified about.
    notifiedTier: {
      type: String,
      enum: ['', 'very-likely', 'likely', 'possible'],
      default: '',
    },
    status: {
      type: String,
      enum: ['suggested', 'dismissed', 'claimed'],
      default: 'suggested',
    },
    source: {
      type: String,
      enum: ['auto', 'finder-reported'],
      default: 'auto',
    },
  },
  { timestamps: true }
);

matchSchema.index({ lostItem: 1, foundItem: 1 }, { unique: true });

export const Match = mongoose.model('Match', matchSchema);
