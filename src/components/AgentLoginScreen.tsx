import React, { useState } from 'react';
import {
  ArrowLeft,
  Cpu,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import { AgentProfile } from '../data/seedData';
import { signInAgentAuth } from '../lib/firebase';

interface AgentLoginScreenProps {
  onLogin: (agent: AgentProfile) => void;
  onSwitchToCustomer: () => void;
}

export function AgentLoginScreen({ onLogin, onSwitchToCustomer }: AgentLoginScreenProps) {
  const [staffIdInput, setStaffIdInput] = useState<string>('');
  const [securityPinInput, setSecurityPinInput] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = staffIdInput.trim();
    const pin = securityPinInput.trim();

    if (!id || !pin) {
      setErrorMsg('Please enter both your Staff ID / Login and Password.');
      return;
    }

    setIsVerifying(true);
    setErrorMsg('');

    const result = await signInAgentAuth(id, pin);
    setIsVerifying(false);

    if (result.success && result.agent) {
      onLogin(result.agent);
    } else {
      setErrorMsg(result.error || 'Authentication failed. Please check your credentials.');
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
            EMPLOYEE PORTAL · RESTRICTED ACCESS
          </span>
          <h1 className="font-display text-2xl font-bold text-white mt-1 uppercase tracking-tight">
            Staff Authentication
          </h1>
          <p className="text-xs text-[#888888] mt-1.5 leading-relaxed">
            Authorized field technicians and dispatch staff log in below.
          </p>
        </div>

        {/* Error Feedback */}
        {errorMsg && (
          <div className="mt-4 p-3 bg-[#24160A] border border-[#FF7A00]/50 text-xs text-[#FFB366] flex items-start gap-2">
            <ShieldAlert size={14} className="shrink-0 mt-0.5 text-[#FF7A00]" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Only Login and Password Box */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label className="block text-xs text-[#AAAAAA] mb-1.5 font-mono-tech">
              STAFF ID / LOGIN USERNAME
            </label>
            <div className="relative">
              <input
                type="text"
                required
                autoComplete="username"
                value={staffIdInput}
                onChange={(e) => {
                  setStaffIdInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Enter Staff ID or Username"
                className="w-full bg-[#161616] border border-[#2B2B2B] focus:border-[#FF7A00] text-white px-3.5 py-2.5 text-xs font-mono-tech outline-none transition-colors"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555555]">
                <User size={14} />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#AAAAAA] mb-1.5 font-mono-tech">
              PASSWORD / SECURITY PIN
            </label>
            <div className="relative">
              <input
                type="password"
                required
                autoComplete="current-password"
                value={securityPinInput}
                onChange={(e) => {
                  setSecurityPinInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Enter Password or PIN"
                className="w-full bg-[#161616] border border-[#2B2B2B] focus:border-[#FF7A00] text-white px-3.5 py-2.5 text-xs font-mono-tech outline-none transition-colors"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555555]">
                <KeyRound size={14} />
              </div>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isVerifying}
              className="w-full py-3 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 min-h-[44px]"
            >
              {isVerifying ? (
                <>
                  <Cpu size={14} className="animate-spin" />
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <ShieldCheck size={15} />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </div>
        </form>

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
            SECURE ACCESS
          </span>
        </div>
      </div>
    </div>
  );
}
