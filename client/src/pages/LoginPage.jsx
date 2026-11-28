import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Flame,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  KeyRound,
  Shield,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const DEMO_CREDENTIALS = [
  {
    label: 'Super Admin',
    email: 'admin@ironpulse.gym',
    password: 'Password123!',
    badge: 'Full Access',
  },
  {
    label: 'Manager',
    email: 'manager@ironpulse.gym',
    password: 'Password123!',
    badge: 'Operations',
  },
  {
    label: 'Staff',
    email: 'staff@ironpulse.gym',
    password: 'Password123!',
    badge: 'Front Desk',
  },
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // mode: 'login' | 'forgot' | 'reset'
  const [mode, setMode] = useState('login');

  // Sign In state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot / Reset Password state
  const [resetEmail, setResetEmail] = useState('');
  const [resetCodePreview, setResetCodePreview] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleQuickFill = (cred) => {
    setMode('login');
    setError('');
    setEmail(cred.email);
    setPassword(cred.password);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login(trimmedEmail, password);
      showToast(`Welcome back, ${loggedInUser.name}!`);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid credentials. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = resetEmail.trim();
    if (!trimmedEmail) {
      setError('Please enter your registered staff or admin email.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: trimmedEmail });
      setResetCodePreview(res.data.resetCodePreview || '');
      setResetCode('');
      setNewPassword('');
      setConfirmPassword('');
      setMode('reset');
      showToast('Reset code generated for your account.', 'info');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to generate reset code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!resetEmail.trim() || !resetCode.trim() || !newPassword || !confirmPassword) {
      setError('All fields are required to reset your password.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth/reset-password', {
        email: resetEmail.trim(),
        resetCode: resetCode.trim(),
        newPassword,
      });
      showToast(res.data.message || 'Password updated! Please sign in.');
      setEmail(resetEmail.trim());
      setPassword('');
      setResetCodePreview('');
      setResetCode('');
      setNewPassword('');
      setConfirmPassword('');
      setMode('login');
    } catch (err) {
      setError(err.response?.data?.message || 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (nextMode) => {
    setError('');
    if (nextMode === 'forgot') {
      setResetEmail(email.trim());
      setResetCodePreview('');
    }
    setMode(nextMode);
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 relative overflow-hidden flex items-center justify-center p-4 sm:p-6">
      {/* Subtle Crimson Radial Glows */}
      <div
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[680px] h-[420px] rounded-full opacity-30 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(239,68,68,0.45) 0%, rgba(185,28,28,0.12) 45%, transparent 75%)',
        }}
      />
      <div
        className="pointer-events-none absolute bottom-0 right-0 w-[440px] h-[360px] rounded-full opacity-20 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(220,38,38,0.35) 0%, transparent 70%)',
        }}
      />

      <div className="relative z-10 w-full max-w-md animate-fade-in">
        {/* IronPulse Gym Branding */}
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-600 to-red-800 flex items-center justify-center shadow-[0_0_32px_rgba(239,68,68,0.5)] border border-red-400/30 mb-4">
            <Flame className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            IRON<span className="text-red-500">PULSE</span> GYM
          </h1>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-zinc-400 mt-1.5">
            Management &amp; Operations Portal
          </p>
        </div>

        {/* Auth Card */}
        <div className="gym-card rounded-2xl p-6 sm:p-8 shadow-2xl">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-white tracking-tight">
              {mode === 'login'
                ? 'Staff Sign In'
                : mode === 'forgot'
                ? 'Forgot Password'
                : 'Reset Password'}
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              {mode === 'login'
                ? 'Sign in with your gym staff or administrator account.'
                : mode === 'forgot'
                ? 'Enter your registered email to generate a 6-character reset code.'
                : 'Enter the reset code and choose a new password.'}
            </p>
          </div>

          {/* Error Alert */}
          {error && (
            <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/35 text-red-300 text-sm">
              <AlertCircle className="w-4.5 h-4.5 text-red-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Reset Code Preview Alert (for local/offline admin use) */}
          {mode === 'reset' && resetCodePreview && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-200 text-sm">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold text-emerald-300">Offline Admin Reset Code Ready</p>
                  <p className="text-xs text-emerald-200/80 mt-0.5">
                    Valid for 30 minutes. Enter this code below:
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/40 border border-emerald-500/30">
                    <code className="text-base font-mono font-bold tracking-widest text-white">
                      {resetCodePreview}
                    </code>
                    <button
                      type="button"
                      onClick={() => setResetCode(resetCodePreview)}
                      className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                    >
                      Auto-fill
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE: LOGIN */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="gym-label" htmlFor="login-email">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    className="gym-input !pl-10"
                    placeholder="admin@ironpulse.gym"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="gym-label !mb-0" htmlFor="login-password">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-medium text-red-400 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="gym-input !pl-10 !pr-10"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5 mt-2">
                {submitting ? 'Signing In...' : 'Sign In to Dashboard'}
              </button>
            </form>
          )}

          {/* MODE: FORGOT PASSWORD */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <label className="gym-label" htmlFor="forgot-email">
                  Registered Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="forgot-email"
                    type="email"
                    className="gym-input !pl-10"
                    placeholder="admin@ironpulse.gym"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                {submitting ? 'Generating Code...' : 'Generate Reset Code'}
              </button>

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="btn-secondary w-full"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Sign In
              </button>
            </form>
          )}

          {/* MODE: RESET PASSWORD */}
          {mode === 'reset' && (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div>
                <label className="gym-label" htmlFor="reset-email">
                  Email Address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  className="gym-input"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="gym-label" htmlFor="reset-code">
                  Reset Code
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reset-code"
                    type="text"
                    className="gym-input !pl-10 uppercase font-mono tracking-wider"
                    placeholder="6-char code"
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="gym-label" htmlFor="new-password">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    className="gym-input !pl-10 !pr-10"
                    placeholder="Minimum 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="gym-label" htmlFor="confirm-password">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="confirm-password"
                    type={showNewPassword ? 'text' : 'password'}
                    className="gym-input !pl-10"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                {submitting ? 'Updating Password...' : 'Update Password'}
              </button>

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="btn-secondary w-full"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Sign In
              </button>
            </form>
          )}

          {/* Quick-Fill Demo Credentials */}
          <div className="mt-6 pt-5 border-t border-white/10">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-3">
              <Shield className="w-3.5 h-3.5 text-red-500" />
              <span>Quick-Fill RBAC Demo Credentials</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_CREDENTIALS.map((cred) => (
                <button
                  key={cred.email}
                  type="button"
                  onClick={() => handleQuickFill(cred)}
                  className="text-left p-2.5 rounded-xl bg-zinc-900/90 hover:bg-red-600/15 border border-white/10 hover:border-red-500/40 transition-all cursor-pointer group"
                >
                  <p className="text-xs font-bold text-white group-hover:text-red-300 truncate">
                    {cred.label}
                  </p>
                  <p className="text-[10px] text-zinc-500 mt-0.5 truncate">{cred.badge}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
