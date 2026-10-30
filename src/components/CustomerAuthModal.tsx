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
  User,
  X,
} from 'lucide-react';
import { CustomerProfile } from '../data/seedData';
import { registerCustomerAuth, signInCustomerAuth, signOutAuth } from '../lib/firebase';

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

  // Sign in form state - strictly empty, never prefilled with customer details
  const [signInIdentifier, setSignInIdentifier] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  // Sign up form state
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

  const handleManualSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const login = signInIdentifier.trim();
    const pass = signInPassword.trim();

    if (!login || !pass) {
      setErrorMsg('Please enter both your login (email or phone) and password.');
      return;
    }

    setIsAuthenticating(true);
    setErrorMsg('');

    const result = await signInCustomerAuth(login, pass);
    setIsAuthenticating(false);

    if (result.success && result.customer) {
      onLogin(result.customer);
      setSuccessMsg(`Welcome back, ${result.customer.name}!`);
      setTimeout(() => {
        setSuccessMsg('');
        onClose();
      }, 500);
    } else {
      setErrorMsg(result.error || 'Authentication failed. Please verify credentials.');
    }
  };

  const handleRegisterNewCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomer.name.trim() || !newCustomer.phone.trim() || !newCustomer.default_vehicle.trim()) {
      setErrorMsg('Please enter your full name, phone number, and vehicle details.');
      return;
    }
    if (!newCustomer.password || newCustomer.password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    setIsAuthenticating(true);
    setErrorMsg('');

    const result = await registerCustomerAuth({
      name: newCustomer.name.trim(),
      email: newCustomer.email.trim(),
      phone: newCustomer.phone.trim(),
      password: newCustomer.password,
      default_vehicle: newCustomer.default_vehicle.trim(),
      default_address: newCustomer.default_address.trim(),
      fuel_type: newCustomer.fuel_type,
    });

    setIsAuthenticating(false);

    if (result.success && result.customer) {
      onLogin(result.customer);
      setSuccessMsg(`Account created! Welcome to Mechapro, ${result.customer.name}.`);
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
      <div className="relative w-full max-w-md bg-[#111111] border border-[#2B2B2B] shadow-2xl p-6 sm:p-8">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-[#222222]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#FF7A00]/10 border border-[#FF7A00]/40 text-[#FF7A00] grid place-items-center">
              <User size={18} />
            </div>
            <div>
              <span className="font-mono-tech text-[10px] text-[#A3E635] uppercase tracking-wider block">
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
            className="text-[#777777] hover:text-white p-1.5 transition-colors cursor-pointer"
            aria-label="Close customer login modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Feedback Alerts */}
        {errorMsg && (
          <div className="mt-4 p-3 bg-[#24160A] border border-[#FF7A00]/50 text-xs text-[#FFB366] flex items-start gap-2">
            <ShieldAlert size={14} className="shrink-0 mt-0.5 text-[#FF7A00]" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="mt-4 p-3 bg-[#11240F] border border-[#A3E635]/50 text-xs text-[#A3E635] flex items-center gap-2">
            <Check size={14} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* LOGGED IN VIEW: Only shown when currently authenticated */}
        {currentCustomer ? (
          <div className="mt-6 space-y-6">
            <div className="p-4 bg-[#161616] border border-[#2A2A2A] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <strong className="text-base font-semibold text-white block">
                    {currentCustomer.name}
                  </strong>
                  <span className="font-mono-tech text-xs text-[#A3E635]">
                    {currentCustomer.membership_tier}
                  </span>
                </div>
                <span className="px-2 py-0.5 bg-[#1B2611] text-[#A3E635] border border-[#3A521E] text-[10px] font-mono-tech">
                  VERIFIED CUSTOMER
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#222222] text-xs text-[#AAAAAA]">
                <div className="flex items-center gap-2">
                  <Phone size={13} className="text-[#888888]" />
                  <span>{currentCustomer.phone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail size={13} className="text-[#888888]" />
                  <span className="truncate">{currentCustomer.email}</span>
                </div>
                <div className="flex items-center gap-2 sm:col-span-2">
                  <MapPin size={13} className="text-[#888888] shrink-0" />
                  <span className="truncate">{currentCustomer.default_address}</span>
                </div>
              </div>
            </div>

            {/* Garage vehicle card */}
            <div className="p-4 bg-[#141414] border border-[#262626] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-tech text-[10px] uppercase text-[#888888] flex items-center gap-1.5">
                  <Car size={12} className="text-[#FF7A00]" />
                  REGISTERED VEHICLE IN GARAGE
                </span>
                <span className="font-mono-tech text-[10px] text-[#A3E635]">
                  {currentCustomer.fuel_type || 'Petrol'}
                </span>
              </div>
              <strong className="text-sm font-semibold text-white block">
                {currentCustomer.default_vehicle}
              </strong>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {onViewServiceHistory && (
                <button
                  type="button"
                  onClick={() => {
                    onViewServiceHistory();
                    onClose();
                  }}
                  className="px-4 py-2.5 bg-[#1C1C1C] hover:bg-[#262626] border border-[#333333] text-xs font-semibold text-white transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[40px]"
                >
                  <ShieldCheck size={14} className="text-[#A3E635]" />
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
                  className="px-4 py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[40px]"
                >
                  <span>Book Visit</span>
                  <ChevronRight size={14} />
                </button>
              )}
            </div>

            {/* Logout button */}
            <div className="pt-4 border-t border-[#222222] flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={async () => {
                  await signOutAuth();
                  onLogout();
                  setTab('signin');
                  setSignInIdentifier('');
                  setSignInPassword('');
                }}
                className="text-[#999999] hover:text-[#FF7A00] flex items-center gap-1.5 cursor-pointer min-h-[36px]"
              >
                <LogOut size={13} />
                <span>Sign Out of Account</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 bg-[#1F1F1F] hover:bg-[#2A2A2A] text-white text-xs cursor-pointer min-h-[36px]"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          /* LOGGED OUT LOGIN FORM: STRICTLY ONLY LOGIN AND PASSWORD BOX */
          <div className="mt-6 space-y-5">
            {/* Clean Tab Switcher: Sign In vs Register */}
            <div className="flex border-b border-[#262626]">
              <button
                type="button"
                onClick={() => {
                  setTab('signin');
                  setErrorMsg('');
                }}
                className={`flex-1 py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer border-b-2 min-h-[38px] ${
                  tab === 'signin'
                    ? 'border-[#FF7A00] text-[#FF7A00]'
                    : 'border-transparent text-[#888888] hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('signup');
                  setErrorMsg('');
                }}
                className={`flex-1 py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer border-b-2 min-h-[38px] ${
                  tab === 'signup'
                    ? 'border-[#FF7A00] text-[#FF7A00]'
                    : 'border-transparent text-[#888888] hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            {tab === 'signin' ? (
              /* STRICTLY ONLY LOGIN AND PASSWORD BOX PROVIDED */
              <form onSubmit={handleManualSignIn} className="space-y-4" noValidate>
                <div>
                  <label className="block text-xs text-[#AAAAAA] mb-1.5 font-mono-tech">
                    EMAIL OR MOBILE NUMBER
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={signInIdentifier}
                      onChange={(e) => {
                        setSignInIdentifier(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="Enter your email or phone number"
                      className="w-full bg-[#141414] border border-[#2B2B2B] focus:border-[#FF7A00] text-white px-3.5 py-2.5 text-xs outline-none transition-colors"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555555]">
                      <User size={14} />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#AAAAAA] mb-1.5 font-mono-tech">
                    PASSWORD
                  </label>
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
                      className="w-full bg-[#141414] border border-[#2B2B2B] focus:border-[#FF7A00] text-white px-3.5 py-2.5 text-xs outline-none transition-colors"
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
                    className="w-full py-3 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 min-h-[44px]"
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
                    className="text-xs text-[#888888] hover:text-[#FF7A00] cursor-pointer transition-colors"
                  >
                    Don't have an account? <span className="underline">Create an account</span>
                  </button>
                </div>
              </form>
            ) : (
              /* REGISTRATION FORM FOR NEW CUSTOMER */
              <form onSubmit={handleRegisterNewCustomer} className="space-y-3.5" noValidate>
                <div>
                  <label className="block text-xs text-[#AAAAAA] mb-1">Full name *</label>
                  <input
                    required
                    type="text"
                    value={newCustomer.name}
                    onChange={(e) =>
                      setNewCustomer((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="Enter your full name"
                    className="w-full bg-[#141414] border border-[#2B2B2B] focus:border-[#FF7A00] text-white px-3 py-2 text-xs outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#AAAAAA] mb-1">Phone number *</label>
                    <input
                      required
                      type="tel"
                      value={newCustomer.phone}
                      onChange={(e) =>
                        setNewCustomer((prev) => ({ ...prev, phone: e.target.value }))
                      }
                      placeholder="+91 98765 43210"
                      className="w-full bg-[#141414] border border-[#2B2B2B] focus:border-[#FF7A00] text-white px-3 py-2 text-xs font-mono-tech outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#AAAAAA] mb-1">Email address</label>
                    <input
                      type="email"
                      value={newCustomer.email}
                      onChange={(e) =>
                        setNewCustomer((prev) => ({ ...prev, email: e.target.value }))
                      }
                      placeholder="name@example.com"
                      className="w-full bg-[#141414] border border-[#2B2B2B] focus:border-[#FF7A00] text-white px-3 py-2 text-xs outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#AAAAAA] mb-1">
                    Vehicle Make & Model *
                  </label>
                  <input
                    required
                    type="text"
                    value={newCustomer.default_vehicle}
                    onChange={(e) =>
                      setNewCustomer((prev) => ({ ...prev, default_vehicle: e.target.value }))
                    }
                    placeholder="e.g. 2022 Hyundai Creta or Royal Enfield Classic 350"
                    className="w-full bg-[#141414] border border-[#2B2B2B] focus:border-[#FF7A00] text-white px-3 py-2 text-xs outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#AAAAAA] mb-1">Create Password *</label>
                  <input
                    required
                    type="password"
                    value={newCustomer.password}
                    onChange={(e) =>
                      setNewCustomer((prev) => ({ ...prev, password: e.target.value }))
                    }
                    placeholder="Create a password"
                    className="w-full bg-[#141414] border border-[#2B2B2B] focus:border-[#FF7A00] text-white px-3 py-2 text-xs outline-none"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full py-3 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer min-h-[44px]"
                  >
                    Register & Enter Account
                  </button>
                </div>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('signin');
                      setErrorMsg('');
                    }}
                    className="text-xs text-[#888888] hover:text-[#FF7A00] cursor-pointer transition-colors"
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
