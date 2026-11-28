import mongoose from 'mongoose';

const trainerSchema = new mongoose.Schema(
  {
    trainerId: {
      type: String,
      required: true,
      unique: true,
    },
    fullName: {
      type: String,
      required: [true, 'Trainer name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    specialization: {
      type: String,
      required: [true, 'Specialization is required'],
      trim: true,
    },
    salary: {
      type: Number,
      required: [true, 'Salary is required'],
      min: [0, 'Salary cannot be negative'],
    },
    availability: {
      type: String,
      enum: ['Available', 'In Session', 'On Leave', 'Off Duty'],
      default: 'Available',
    },
    shiftSchedule: {
      type: String,
      trim: true,
      default: 'Mon - Sat, 6:00 AM - 2:00 PM',
    },
    experienceYears: {
      type: Number,
      default: 1,
      min: 0,
    },
    bio: {
      type: String,
      trim: true,
      default: '',
    },
    assignedMembers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Member',
      },
    ],
  },
  { timestamps: true }
);

export const Trainer = mongoose.model('Trainer', trainerSchema);
