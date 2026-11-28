import { User } from '../models/User.js';
import { MembershipPlan } from '../models/MembershipPlan.js';
import { Member } from '../models/Member.js';
import { Trainer } from '../models/Trainer.js';
import { Payment } from '../models/Payment.js';
import { Attendance } from '../models/Attendance.js';
import { MembershipRenewal } from '../models/MembershipRenewal.js';
import { Counter } from '../models/Counter.js';
import { formatDateKey } from './dateHelpers.js';

function addDays(base, days) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function addMonths(base, months) {
  const d = new Date(base);
  d.setMonth(d.getMonth() + months);
  return d;
}

export async function seedInitialData() {
  // 1. Ensure default admin & staff accounts exist
  const userCount = await User.countDocuments();
  let adminUser;
  if (userCount === 0) {
    adminUser = await User.create({
      name: 'Vikram Rathore',
      email: 'admin@ironpulse.gym',
      password: 'Password123!',
      role: 'super_admin',
      phone: '+91 98765 00001',
    });
    await User.create({
      name: 'Ananya Sharma',
      email: 'manager@ironpulse.gym',
      password: 'Password123!',
      role: 'manager',
      phone: '+91 98765 00002',
    });
    await User.create({
      name: 'Rohit Verma',
      email: 'staff@ironpulse.gym',
      password: 'Password123!',
      role: 'staff',
      phone: '+91 98765 00003',
    });
    console.log('[Seed] Created default admin & staff users');
  } else {
    adminUser = await User.findOne({ role: 'super_admin' });
  }

  // 2. Ensure default 5 membership plans exist
  const planCount = await MembershipPlan.countDocuments();
  let plans = [];
  if (planCount === 0) {
    plans = await MembershipPlan.insertMany([
      {
        name: '1 Month Plan',
        durationValue: 1,
        durationUnit: 'months',
        price: 1500,
        monthlyEquivalent: 1500,
        description: 'Flexible monthly gym floor & cardio access.',
        features: ['Full Gym Floor Access', 'Cardio Zone', 'Locker Room'],
        isCustom: false,
      },
      {
        name: '3 Months Plan',
        durationValue: 3,
        durationUnit: 'months',
        price: 4000,
        monthlyEquivalent: 1333,
        description: 'Quarterly commitment with basic fitness assessment.',
        features: ['Full Gym Floor Access', 'Cardio & Functional Zone', '1 Fitness Assessment'],
        isCustom: false,
      },
      {
        name: '6 Months Plan',
        durationValue: 6,
        durationUnit: 'months',
        price: 7500,
        monthlyEquivalent: 1250,
        description: 'Half-yearly transformation package with diet consultation.',
        features: ['All Equipment & Classes', 'Body Composition Scan', 'Diet Consultation'],
        isCustom: false,
      },
      {
        name: '12 Months Plan',
        durationValue: 12,
        durationUnit: 'months',
        price: 13500,
        monthlyEquivalent: 1125,
        description: 'Best value annual membership with VIP perks & guest passes.',
        features: ['Unlimited All-Access', 'Priority Trainer Support', '4 Guest Passes', 'Sauna & Recovery'],
        isCustom: false,
      },
      {
        name: 'Custom Membership Plan',
        durationValue: 45,
        durationUnit: 'days',
        price: 2200,
        monthlyEquivalent: 1467,
        description: 'Tailored duration & fee customized for individual goals.',
        features: ['Customizable Duration', 'Flexible Pricing', 'Custom Add-ons'],
        isCustom: true,
      },
    ]);
    console.log('[Seed] Created 5 standard membership plans');
  } else {
    plans = await MembershipPlan.find();
  }

  // 3. Only seed sample members/trainers/payments/attendance if database has no members yet
  const memberCount = await Member.countDocuments();
  if (memberCount > 0) return;

  const now = new Date();
  const planMap = Object.fromEntries(plans.map((p) => [p.name, p]));

  const trainers = await Trainer.insertMany([
    {
      trainerId: 'TRN-101',
      fullName: 'Arjun Malhotra',
      email: 'arjun.malhotra@ironpulse.gym',
      phone: '+91 98111 22334',
      specialization: 'Strength & Hypertrophy',
      salary: 45000,
      availability: 'Available',
      shiftSchedule: 'Mon - Sat, 6:00 AM - 2:00 PM',
      experienceYears: 7,
      bio: 'Certified CSCS specialist focused on powerlifting and lean muscle hypertrophy.',
    },
    {
      trainerId: 'TRN-102',
      fullName: 'Meera Nair',
      email: 'meera.nair@ironpulse.gym',
      phone: '+91 98222 33445',
      specialization: 'HIIT & Weight Loss',
      salary: 40000,
      availability: 'In Session',
      shiftSchedule: 'Mon - Sat, 7:00 AM - 3:00 PM',
      experienceYears: 5,
      bio: 'Metabolic conditioning and sustainable fat-loss transformation coach.',
    },
    {
      trainerId: 'TRN-103',
      fullName: 'Kabir Deshmukh',
      email: 'kabir.deshmukh@ironpulse.gym',
      phone: '+91 98333 44556',
      specialization: 'CrossFit & Mobility',
      salary: 42000,
      availability: 'Available',
      shiftSchedule: 'Mon - Sat, 2:00 PM - 10:00 PM',
      experienceYears: 6,
      bio: 'Functional athletics, Olympic lifts, and injury-prevention mobility coach.',
    },
    {
      trainerId: 'TRN-104',
      fullName: 'Sanya Kapoor',
      email: 'sanya.kapoor@ironpulse.gym',
      phone: '+91 98444 55667',
      specialization: 'Yoga & Core Conditioning',
      salary: 35000,
      availability: 'On Leave',
      shiftSchedule: 'Tue - Sun, 6:00 AM - 1:00 PM',
      experienceYears: 4,
      bio: 'Vinyasa flow, breathwork, and athletic core stability instructor.',
    },
  ]);

  const sampleMembers = [
    {
      memberId: 'GYM-1001',
      fullName: 'Aarav Mehta',
      mobileNumber: '9876543210',
      email: 'aarav.mehta@example.com',
      gender: 'Male',
      dateOfBirth: new Date('1996-05-14'),
      address: '42 Indiranagar, Bengaluru',
      joiningDate: addMonths(now, -5),
      planName: '12 Months Plan',
      membershipStartDate: addMonths(now, -5),
      membershipExpiryDate: addMonths(now, 7),
      amountPaid: 13500,
      paymentStatus: 'Paid',
      status: 'Active',
      emergencyContact: { name: 'Rakesh Mehta', phone: '9876500101', relation: 'Father' },
      assignedTrainer: trainers[0]._id,
      paymentMethod: 'UPI',
      paymentDate: addMonths(now, -5),
    },
    {
      memberId: 'GYM-1002',
      fullName: 'Priya Krishnan',
      mobileNumber: '9876543211',
      email: 'priya.k@example.com',
      gender: 'Female',
      dateOfBirth: new Date('1998-09-22'),
      address: '18 Koramangala 4th Block, Bengaluru',
      joiningDate: addMonths(now, -4),
      planName: '6 Months Plan',
      membershipStartDate: addMonths(now, -4),
      membershipExpiryDate: addMonths(now, 2),
      amountPaid: 5000,
      paymentStatus: 'Partial',
      status: 'Active',
      emergencyContact: { name: 'Deepa Krishnan', phone: '9876500102', relation: 'Mother' },
      assignedTrainer: trainers[1]._id,
      paymentMethod: 'Card',
      paymentDate: addMonths(now, -4),
    },
    {
      memberId: 'GYM-1003',
      fullName: 'Rohan Singhania',
      mobileNumber: '9876543212',
      email: 'rohan.s@example.com',
      gender: 'Male',
      dateOfBirth: new Date('1993-12-03'),
      address: '91 Bandra West, Mumbai',
      joiningDate: addMonths(now, -3),
      planName: '3 Months Plan',
      membershipStartDate: addMonths(now, -3),
      membershipExpiryDate: addDays(now, 4), // Expiring soon!
      amountPaid: 4000,
      paymentStatus: 'Paid',
      status: 'Active',
      emergencyContact: { name: 'Neha Singhania', phone: '9876500103', relation: 'Spouse' },
      assignedTrainer: trainers[0]._id,
      paymentMethod: 'Online',
      paymentDate: addMonths(now, -3),
    },
    {
      memberId: 'GYM-1004',
      fullName: 'Ishita Banerjee',
      mobileNumber: '9876543213',
      email: 'ishita.b@example.com',
      gender: 'Female',
      dateOfBirth: new Date('1999-03-11'),
      address: '15 Salt Lake Sector V, Kolkata',
      joiningDate: addMonths(now, -2),
      planName: '3 Months Plan',
      membershipStartDate: addMonths(now, -2),
      membershipExpiryDate: addDays(now, 9), // Expiring soon!
      amountPaid: 4000,
      paymentStatus: 'Paid',
      status: 'Active',
      emergencyContact: { name: 'Subir Banerjee', phone: '9876500104', relation: 'Father' },
      assignedTrainer: trainers[1]._id,
      paymentMethod: 'UPI',
      paymentDate: addMonths(now, -2),
    },
    {
      memberId: 'GYM-1005',
      fullName: 'Karanveer Gill',
      mobileNumber: '9876543214',
      email: 'karan.gill@example.com',
      gender: 'Male',
      dateOfBirth: new Date('1994-07-19'),
      address: '77 Sector 17, Chandigarh',
      joiningDate: addMonths(now, -4),
      planName: '1 Month Plan',
      membershipStartDate: addMonths(now, -2),
      membershipExpiryDate: addDays(now, -12), // Expired!
      amountPaid: 1500,
      paymentStatus: 'Paid',
      status: 'Expired',
      emergencyContact: { name: 'Harpreet Gill', phone: '9876500105', relation: 'Brother' },
      assignedTrainer: trainers[2]._id,
      paymentMethod: 'Cash',
      paymentDate: addMonths(now, -2),
    },
    {
      memberId: 'GYM-1006',
      fullName: 'Nandini Rao',
      mobileNumber: '9876543215',
      email: 'nandini.rao@example.com',
      gender: 'Female',
      dateOfBirth: new Date('1997-01-28'),
      address: '104 Jubilee Hills, Hyderabad',
      joiningDate: addDays(now, -10), // New this month
      planName: '6 Months Plan',
      membershipStartDate: addDays(now, -10),
      membershipExpiryDate: addMonths(addDays(now, -10), 6),
      amountPaid: 7500,
      paymentStatus: 'Paid',
      status: 'Active',
      emergencyContact: { name: 'Srinivas Rao', phone: '9876500106', relation: 'Father' },
      assignedTrainer: trainers[1]._id,
      paymentMethod: 'UPI',
      paymentDate: addDays(now, -10),
    },
    {
      memberId: 'GYM-1007',
      fullName: 'Siddharth Joshi',
      mobileNumber: '9876543216',
      email: 'sid.joshi@example.com',
      gender: 'Male',
      dateOfBirth: new Date('1991-11-08'),
      address: '29 Koregaon Park, Pune',
      joiningDate: addDays(now, -5), // New this month
      planName: '3 Months Plan',
      membershipStartDate: addDays(now, -5),
      membershipExpiryDate: addMonths(addDays(now, -5), 3),
      amountPaid: 2000,
      paymentStatus: 'Partial',
      status: 'Active',
      emergencyContact: { name: 'Aditi Joshi', phone: '9876500107', relation: 'Sister' },
      assignedTrainer: trainers[2]._id,
      paymentMethod: 'Card',
      paymentDate: addDays(now, -5),
    },
    {
      memberId: 'GYM-1008',
      fullName: 'Zoya Khan',
      mobileNumber: '9876543217',
      email: 'zoya.khan@example.com',
      gender: 'Female',
      dateOfBirth: new Date('2000-04-17'),
      address: '63 Hauz Khas, New Delhi',
      joiningDate: addDays(now, -2), // New this month
      planName: '1 Month Plan',
      membershipStartDate: addDays(now, -2),
      membershipExpiryDate: addMonths(addDays(now, -2), 1),
      amountPaid: 0,
      paymentStatus: 'Pending',
      status: 'Active',
      emergencyContact: { name: 'Farhan Khan', phone: '9876500108', relation: 'Brother' },
      assignedTrainer: trainers[3]._id,
      paymentMethod: 'Cash',
      paymentDate: addDays(now, -2),
    },
    {
      memberId: 'GYM-1009',
      fullName: 'Devansh Patel',
      mobileNumber: '9876543218',
      email: 'devansh.p@example.com',
      gender: 'Male',
      dateOfBirth: new Date('1995-08-30'),
      address: '12 Satellite Road, Ahmedabad',
      joiningDate: addMonths(now, -3),
      planName: '1 Month Plan',
      membershipStartDate: addMonths(now, -2),
      membershipExpiryDate: addDays(now, -5), // Expired!
      amountPaid: 1500,
      paymentStatus: 'Paid',
      status: 'Expired',
      emergencyContact: { name: 'Kiran Patel', phone: '9876500109', relation: 'Father' },
      assignedTrainer: null,
      paymentMethod: 'UPI',
      paymentDate: addMonths(now, -2),
    },
    {
      memberId: 'GYM-1010',
      fullName: 'Tanya Malhotra',
      mobileNumber: '9876543219',
      email: 'tanya.m@example.com',
      gender: 'Female',
      dateOfBirth: new Date('1992-06-05'),
      address: '88 DLF Phase 3, Gurugram',
      joiningDate: addMonths(now, -1),
      planName: '12 Months Plan',
      membershipStartDate: addMonths(now, -1),
      membershipExpiryDate: addMonths(now, 11),
      amountPaid: 13500,
      paymentStatus: 'Paid',
      status: 'Inactive',
      emergencyContact: { name: 'Pooja Malhotra', phone: '9876500110', relation: 'Sister' },
      assignedTrainer: trainers[0]._id,
      paymentMethod: 'Online',
      paymentDate: addMonths(now, -1),
    },
  ];

  const createdMembers = [];
  let receiptSeq = 1001;

  for (const m of sampleMembers) {
    const plan = planMap[m.planName];
    const totalFee = plan.price;
    const remaining = Math.max(0, totalFee - m.amountPaid);

    const memberDoc = await Member.create({
      memberId: m.memberId,
      fullName: m.fullName,
      mobileNumber: m.mobileNumber,
      email: m.email,
      gender: m.gender,
      dateOfBirth: m.dateOfBirth,
      address: m.address,
      joiningDate: m.joiningDate,
      membershipPlan: plan._id,
      membershipPlanName: plan.name,
      membershipStartDate: m.membershipStartDate,
      membershipExpiryDate: m.membershipExpiryDate,
      monthlyMembershipFee: plan.monthlyEquivalent,
      planTotalFee: totalFee,
      amountPaid: m.amountPaid,
      remainingBalance: remaining,
      paymentStatus: m.paymentStatus,
      status: m.status,
      emergencyContact: m.emergencyContact,
      assignedTrainer: m.assignedTrainer,
    });
    createdMembers.push(memberDoc);

    if (m.assignedTrainer) {
      await Trainer.findByIdAndUpdate(m.assignedTrainer, {
        $addToSet: { assignedMembers: memberDoc._id },
      });
    }

    await MembershipRenewal.create({
      member: memberDoc._id,
      memberId: memberDoc.memberId,
      memberName: memberDoc.fullName,
      plan: plan._id,
      planName: plan.name,
      newStartDate: memberDoc.membershipStartDate,
      newExpiryDate: memberDoc.membershipExpiryDate,
      fee: totalFee,
      renewalType: 'New',
      performedBy: adminUser?._id,
      createdAt: m.joiningDate,
    });

    await Payment.create({
      receiptNumber: `RCP-${now.getFullYear()}-${receiptSeq++}`,
      member: memberDoc._id,
      memberId: memberDoc.memberId,
      memberName: memberDoc.fullName,
      planName: plan.name,
      totalFee,
      amount: m.amountPaid,
      remainingBalance: remaining,
      paymentDate: m.paymentDate,
      paymentMethod: m.paymentMethod,
      paymentStatus: m.paymentStatus,
      notes: m.paymentStatus === 'Pending' ? 'Awaiting initial invoice settlement' : 'Membership fee payment',
      recordedBy: adminUser?._id,
    });
  }

  // Add today's & recent attendance records
  const todayKey = formatDateKey(now);
  const yesterdayKey = formatDateKey(addDays(now, -1));
  const twoDaysAgoKey = formatDateKey(addDays(now, -2));

  const morningCheckIn = (hour, min) => {
    const d = new Date(now);
    d.setHours(hour, min, 0, 0);
    return d;
  };

  await Attendance.insertMany([
    {
      member: createdMembers[0]._id,
      memberId: createdMembers[0].memberId,
      memberName: createdMembers[0].fullName,
      date: todayKey,
      checkInTime: morningCheckIn(6, 30),
      checkOutTime: morningCheckIn(7, 50),
      durationMinutes: 80,
      status: 'Checked Out',
    },
    {
      member: createdMembers[1]._id,
      memberId: createdMembers[1].memberId,
      memberName: createdMembers[1].fullName,
      date: todayKey,
      checkInTime: morningCheckIn(7, 15),
      checkOutTime: morningCheckIn(8, 25),
      durationMinutes: 70,
      status: 'Checked Out',
    },
    {
      member: createdMembers[2]._id,
      memberId: createdMembers[2].memberId,
      memberName: createdMembers[2].fullName,
      date: todayKey,
      checkInTime: morningCheckIn(9, 10),
      status: 'Present',
    },
    {
      member: createdMembers[5]._id,
      memberId: createdMembers[5].memberId,
      memberName: createdMembers[5].fullName,
      date: todayKey,
      checkInTime: morningCheckIn(10, 5),
      status: 'Present',
    },
    {
      member: createdMembers[6]._id,
      memberId: createdMembers[6].memberId,
      memberName: createdMembers[6].fullName,
      date: todayKey,
      checkInTime: morningCheckIn(10, 45),
      status: 'Present',
    },
    {
      member: createdMembers[0]._id,
      memberId: createdMembers[0].memberId,
      memberName: createdMembers[0].fullName,
      date: yesterdayKey,
      checkInTime: addDays(morningCheckIn(6, 40), -1),
      checkOutTime: addDays(morningCheckIn(7, 55), -1),
      durationMinutes: 75,
      status: 'Checked Out',
    },
    {
      member: createdMembers[3]._id,
      memberId: createdMembers[3].memberId,
      memberName: createdMembers[3].fullName,
      date: yesterdayKey,
      checkInTime: addDays(morningCheckIn(18, 0), -1),
      checkOutTime: addDays(morningCheckIn(19, 10), -1),
      durationMinutes: 70,
      status: 'Checked Out',
    },
    {
      member: createdMembers[5]._id,
      memberId: createdMembers[5].memberId,
      memberName: createdMembers[5].fullName,
      date: twoDaysAgoKey,
      checkInTime: addDays(morningCheckIn(7, 20), -2),
      checkOutTime: addDays(morningCheckIn(8, 30), -2),
      durationMinutes: 70,
      status: 'Checked Out',
    },
  ]);

  // Sync sequence counters past seeded records
  await Counter.findOneAndUpdate({ _id: 'memberId' }, { $set: { seq: 1010 } }, { upsert: true });
  await Counter.findOneAndUpdate({ _id: 'trainerId' }, { $set: { seq: 104 } }, { upsert: true });
  await Counter.findOneAndUpdate({ _id: 'receiptNumber' }, { $set: { seq: receiptSeq - 1 } }, { upsert: true });

  console.log('[Seed] Seeded trainers, members, renewals, payments, and attendance.');
}
