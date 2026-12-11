import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const claimSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
    },
    lostItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      default: null,
    },
    claimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    answers: {
      identifyingDetails: {
        type: String,
        required: true,
        trim: true,
        maxlength: 1000,
      },
      whereLost: {
        type: String,
        required: true,
        trim: true,
        maxlength: 300,
      },
      whenLost: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200,
      },
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'completed', 'withdrawn'],
      default: 'pending',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    decidedAt: {
      type: Date,
      default: null,
    },
    handoverCode: {
      type: String,
      select: false,
    },
    handoverAttempts: {
      type: Number,
      default: 0,
    },
    handoverLockedUntil: {
      type: Date,
      default: null,
    },
    messages: {
      type: [messageSchema],
      default: [],
    },
  },
  { timestamps: true }
);

claimSchema.index(
  { item: 1, claimant: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'approved'] } },
  }
);

export const Claim = mongoose.model('Claim', claimSchema);
