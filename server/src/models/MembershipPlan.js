import mongoose from 'mongoose';

const membershipPlanSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Plan name is required'],
      unique: true,
      trim: true,
    },
    durationValue: {
      type: Number,
      required: [true, 'Duration value is required'],
      min: [1, 'Duration must be at least 1'],
    },
    durationUnit: {
      type: String,
      enum: ['days', 'months'],
      default: 'months',
    },
    price: {
      type: Number,
      required: [true, 'Plan price is required'],
      min: [0, 'Price cannot be negative'],
    },
    monthlyEquivalent: {
      type: Number,
      min: 0,
      default: 0,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    features: {
      type: [String],
      default: [],
    },
    isCustom: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

membershipPlanSchema.pre('save', function (next) {
  if (this.durationUnit === 'months' && this.durationValue > 0) {
    this.monthlyEquivalent = Math.round(this.price / this.durationValue);
  } else if (this.durationUnit === 'days' && this.durationValue > 0) {
    this.monthlyEquivalent = Math.round((this.price / this.durationValue) * 30);
  }
  next();
});

export const MembershipPlan = mongoose.model('MembershipPlan', membershipPlanSchema);
