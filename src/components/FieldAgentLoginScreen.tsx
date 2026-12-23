import React, { useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Wrench,
} from 'lucide-react';
import {
  FieldAgentSessionPayload,
  checkAuthRateLimit,
  reportAuthAttempt,
  startFieldAgentSession,
} from '../lib/agentApi';
import {
  isValidEmail,
  sendPasswordResetForEmail,
  signInWithFirebaseEmail,
  signOutAuth,
} from '../lib/firebase';
import {
  checkInStaffAttendance,
  getStaffRecord,
  staffDocToFieldAgent,
  updateOwnDutyStatus,
} from '../lib/firestoreStore';
import { BrandLogo } from './BrandLogo';

interface FieldAgentLoginScreenProps {
  onLogin: (session: FieldAgentSessionPayload) => void;
  onSwitchToCustomer: () => void;
  onSwitchToAdmin: () => void;
  sessionNotice?: string;
}

export function FieldAgentLoginScreen({
  onLogin,
  onSwitchToCustomer,
  onSwitchToAdmin,
  sessionNotice,
}: FieldAgentLoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handlePasswordReset = async () => {
    setErrorMsg('');
    setInfoMsg('');
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      setErrorMsg('Enter your registered staff email address first to receive a reset link.');
      return;
    }
    const res = await sendPasswordResetForEmail(cleanEmail);
    if (res.success) {
      setInfoMsg(`Password reset email sent to ${cleanEmail}.`);
    } else {
      setErrorMsg(res.error || 'Could not send password reset email.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();

    setInfoMsg('');
    if (!isValidEmail(cleanEmail)) {
      setErrorMsg('Please enter your valid Field Agent email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    const limitCheck = await checkAuthRateLimit('field-agent-login', cleanEmail);
    if (!limitCheck.allowed) {
      setErrorMsg(limitCheck.error || 'Too many failed attempts. Please wait and try again.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);

    try {
      const authRes = await signInWithFirebaseEmail(cleanEmail, password);
      if (!authRes.success || !authRes.idToken || !authRes.user) {
        const failReport = await reportAuthAttempt('field-agent-login', cleanEmail, false);
        setErrorMsg(failReport.error || authRes.error || 'Invalid email or password.');
        return;
      }

      // Primary path: load authoritative role + profile from Firestore
      const staffDoc = await getStaffRecord(authRes.user.uid);
      if (staffDoc) {
        if (!staffDoc.active) {
          await signOutAuth();
          setErrorMsg('This Field Agent account is suspended. Contact your Administrator.');
          return;
        }
        if (!['mechanic', 'delivery', 'agent'].includes(staffDoc.role)) {
          await signOutAuth();
          setErrorMsg('This account is not registered as a Mechanic or Delivery Agent.');
          return;
        }

        const nowIso = new Date().toISOString();
        const agent = {
          ...staffDocToFieldAgent(staffDoc),
          isLoggedIn: true,
          dutyStatus: 'On Duty' as const,
          lastLoginAt: nowIso,
        };
        void updateOwnDutyStatus(agent.id, 'On Duty', true);
        void checkInStaffAttendance(agent);
        await reportAuthAttempt('field-agent-login', cleanEmail, true);
        onLogin({
          agent,
          attendance: [],
          payouts: [],
          bookings: [],
          partOrders: [],
        });
        return;
      }

      // Fallback path: verify via server store if Firestore doc not created yet
      try {
        const session = await startFieldAgentSession(authRes.idToken);
        await reportAuthAttempt('field-agent-login', cleanEmail, true);
        onLogin(session);
      } catch (sessionErr) {
        await signOutAuth();
        const failReport = await reportAuthAttempt('field-agent-login', cleanEmail, false);
        setErrorMsg(
          sessionErr instanceof Error
            ? sessionErr.message
            : failReport.error || 'This account is not registered as an active Field Agent.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 bg-[#0B0C0E]">
      <div className="max-w-3xl w-full mx-auto">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-3">
              <BrandLogo size="lg" />
            </div>
            <div className="flex items-center gap-2 text-[#F5A623] text-xs font-medium">
              <Wrench size={14} />
              <span>Field Agent App · Mechanic &amp; delivery sign in</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F4F5F7] mt-2 tracking-tight">
              Field agent <span className="text-[#F5A623]">portal access</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#8E96A4] mt-1">
              Sign in with the Firebase email and password provisioned by your Administrator. Logging
              in records daily attendance and makes you eligible for live zone dispatch.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onSwitchToCustomer}
              className="px-3.5 py-2 border border-[#2D323D] bg-[#181B21] hover:border-[#F5A623] text-xs text-[#D1D6E0] hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft size={14} />
              <span>Customer Portal</span>
            </button>
            <button
              type="button"
              onClick={onSwitchToAdmin}
              className="px-3.5 py-2 border border-[#2D323D] bg-[#181B21] hover:border-[#E5B85B] text-xs text-[#E5B85B] hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShieldCheck size={14} />
              <span>Admin Portal</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#262B34] bg-[#14161A]">
          {/* Left: Login Form */}
          <div className="lg:col-span-7 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-[#262B34]">
            <div className="flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-wider text-[#F5A623] mb-5">
              <KeyRound size={15} />
              <span>FIREBASE STAFF AUTHENTICATION</span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div>
                <label className="block font-mono-tech text-[10px] uppercase tracking-wider text-[#A1A7B3] mb-1.5">
                  Staff Email Address
                </label>
                <div className="relative">
                  <Mail
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#666666]"
                  />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    data-testid="field-agent-email-input"
                    placeholder="you@domain.com"
                    className="w-full bg-[#0B0C0E] border border-[#2D323D] pl-10 pr-4 py-3 text-sm text-white font-mono-tech outline-none focus:border-[#E5B85B]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block font-mono-tech text-[10px] uppercase tracking-wider text-[#A1A7B3]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    className="text-[11px] text-[#E5B85B] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#666666]"
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    data-testid="field-agent-password-input"
                    placeholder="Enter your password"
                    className="w-full bg-[#0B0C0E] border border-[#2D323D] pl-10 pr-10 py-3 text-sm text-white font-mono-tech outline-none focus:border-[#E5B85B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7C8594] hover:text-white cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {sessionNotice && !errorMsg && (
                <div className="p-3 bg-[#1E1608] border border-[#FBBF24]/50 text-xs text-[#FCD34D] flex items-start gap-2">
                  <ShieldAlert size={15} className="shrink-0 mt-0.5 text-[#FBBF24]" />
                  <span>{sessionNotice}</span>
                </div>
              )}

              {infoMsg && (
                <div className="p-3 bg-[#152010] border border-[#3A521E] text-xs text-[#B8D982] flex items-start gap-2">
                  <ShieldCheck size={15} className="shrink-0 mt-0.5 text-[#9EE83B]" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 bg-[#240E0E] border border-[#521F1F] text-xs text-[#F87171] flex items-start gap-2">
                  <ShieldAlert size={15} className="shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                data-testid="field-agent-login-submit"
                className="w-full py-3.5 bg-[#E5B85B] hover:bg-[#93D12E] disabled:opacity-60 text-black font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShieldCheck size={16} />
                <span>{submitting ? 'Verifying Credentials...' : 'Sign In & Start Shift'}</span>
              </button>
            </form>
          </div>

          {/* Right: Classification Role Overview */}
          <div className="lg:col-span-5 p-6 sm:p-8 bg-[#101216] flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#E5B85B] block">
                TWO FIELD AGENT CLASSIFICATIONS
              </span>

              <div className="p-4 border border-[#262B34] bg-[#15181E] space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Wrench size={14} className="text-[#E5B85B]" />
                  <span>Type 1: Mechanic App</span>
                </div>
                <p className="text-[11px] text-[#A1A7B3] leading-relaxed">
                  View only vehicles allocated to you by Admin (matched by 2W/4W class, specialty,
                  and city zone). Add or remove fixed-price catalog items on customer estimations,
                  accept or cancel bookings, and view read-only records &amp; portal info.
                </p>
              </div>

              <div className="p-4 border border-[#262B34] bg-[#15181E] space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Truck size={14} className="text-[#F5A623]" />
                  <span>Type 2: Delivery Agent App</span>
                </div>
                <p className="text-[11px] text-[#A1A7B3] leading-relaxed">
                  Deliver spare parts orders allocated by Admin for your city delivery zone. View
                  all allocated, pending, and delivered bookings as a record and confirm customer
                  OTP handovers.
                </p>
              </div>
            </div>

            <div className="p-3.5 border border-[#253616] bg-[#10180A] text-[11px] text-[#B8D982] leading-relaxed">
              Need an account or password reset? Contact your Operations Administrator inside{' '}
              <button
                type="button"
                onClick={onSwitchToAdmin}
                className="underline text-[#E5B85B] font-semibold cursor-pointer"
              >
                Admin Portal &rarr; Agents &amp; Credentials
              </button>
              .
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
