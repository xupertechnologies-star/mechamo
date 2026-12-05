import React, { useState } from 'react';
import {
  ArrowLeft,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Truck,
  User,
  Wrench,
} from 'lucide-react';
import {
  AgentAttendanceRecord,
  AgentPayoutRecord,
  FieldAgentRecord,
} from '../data/fieldAgents';
import { loginFieldAgentApi } from '../lib/agentApi';

interface FieldAgentLoginScreenProps {
  onLogin: (session: {
    agent: FieldAgentRecord;
    attendance: AgentAttendanceRecord[];
    payouts: AgentPayoutRecord[];
  }) => void;
  onSwitchToCustomer: () => void;
  onSwitchToAdmin: () => void;
}

export function FieldAgentLoginScreen({
  onLogin,
  onSwitchToCustomer,
  onSwitchToAdmin,
}: FieldAgentLoginScreenProps) {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedId = loginId.trim();
    const trimmedPass = password.trim();

    if (!trimmedId || !trimmedPass) {
      setErrorMsg('Please enter both your Field Agent Login ID and Password.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);

    try {
      const result = await loginFieldAgentApi({
        loginId: trimmedId,
        password: trimmedPass,
      });
      onLogin({
        agent: result.agent,
        attendance: result.attendance,
        payouts: result.payouts,
      });
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Invalid credentials. Confirm your Login ID and Password with the Admin Portal.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 bg-[#090909]">
      <div className="max-w-3xl w-full mx-auto">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[#A3E635] font-mono-tech text-[10px] tracking-[0.16em] uppercase">
              <Wrench size={14} />
              <span>MECHAPRO FIELD AGENT APP · MECHANIC &amp; DELIVERY LOGIN</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase text-white mt-2">
              Field Agent{' '}
              <em className="not-italic bg-gradient-to-r from-[#FF7A00] to-[#A3E635] bg-clip-text text-transparent">
                Portal Access
              </em>
            </h1>
            <p className="text-xs sm:text-sm text-[#888888] mt-1">
              Sign in with the Login ID and Password issued in the Admin Portal. Logging in marks
              your daily attendance and makes you eligible for live job allocation in your city zone.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onSwitchToCustomer}
              className="px-3.5 py-2 border border-[#2B2B2B] bg-[#141414] hover:border-[#FF7A00] text-xs text-[#CCCCCC] hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft size={14} />
              <span>Customer Portal</span>
            </button>
            <button
              type="button"
              onClick={onSwitchToAdmin}
              className="px-3.5 py-2 border border-[#2B2B2B] bg-[#141414] hover:border-[#A3E635] text-xs text-[#A3E635] hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShieldCheck size={14} />
              <span>Admin Portal</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#262626] bg-[#111111]">
          {/* Left: Login Form */}
          <div className="lg:col-span-7 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-[#262626]">
            <div className="flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-wider text-[#FF7A00] mb-5">
              <KeyRound size={15} />
              <span>AGENT CREDENTIAL AUTHENTICATION</span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block font-mono-tech text-[10px] uppercase tracking-wider text-[#999999] mb-1.5">
                  Field Agent Login ID
                </label>
                <div className="relative">
                  <User
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#666666]"
                  />
                  <input
                    type="text"
                    required
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    data-testid="field-agent-login-id-input"
                    placeholder="e.g. mech.arjun or del.ravi"
                    className="w-full bg-[#0A0A0A] border border-[#2B2B2B] pl-10 pr-4 py-3 text-sm text-white font-mono-tech outline-none focus:border-[#A3E635]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono-tech text-[10px] uppercase tracking-wider text-[#999999] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#666666]"
                  />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    data-testid="field-agent-password-input"
                    placeholder="Enter password set by Admin"
                    className="w-full bg-[#0A0A0A] border border-[#2B2B2B] pl-10 pr-4 py-3 text-sm text-white font-mono-tech outline-none focus:border-[#A3E635]"
                  />
                </div>
              </div>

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
                className="w-full py-3.5 bg-[#A3E635] hover:bg-[#93D12E] disabled:opacity-60 text-black font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShieldCheck size={16} />
                <span>{submitting ? 'Verifying Credentials...' : 'Sign In & Start Shift'}</span>
              </button>
            </form>
          </div>

          {/* Right: Classification Role Overview */}
          <div className="lg:col-span-5 p-6 sm:p-8 bg-[#0C0C0C] flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#A3E635] block">
                TWO FIELD AGENT CLASSIFICATIONS
              </span>

              <div className="p-4 border border-[#262626] bg-[#131313] space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Wrench size={14} className="text-[#A3E635]" />
                  <span>Type 1: Mechanic App</span>
                </div>
                <p className="text-[11px] text-[#999999] leading-relaxed">
                  View only vehicles allocated to you by Admin (matched by 2W/4W class, specialty,
                  and city zone). Add or remove fixed-price catalog items on customer estimations,
                  accept or cancel bookings, and view read-only records &amp; portal info.
                </p>
              </div>

              <div className="p-4 border border-[#262626] bg-[#131313] space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Truck size={14} className="text-[#FF7A00]" />
                  <span>Type 2: Delivery Agent App</span>
                </div>
                <p className="text-[11px] text-[#999999] leading-relaxed">
                  Deliver spare parts orders allocated by Admin for your city delivery zone. View
                  all allocated, pending, and delivered bookings as a record and confirm customer
                  OTP handovers.
                </p>
              </div>
            </div>

            <div className="p-3.5 border border-[#253616] bg-[#10180A] text-[11px] text-[#B8D982] leading-relaxed">
              Need a Login ID or Password? Ask your Operations Administrator to create your profile
              or set your password inside{' '}
              <button
                type="button"
                onClick={onSwitchToAdmin}
                className="underline text-[#A3E635] font-semibold cursor-pointer"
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
