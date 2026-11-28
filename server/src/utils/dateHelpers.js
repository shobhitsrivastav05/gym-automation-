import { Member } from '../models/Member.js';

export function calculateExpiryDate(startDateInput, durationValue, durationUnit = 'months') {
  const start = new Date(startDateInput);
  if (Number.isNaN(start.getTime())) {
    throw new Error('Invalid membership start date');
  }
  const expiry = new Date(start);
  if (durationUnit === 'days') {
    expiry.setDate(expiry.getDate() + Number(durationValue));
  } else {
    expiry.setMonth(expiry.getMonth() + Number(durationValue));
  }
  return expiry;
}

export function formatDateKey(dateInput = new Date()) {
  const d = new Date(dateInput);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function startOfToday() {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
}

export async function syncExpiredMemberships() {
  const today = startOfToday();
  const result = await Member.updateMany(
    {
      status: 'Active',
      membershipExpiryDate: { $lt: today },
    },
    { $set: { status: 'Expired' } }
  );
  return result.modifiedCount || 0;
}
