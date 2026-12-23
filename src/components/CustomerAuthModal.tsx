import React, { useState } from 'react';
import {
  Car,
  Check,
  ChevronRight,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { CustomerProfile } from '../data/seedData';
import {
  MIN_PASSWORD_LENGTH,
  isValidEmail,
  registerCustomerAuth,
  sendPasswordResetForEmail,
  signInCustomerAuth,
  signOutAuth,
} from '../lib/firebase';
import { checkAuthRateLimit, reportAuthAttempt } from '../lib/agentApi';
import { BrandLogo } from './BrandLogo';

interface CustomerAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentCustomer: CustomerProfile | null;
  onLogin: (customer: CustomerProfile) => void;
  onLogout: () => void;
  onViewServiceHistory?: () => void;
  onBookDoorstep?: () => void;
}

export function CustomerAuthModal({
  isOpen,
  onClose,
  currentCustomer,
  onLogin,
  onLogout,
  onViewServiceHistory,
  onBookDoorstep,
}: CustomerAuthModalProps) {
  const [tab, setTab] = useState<'signin' | 'signup'>('signin');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const [newCustomer, setNewCustomer] = useState({
    name: '',
    phone: '',
    email: '',
    default_address: '',
    default_vehicle: '',
    fuel_type: 'Petrol' as CustomerProfile['fuel_type'],
    password: '',
  });

  if (!isOpen) return null;

  const handlePasswordReset = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    const cleanEmail = signInEmail.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      setErrorMsg('Enter your registered email address first to receive a password reset link.');
      return;
    }
    const res = await sendPasswordResetForEmail(cleanEmail);
    if (res.success) {
      setSuccessMsg(`Password reset link sent to ${cleanEmail}.`);
    } else {
      setErrorMsg(res.error || 'Could not send password reset email.');
    }
  };

  const handleManualSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = signInEmail.trim().toLowerCase();
    const pass = signInPassword;

    if (!isValidEmail(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!pass) {
      setErrorMsg('Please enter your password.');
      return;
    }

    const limitCheck = await checkAuthRateLimit('customer-login', email);
    if (!limitCheck.allowed) {
      setErrorMsg(limitCheck.error || 'Too many failed attempts. Please wait and try again.');
      return;
    }

    setIsAuthenticating(true);
    setErrorMsg('');

    const result = await signInCustomerAuth(email, pass);
    setIsAuthenticating(false);

    if (result.success && result.customer) {
      await reportAuthAttempt('customer-login', email, true);
      onLogin(result.customer);
      setSuccessMsg(`Welcome back, ${result.customer.name}!`);
      setTimeout(() => {
        setSuccessMsg('');
        onClose();
      }, 500);
    } else {
      const failReport = await reportAuthAttempt('customer-login', email, false);
      setErrorMsg(failReport.error || result.error || 'Authentication failed. Please verify credentials.');
    }
  };

  const handleRegisterNewCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = newCustomer.email.trim().toLowerCase();

    if (!newCustomer.name.trim() || !newCustomer.phone.trim() || !newCustomer.default_vehicle.trim()) {
      setErrorMsg('Please enter your full name, phone number, and vehicle details.');
      return;
    }
    if (!isValidEmail(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!newCustomer.password || newCustomer.password.length < MIN_PASSWORD_LENGTH) {
      setErrorMsg(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }

    setIsAuthenticating(true);
    setErrorMsg('');

    const result = await registerCustomerAuth({
      name: newCustomer.name.trim(),
      email,
      phone: newCustomer.phone.trim(),
      password: newCustomer.password,
      default_vehicle: newCustomer.default_vehicle.trim(),
      default_address: newCustomer.default_address.trim(),
      fuel_type: newCustomer.fuel_type,
    });

    setIsAuthenticating(false);

    if (result.success && result.customer) {
      onLogin(result.customer);
      setSuccessMsg(`Account created! Welcome to Mechamo, ${result.customer.name}.`);
      setTimeout(() => {
        setSuccessMsg('');
        onClose();
      }, 600);
    } else {
      setErrorMsg(result.error || 'Registration failed. Please check your inputs.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-auth-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fade-in"
    >
      <div className="relative w-full max-w-md bg-[#14161A] border border-[#2D323D] shadow-2xl p-6 sm:p-8">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-[#22262E]">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <div>
              <span className="font-mono-tech text-[10px] text-[#E5B85B] uppercase tracking-wider block">
                CUSTOMER PORTAL
              </span>
              <h2 id="customer-auth-title" className="font-display text-xl font-bold text-white">
                {currentCustomer ? 'My Account' : tab === 'signin' ? 'Customer Sign In' : 'Create Account'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#7C8594] hover:text-white p-1.5 transition-colors cursor-pointer"
            aria-label="Close customer login modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Feedback Alerts */}
        {errorMsg && (
          <div className="mt-4 p-3 bg-[#1F190E] border border-[#F5A623]/50 text-xs text-[#FFB366] flex items-start gap-2">
            <ShieldAlert size={14} className="shrink-0 mt-0.5 text-[#F5A623]" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="mt-4 p-3 bg-[#1A1710] border border-[#E5B85B]/50 text-xs text-[#E5B85B] flex items-center gap-2">
            <Check size={14} />
            <span>{successMsg}</span>
          </div>
        )}

        {currentCustomer ? (
          <div className="mt-6 space-y-6">
            <div className="p-4 bg-[#1A1D23] border border-[#2C313C] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <strong className="text-base font-semibold text-white block">
                    {currentCustomer.name}
                  </strong>
                  <span className="font-mono-tech text-xs text-[#E5B85B]">
                    {currentCustomer.membership_tier}
                  </span>
                </div>
                <span className="px-2 py-0.5 bg-[#1B1810] text-[#E5B85B] border border-[#3A521E] text-[10px] font-mono-tech">
                  VERIFIED CUSTOMER
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#22262E] text-xs text-[#B0B7C3]">
                <div className="flex items-center gap-2">
                  <Phone size={13} className="text-[#8E96A4]" />
                  <span>{currentCustomer.phone || 'Not provided'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail size={13} className="text-[#8E96A4]" />
                  <span className="truncate">{currentCustomer.email}</span>
                </div>
                <div className="flex items-center gap-2 sm:col-span-2">
                  <MapPin size={13} className="text-[#8E96A4] shrink-0" />
                  <span className="truncate">{currentCustomer.default_address}</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-[#181B21] border border-[#262B34] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-tech text-[10px] uppercase text-[#8E96A4] flex items-center gap-1.5">
                  <Car size={12} className="text-[#F5A623]" />
                  REGISTERED VEHICLE IN GARAGE
                </span>
                <span className="font-mono-tech text-[10px] text-[#E5B85B]">
                  {currentCustomer.fuel_type || 'Petrol'}
                </span>
              </div>
              <strong className="text-sm font-semibold text-white block">
                {currentCustomer.default_vehicle}
              </strong>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {onViewServiceHistory && (
                <button
                  type="button"
                  onClick={() => {
                    onViewServiceHistory();
                    onClose();
                  }}
                  className="px-4 py-2.5 bg-[#20242D] hover:bg-[#262B34] border border-[#363D4A] text-xs font-semibold text-white transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[40px]"
                >
                  <ShieldCheck size={14} className="text-[#E5B85B]" />
                  <span>View Invoices</span>
                </button>
              )}
              {onBookDoorstep && (
                <button
                  type="button"
                  onClick={() => {
                    onBookDoorstep();
                    onClose();
                  }}
                  className="px-4 py-2.5 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[40px]"
                >
                  <span>Book Visit</span>
                  <ChevronRight size={14} />
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-[#22262E] flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={async () => {
                  await signOutAuth();
                  onLogout();
                  setTab('signin');
                  setSignInEmail('');
                  setSignInPassword('');
                }}
                className="text-[#A1A7B3] hover:text-[#F5A623] flex items-center gap-1.5 cursor-pointer min-h-[36px]"
              >
                <LogOut size={13} />
                <span>Sign Out of Account</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 bg-[#22262E] hover:bg-[#2C313C] text-white text-xs cursor-pointer min-h-[36px]"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            <div className="flex border-b border-[#262B34]">
              <button
                type="button"
                onClick={() => {
                  setTab('signin');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`flex-1 py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer border-b-2 min-h-[38px] ${
                  tab === 'signin'
                    ? 'border-[#F5A623] text-[#F5A623]'
                    : 'border-transparent text-[#8E96A4] hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('signup');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`flex-1 py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer border-b-2 min-h-[38px] ${
                  tab === 'signup'
                    ? 'border-[#F5A623] text-[#F5A623]'
                    : 'border-transparent text-[#8E96A4] hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            {tab === 'signin' ? (
              <form onSubmit={handleManualSignIn} className="space-y-4" noValidate>
                <div>
                  <label className="block text-xs text-[#B0B7C3] mb-1.5 font-mono-tech">
                    EMAIL ADDRESS
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={signInEmail}
                      onChange={(e) => {
                        setSignInEmail(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="you@domain.com"
                      className="w-full bg-[#181B21] border border-[#2D323D] focus:border-[#F5A623] text-white px-3.5 py-2.5 text-xs outline-none transition-colors"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555555]">
                      <Mail size={14} />
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs text-[#B0B7C3] font-mono-tech">
                      PASSWORD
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
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={signInPassword}
                      onChange={(e) => {
                        setSignInPassword(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="Enter your password"
                      className="w-full bg-[#181B21] border border-[#2D323D] focus:border-[#F5A623] text-white px-3.5 py-2.5 text-xs outline-none transition-colors"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555555]">
                      <KeyRound size={14} />
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isAuthenticating}
                    className="w-full py-3 bg-[#F5A623] hover:bg-[#E09619] text-black font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 min-h-[44px]"
                  >
                    {isAuthenticating ? (
                      <>
                        <Lock size={14} className="animate-spin" />
                        <span>Signing in...</span>
                      </>
                    ) : (
                      <>
                        <Lock size={14} />
                        <span>Sign In</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('signup');
                      setErrorMsg('');
                    }}
                    className="text-xs text-[#8E96A4] hover:text-[#F5A623] cursor-pointer transition-colors"
                  >
                    Don&apos;t have an account? <span className="underline">Create an account</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegisterNewCustomer} className="space-y-3.5" noValidate>
                <div>
                  <label className="block text-xs text-[#B0B7C3] mb-1">Full name *</label>
                  <input
                    required
                    type="text"
                    value={newCustomer.name}
                    onChange={(e) =>
                      setNewCustomer((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="Enter your full name"
                    className="w-full bg-[#181B21] border border-[#2D323D] focus:border-[#F5A623] text-white px-3 py-2 text-xs outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#B0B7C3] mb-1">Phone number *</label>
                    <input
                      required
                      type="tel"
                      value={newCustomer.phone}
                      onChange={(e) =>
                        setNewCustomer((prev) => ({ ...prev, phone: e.target.value }))
                      }
                      placeholder="+91 98765 43210"
                      className="w-full bg-[#181B21] border border-[#2D323D] focus:border-[#F5A623] text-white px-3 py-2 text-xs font-mono-tech outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#B0B7C3] mb-1">Email address *</label>
                    <input
                      required
                      type="email"
                      value={newCustomer.email}
                      onChange={(e) =>
                        setNewCustomer((prev) => ({ ...prev, email: e.target.value }))
                      }
                      placeholder="you@domain.com"
                      className="w-full bg-[#181B21] border border-[#2D323D] focus:border-[#F5A623] text-white px-3 py-2 text-xs outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#B0B7C3] mb-1">
                    Vehicle Make &amp; Model *
                  </label>
                  <input
                    required
                    type="text"
                    value={newCustomer.default_vehicle}
                    onChange={(e) =>
                      setNewCustomer((prev) => ({ ...prev, default_vehicle: e.target.value }))
                    }
                    placeholder="e.g. 2022 Hyundai Creta or Royal Enfield Classic 350"
                    className="w-full bg-[#181B21] border border-[#2D323D] focus:border-[#F5A623] text-white px-3 py-2 text-xs outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#B0B7C3] mb-1">
                    Create Password (min {MIN_PASSWORD_LENGTH} characters) *
                  </label>
                  <input
                    required
                    type="password"
                    autoComplete="new-password"
                    value={newCustomer.password}
                    onChange={(e) =>
                      setNewCustomer((prev) => ({ ...prev, password: e.target.value }))
                    }
                    placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                    className="w-full bg-[#181B21] border border-[#2D323D] focus:border-[#F5A623] text-white px-3 py-2 text-xs outline-none"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isAuthenticating}
                    className="w-full py-3 bg-[#F5A623] hover:bg-[#E09619] disabled:opacity-50 text-black font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer min-h-[44px]"
                  >
                    {isAuthenticating ? 'Creating Account...' : 'Register & Enter Account'}
                  </button>
                </div>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('signin');
                      setErrorMsg('');
                    }}
                    className="text-xs text-[#8E96A4] hover:text-[#F5A623] cursor-pointer transition-colors"
                  >
                    Already have an account? <span className="underline">Sign in</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
