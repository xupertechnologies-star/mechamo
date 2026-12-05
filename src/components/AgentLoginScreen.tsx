import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Cpu,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import { AGENT_AVATAR_PATH, AgentProfile } from '../data/seedData';
import {
  bootstrapAdminAccount,
  fetchAdminAuthStatus,
  loginAdminServer,
} from '../lib/agentApi';

interface AgentLoginScreenProps {
  onLogin: (agent: AgentProfile) => void;
  onSwitchToCustomer: () => void;
}

export function AgentLoginScreen({ onLogin, onSwitchToCustomer }: AgentLoginScreenProps) {
  const [needsSetup, setNeedsSetup] = useState<boolean>(false);
  const [configuredViaEnv, setConfiguredViaEnv] = useState<boolean>(false);
  const [checkingStatus, setCheckingStatus] = useState<boolean>(true);

  const [adminNameInput, setAdminNameInput] = useState<string>('Operations Admin');
  const [loginIdInput, setLoginIdInput] = useState<string>('admin');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    fetchAdminAuthStatus()
      .then((status) => {
        if (!mounted) return;
        setNeedsSetup(status.needsSetup);
        setConfiguredViaEnv(status.configuredViaEnv);
      })
      .catch(() => {
        if (!mounted) return;
        setNeedsSetup(false);
      })
      .finally(() => {
        if (mounted) setCheckingStatus(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const buildAdminProfile = (admin: {
    id: string;
    name: string;
    loginId: string;
    email: string;
  }): AgentProfile => ({
    id: admin.id,
    staffId: 'ADMIN-01',
    securityPin: '******',
    name: admin.name,
    role: 'Operations Administrator',
    bay_unit: 'Central Dispatch Command',
    assigned_hub: 'Bengaluru Central HQ',
    phone: '+91 80 4719 2200',
    email: admin.email,
    avatarUrl: AGENT_AVATAR_PATH,
    certifications: ['Admin Portal Access', 'Workforce & Catalog Control'],
    status: 'On Duty',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = loginIdInput.trim();
    const pass = passwordInput.trim();

    if (!id || !pass) {
      setErrorMsg('Please enter both your Admin Login ID and Password.');
      return;
    }

    if (needsSetup) {
      if (pass.length < 6) {
        setErrorMsg('Choose an Admin password of at least 6 characters.');
        return;
      }
      if (pass !== confirmPasswordInput.trim()) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    }

    setIsVerifying(true);
    setErrorMsg('');

    try {
      const res = needsSetup
        ? await bootstrapAdminAccount({
            adminName: adminNameInput.trim() || 'Operations Admin',
            loginId: id,
            password: pass,
          })
        : await loginAdminServer({
            loginId: id,
            password: pass,
          });

      onLogin(buildAdminProfile(res.admin));
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Authentication failed. Check your credentials.'
      );
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12 bg-[#0A0A0A]">
      <div className="w-full max-w-md border border-[#262626] bg-[#101010] p-6 sm:p-8 shadow-2xl">
        {/* Header */}
        <div className="text-center pb-6 border-b border-[#1F1F1F]">
          <div className="w-12 h-12 rounded-full bg-[#181818] border border-[#2B2B2B] text-[#FF7A00] grid place-items-center mx-auto mb-3">
            <Lock size={20} />
          </div>
          <span className="font-mono-tech text-[10px] tracking-[0.14em] text-[#A3E635] uppercase font-bold block">
            MECHAPRO ADMIN PORTAL · RESTRICTED ACCESS
          </span>
          <h1 className="font-display text-2xl font-bold text-white mt-1 uppercase tracking-tight">
            {needsSetup ? 'First-Run Admin Setup' : 'Admin Authentication'}
          </h1>
          <p className="text-xs text-[#888888] mt-1.5 leading-relaxed">
            {needsSetup
              ? 'Set your initial Admin Portal password to unlock service dispatch, catalog pricing, and Field Agent management.'
              : configuredViaEnv
              ? 'Sign in with your configured Admin passcode to manage bookings, catalog pricing, and Field Agents.'
              : 'Sign in with your Admin credentials to manage bookings, job allocation, attendance, and payouts.'}
          </p>
        </div>

        {/* Error Feedback */}
        {errorMsg && (
          <div className="mt-4 p-3 bg-[#24160A] border border-[#FF7A00]/50 text-xs text-[#FFB366] flex items-start gap-2">
            <ShieldAlert size={14} className="shrink-0 mt-0.5 text-[#FF7A00]" />
            <span>{errorMsg}</span>
          </div>
        )}

        {checkingStatus ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#888888] font-mono-tech">
            <Cpu size={15} className="animate-spin text-[#FF7A00]" />
            <span>Checking Admin Portal security status...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {needsSetup && (
              <div>
                <label className="block text-xs text-[#AAAAAA] mb-1.5 font-mono-tech">
                  ADMIN DISPLAY NAME
                </label>
                <input
                  type="text"
                  required
                  value={adminNameInput}
                  onChange={(e) => setAdminNameInput(e.target.value)}
                  placeholder="Operations Admin"
                  className="w-full bg-[#161616] border border-[#2B2B2B] focus:border-[#FF7A00] text-white px-3.5 py-2.5 text-xs outline-none transition-colors"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-[#AAAAAA] mb-1.5 font-mono-tech">
                ADMIN LOGIN ID
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  autoComplete="username"
                  data-testid="admin-login-id"
                  value={loginIdInput}
                  onChange={(e) => {
                    setLoginIdInput(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="admin"
                  className="w-full bg-[#161616] border border-[#2B2B2B] focus:border-[#FF7A00] text-white px-3.5 py-2.5 text-xs font-mono-tech outline-none transition-colors"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555555]">
                  <User size={14} />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#AAAAAA] mb-1.5 font-mono-tech">
                {needsSetup ? 'CREATE ADMIN PASSWORD (MIN 6 CHARS)' : 'ADMIN PASSWORD'}
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  data-testid="admin-login-password"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Enter Admin Password"
                  className="w-full bg-[#161616] border border-[#2B2B2B] focus:border-[#FF7A00] text-white px-3.5 py-2.5 text-xs font-mono-tech outline-none transition-colors"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555555]">
                  <KeyRound size={14} />
                </div>
              </div>
            </div>

            {needsSetup && (
              <div>
                <label className="block text-xs text-[#AAAAAA] mb-1.5 font-mono-tech">
                  CONFIRM ADMIN PASSWORD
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
                  className="w-full bg-[#161616] border border-[#2B2B2B] focus:border-[#FF7A00] text-white px-3.5 py-2.5 text-xs font-mono-tech outline-none transition-colors"
                />
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={isVerifying}
                data-testid="admin-signin-submit"
                className="w-full py-3 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 min-h-[44px]"
              >
                {isVerifying ? (
                  <>
                    <Cpu size={14} className="animate-spin" />
                    <span>{needsSetup ? 'Securing Admin Portal...' : 'Verifying Credentials...'}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={15} />
                    <span>{needsSetup ? 'Claim Admin Portal & Sign In' : 'Sign In to Admin Portal'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Footer Navigation */}
        <div className="mt-6 pt-5 border-t border-[#1C1C1C] flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={onSwitchToCustomer}
            className="text-[#888888] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer min-h-[36px]"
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
