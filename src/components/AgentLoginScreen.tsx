import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { AGENT_AVATAR_PATH, AgentProfile } from '../data/seedData';
import { BrandLogo } from './BrandLogo';
import {
  AuthenticatedAdmin,
  bootstrapAdminAccount,
  checkAuthRateLimit,
  fetchAdminAuthStatus,
  reportAuthAttempt,
  startAdminSession,
} from '../lib/agentApi';
import {
  MIN_PASSWORD_LENGTH,
  isValidEmail,
  registerOrSignInAdminFirebaseUser,
  sendPasswordResetForEmail,
  signInWithFirebaseEmail,
  signOutAuth,
} from '../lib/firebase';

interface AgentLoginScreenProps {
  onLogin: (agent: AgentProfile) => void;
  onSwitchToCustomer: () => void;
  sessionNotice?: string;
}

export function AgentLoginScreen({
  onLogin,
  onSwitchToCustomer,
  sessionNotice,
}: AgentLoginScreenProps) {
  const [needsSetup, setNeedsSetup] = useState<boolean>(false);
  const [setupLocked, setSetupLocked] = useState<boolean>(false);
  const [checkingStatus, setCheckingStatus] = useState<boolean>(true);

  const [adminNameInput, setAdminNameInput] = useState<string>('Operations Admin');
  const [emailInput, setEmailInput] = useState<string>('');
  const [passcodeInput, setPasscodeInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [infoMsg, setInfoMsg] = useState<string>('');
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    fetchAdminAuthStatus()
      .then((status) => {
        if (!mounted) return;
        setNeedsSetup(status.needsSetup);
        setSetupLocked(Boolean(status.setupLocked));
      })
      .catch(() => {
        if (!mounted) return;
        setNeedsSetup(false);
        setSetupLocked(false);
        setErrorMsg('Unable to check Admin Portal status. Please refresh and try again.');
      })
      .finally(() => {
        if (mounted) setCheckingStatus(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const buildAdminProfile = (admin: AuthenticatedAdmin): AgentProfile => ({
    id: admin.uid || admin.id,
    staffId: 'ADMIN-01',
    name: admin.name,
    role: 'Operations Administrator',
    bay_unit: 'Central Dispatch Command',
    assigned_hub: 'Hyderabad Central HQ',
    phone: '+91 40 4719 2200',
    email: admin.email,
    avatarUrl: AGENT_AVATAR_PATH,
    certifications: ['Admin Portal Access', 'Workforce & Catalog Control'],
    status: 'On Duty',
  });

  const handlePasswordReset = async () => {
    setErrorMsg('');
    setInfoMsg('');
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      setErrorMsg('Enter your registered Admin email address first to receive a password reset link.');
      return;
    }
    const res = await sendPasswordResetForEmail(cleanEmail);
    if (res.success) {
      setInfoMsg(`Password reset link sent to ${cleanEmail}. Check your inbox.`);
    } else {
      setErrorMsg(res.error || 'Could not send reset email.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (setupLocked) return;

    const cleanEmail = emailInput.trim().toLowerCase();
    const pass = passwordInput;

    setInfoMsg('');
    if (!isValidEmail(cleanEmail)) {
      setErrorMsg('Please enter a valid Admin email address.');
      return;
    }
    if (!pass) {
      setErrorMsg('Please enter your password.');
      return;
    }

    if (needsSetup) {
      if (!passcodeInput.trim()) {
        setErrorMsg('Enter the ADMIN_PASSCODE secret configured in Settings → Secrets.');
        return;
      }
      if (pass.length < MIN_PASSWORD_LENGTH) {
        setErrorMsg(`Admin password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
        return;
      }
      if (pass !== confirmPasswordInput) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    }

    const rateScope = needsSetup ? 'admin-bootstrap' : 'admin-login';
    const limitCheck = await checkAuthRateLimit(rateScope, cleanEmail);
    if (!limitCheck.allowed) {
      setErrorMsg(limitCheck.error || 'Too many failed attempts. Please wait and try again.');
      return;
    }

    setIsVerifying(true);
    setErrorMsg('');

    try {
      if (needsSetup) {
        const authRes = await registerOrSignInAdminFirebaseUser(cleanEmail, pass);
        if (!authRes.success || !authRes.idToken) {
          const failReport = await reportAuthAttempt(rateScope, cleanEmail, false);
          setErrorMsg(failReport.error || authRes.error || 'Could not create Firebase Admin account.');
          return;
        }

        try {
          const res = await bootstrapAdminAccount(
            {
              adminName: adminNameInput.trim() || 'Operations Admin',
              adminPasscode: passcodeInput.trim(),
            },
            authRes.idToken
          );
          await reportAuthAttempt(rateScope, cleanEmail, true);
          onLogin(buildAdminProfile(res.admin));
        } catch (bootstrapErr) {
          await signOutAuth();
          const failReport = await reportAuthAttempt(rateScope, cleanEmail, false);
          setErrorMsg(
            bootstrapErr instanceof Error
              ? bootstrapErr.message
              : failReport.error || 'Admin setup verification failed.'
          );
        }
      } else {
        const authRes = await signInWithFirebaseEmail(cleanEmail, pass);
        if (!authRes.success || !authRes.idToken) {
          const failReport = await reportAuthAttempt(rateScope, cleanEmail, false);
          setErrorMsg(failReport.error || authRes.error || 'Invalid email or password.');
          return;
        }

        try {
          const res = await startAdminSession(authRes.idToken);
          await reportAuthAttempt(rateScope, cleanEmail, true);
          onLogin(buildAdminProfile(res.admin));
        } catch (sessionErr) {
          await signOutAuth();
          const failReport = await reportAuthAttempt(rateScope, cleanEmail, false);
          setErrorMsg(
            sessionErr instanceof Error
              ? sessionErr.message
              : failReport.error || 'This account does not have Admin Portal access.'
          );
        }
      }
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12 bg-[#0B0C0E]">
      <div className="w-full max-w-md rounded-xl border border-[#262B34] bg-[#14161A] p-6 sm:p-8 shadow-2xl">
        {/* Header */}
        <div className="text-center pb-6 border-b border-[#22262E]">
          <div className="flex justify-center mb-3">
            <BrandLogo size="lg" />
          </div>
          <span className="text-xs font-medium text-[#F5A623] block">
            Admin Portal · Firebase Authentication
          </span>
          <h1 className="font-display text-2xl font-semibold text-[#F4F5F7] mt-1 tracking-tight">
            {setupLocked
              ? 'First-admin setup locked'
              : needsSetup
              ? 'Set up first admin'
              : 'Admin sign in'}
          </h1>
          <p className="text-xs text-[#8E96A4] mt-1.5 leading-relaxed">
            {setupLocked
              ? 'Open first-run setup is disabled. Configure the ADMIN_PASSCODE secret before creating the first administrator.'
              : needsSetup
              ? 'Verify your ADMIN_PASSCODE secret and register the first Admin account with Firebase Authentication.'
              : 'Sign in with your verified Admin email and password to manage bookings, catalog pricing, and Field Agents.'}
          </p>
        </div>

        {/* Session Expired Notice */}
        {sessionNotice && !errorMsg && (
          <div className="mt-4 p-3 bg-[#1E1608] border border-[#FBBF24]/50 text-xs text-[#FCD34D] flex items-start gap-2">
            <ShieldAlert size={14} className="shrink-0 mt-0.5 text-[#FBBF24]" />
            <span>{sessionNotice}</span>
          </div>
        )}

        {/* Info Feedback */}
        {infoMsg && (
          <div className="mt-4 p-3 bg-[#152010] border border-[#3A521E] text-xs text-[#B8D982] flex items-start gap-2">
            <ShieldCheck size={14} className="shrink-0 mt-0.5 text-[#9EE83B]" />
            <span>{infoMsg}</span>
          </div>
        )}

        {/* Error Feedback */}
        {errorMsg && (
          <div className="mt-4 p-3 bg-[#1F190E] border border-[#F5A623]/50 text-xs text-[#FFB366] flex items-start gap-2">
            <ShieldAlert size={14} className="shrink-0 mt-0.5 text-[#F5A623]" />
            <span>{errorMsg}</span>
          </div>
        )}

        {checkingStatus ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#8E96A4] font-mono-tech">
            <Cpu size={15} className="animate-spin text-[#F5A623]" />
            <span>Checking Admin Portal security status...</span>
          </div>
        ) : setupLocked ? (
          <div className="mt-6 space-y-4">
            <div className="p-4 bg-[#1A1610] border border-[#F5A623]/40 text-xs text-[#D8CFC0] space-y-2 leading-relaxed">
              <div className="flex items-center gap-2 text-[#F5A623] font-semibold">
                <Lock size={14} />
                <span>ADMIN_PASSCODE secret required</span>
              </div>
              <p>
                To protect this portal, creating the first Admin requires the{' '}
                <code className="text-[#F5A623] font-mono-tech">ADMIN_PASSCODE</code> environment
                secret.
              </p>
              <ol className="list-decimal list-inside space-y-1 text-[#A1A7B3]">
                <li>Open Settings → Secrets in your workspace.</li>
                <li>Add <code className="text-white font-mono-tech">ADMIN_PASSCODE</code> with a strong secret value.</li>
                <li>Restart the app and return here to finish Admin setup.</li>
              </ol>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {needsSetup && (
              <>
                <div>
                  <label className="block text-xs text-[#B0B7C3] mb-1.5 font-mono-tech">
                    ADMIN DISPLAY NAME
                  </label>
                  <input
                    type="text"
                    required
                    value={adminNameInput}
                    onChange={(e) => setAdminNameInput(e.target.value)}
                    placeholder="Operations Admin"
                    className="w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white px-3.5 py-2.5 text-xs outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#B0B7C3] mb-1.5 font-mono-tech">
                    ADMIN_PASSCODE SECRET
                  </label>
                  <div className="relative">
                    <input
                      type="password"
                      required
                      autoComplete="off"
                      data-testid="admin-setup-passcode"
                      value={passcodeInput}
                      onChange={(e) => {
                        setPasscodeInput(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="Enter ADMIN_PASSCODE from Secrets"
                      className="w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white pl-3.5 pr-10 py-2.5 text-xs font-mono-tech outline-none transition-colors"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7C8594]">
                      <KeyRound size={14} />
                    </div>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs text-[#B0B7C3] mb-1.5 font-mono-tech">
                ADMIN EMAIL ADDRESS
              </label>
              <div className="relative">
                <input
                  type="email"
                  required
                  autoComplete="email"
                  data-testid="admin-login-email"
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="you@domain.com"
                  className="w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white pl-3.5 pr-10 py-2.5 text-xs font-mono-tech outline-none transition-colors"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555555]">
                  <Mail size={14} />
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs text-[#B0B7C3] font-mono-tech">
                  {needsSetup ? `CREATE PASSWORD (MIN ${MIN_PASSWORD_LENGTH} CHARS)` : 'PASSWORD'}
                </label>
                {!needsSetup && (
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    className="text-[11px] text-[#E5B85B] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  data-testid="admin-login-password"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder={needsSetup ? `At least ${MIN_PASSWORD_LENGTH} characters` : 'Enter Admin Password'}
                  className="w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white pl-3.5 pr-10 py-2.5 text-xs font-mono-tech outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7C8594] hover:text-white cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            {needsSetup && (
              <div>
                <label className="block text-xs text-[#B0B7C3] mb-1.5 font-mono-tech">
                  CONFIRM PASSWORD
                </label>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  data-testid="admin-confirm-password"
                  value={confirmPasswordInput}
                  onChange={(e) => {
                    setConfirmPasswordInput(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Re-enter Admin Password"
                  className="w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white px-3.5 py-2.5 text-xs font-mono-tech outline-none transition-colors"
                />
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={isVerifying}
                data-testid="admin-signin-submit"
                className="w-full py-3 bg-[#F5A623] hover:bg-[#E09619] text-black font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 min-h-[44px]"
              >
                {isVerifying ? (
                  <>
                    <Cpu size={14} className="animate-spin" />
                    <span>{needsSetup ? 'Securing Admin Portal...' : 'Verifying Credentials...'}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={15} />
                    <span>{needsSetup ? 'Verify Passcode & Create Admin' : 'Sign In to Admin Portal'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Footer Navigation */}
        <div className="mt-6 pt-5 border-t border-[#20242D] flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={onSwitchToCustomer}
            className="text-[#8E96A4] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer min-h-[36px]"
          >
            <ArrowLeft size={13} />
            <span>Back to Customer Portal</span>
          </button>
          <span className="font-mono-tech text-[10px] text-[#555555]">
            ADMIN PORTAL
          </span>
        </div>
      </div>
    </div>
  );
}
