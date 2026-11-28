import mongoose from 'mongoose';

const membershipRenewalSchema = new mongoose.Schema(
  {
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true,
    },
    memberId: {
      type: String,
      required: true,
    },
    memberName: {
      type: String,
      required: true,
    },
    plan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MembershipPlan',
    },
    planName: {
      type: String,
      required: true,
    },
    previousExpiryDate: {
      type: Date,
    },
    newStartDate: {
      type: Date,
      required: true,
    },
    newExpiryDate: {
      type: Date,
      required: true,
    },
    fee: {
      type: Number,
      required: true,
      min: 0,
    },
    renewalType: {
      type: String,
      enum: ['New', 'Renewal', 'Plan Change'],
      default: 'Renewal',
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

export const MembershipRenewal = mongoose.model('MembershipRenewal', membershipRenewalSchema);
