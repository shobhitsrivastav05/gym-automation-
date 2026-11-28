# IronPulse Gym Management System

A full-stack, production-ready Gym Management System built with **React**, **Vite**, **Tailwind CSS**, **Node.js**, **Express**, and **MongoDB**.

## Features

1. **Admin Dashboard**:
   - Real-time KPI cards: Total registered members, active members, expired memberships, new members this month, today's attendance, monthly revenue, and pending payments.
   - Interactive Recharts visualizations for **Monthly Revenue** and **Member Growth**.
   - **Membership Expiration Alerts** with direct one-click renewal.
2. **Member Management**:
   - Auto-generated sequential Member IDs (`GYM-1001`, ...), profile photo upload, full personal & emergency contact details, plan assignment, auto-calculated expiry dates, payment status, and trainer assignment.
   - Search by name, phone number, email, or Member ID and filter by `Active`, `Inactive`, or `Expired` status.
3. **Membership Plans**:
   - Includes **1 Month**, **3 Months**, **6 Months**, **12 Months**, and **Custom Membership** plans (plus full plan CRUD).
   - Automatic expiry date calculation, membership renewal workflow, upcoming expiration tracker, and automatic expired status synchronization.
4. **Payment Management**:
   - Track Cash, UPI, Card, and Online payments with `Paid`, `Pending`, and `Partial` statuses, remaining balance tracking, monthly/yearly revenue breakdowns, and downloadable **PDF payment receipts**.
5. **Attendance Tracking**:
   - Daily check-in and check-out tracking with session duration calculation, search by member name/ID, total all-time attendance counts, and monthly attendance reports.
6. **Trainer Management**:
   - Manage trainer profiles, specializations, salaries, availability statuses, shifts, and assigned gym members.
7. **Reports & Exports**:
   - Generate and export **PDF** and **Excel (.xlsx)** reports for Total Members, Active & Expired Members, Monthly New Registrations, Daily Attendance, Monthly Revenue, Pending Payments, and Membership Renewals.
8. **Admin Login & Role-Based Security**:
   - JWT authentication, bcrypt password hashing, Forgot/Reset Password flow, protected routes, and role-based access (`super_admin`, `manager`, `staff`).

## Quick Start

### 1. Environment Configuration
The server reads `server/.env` (pre-configured for local development):
- `MONGODB_URI`: Defaults to `mongodb://127.0.0.1:27017/ironpulse_gym`. If no external MongoDB server is running on port `27017` and `ALLOW_MEMORY_DB_FALLBACK=true`, the server automatically starts an embedded MongoDB instance persisted to `server/.mongo-data/`.

### 2. Install & Run
```bash
npm install
npm install --prefix server
npm install --prefix client
npm run dev
```
- Frontend: `http://127.0.0.1:5173`
- Backend API: `http://127.0.0.1:5000/api`

### 3. Default Accounts (Seeded Automatically)
| Role | Email | Password |
| :--- | :--- | :--- |
| Super Admin | `admin@ironpulse.gym` | `Password123!` |
| Manager | `manager@ironpulse.gym` | `Password123!` |
| Front Desk Staff | `staff@ironpulse.gym` | `Password123!` |
