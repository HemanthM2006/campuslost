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
