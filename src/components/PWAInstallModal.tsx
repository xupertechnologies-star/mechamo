import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  Share2,
  Copy,
  Check,
  X,
  ExternalLink,
  QrCode,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BrandLogo } from './BrandLogo';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PWAInstallModal({ isOpen, onClose }: PWAInstallModalProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copied, setCopied] = useState<boolean>(false);
  const [showQR, setShowQR] = useState<boolean>(true);

  if (!isOpen) return null;

  // Use the current origin or fallback to canonical shared URL
  const appUrl =
    typeof window !== 'undefined' && window.location.origin && window.location.origin !== 'null'
      ? window.location.origin
      : 'https://ais-pre-jrpl73kjupaqdm3vaybbgp-171752625774.asia-southeast1.run.app';

  const handleCopyLink = () => {
    navigator.clipboard.writeText(appUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Mechamo — Mobile Car & Bike Care',
          text: 'Book certified master mechanics with dealer-grade mobile workshop vans directly to your location.',
          url: appUrl,
        });
      } catch (err) {
        handleCopyLink();
      }
    } else {
      handleCopyLink();
    }
  };

  // QR code SVG generator using Google Chart API or inline SVG
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
    appUrl
  )}&bgcolor=14-14-14&color=FF7A00&margin=1`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-[#14161A] border border-[#2D323D] shadow-2xl p-6 sm:p-8 space-y-6 my-8 text-white">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#22262E] pb-4">
          <div>
            <div className="mb-2">
              <BrandLogo size="md" />
            </div>
            <div className="flex items-center gap-2 text-[10px] font-mono-tech uppercase text-[#E5B85B]">
              <Sparkles size={12} />
              <span>INSTALL & SHARE MECHAMO</span>
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-bold uppercase mt-1">
              Get Mechamo On Your Phone
            </h3>
            <p className="text-xs text-[#8E96A4] mt-1">
              No App Store or Play Store download required. Install directly to your home screen.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 grid place-items-center bg-[#1E222A] hover:bg-[#262B34] border border-[#363D4A] text-[#B0B7C3] hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Browser Quick Install Button (Android / Chrome / Edge / Windows / Mac) */}
        {isInstallable && !isInstalled && (
          <div className="p-4 bg-[linear-gradient(100deg,#1F190E,#181B21)] border border-[#F5A623] space-y-3">
            <div className="flex items-center justify-between">
              <strong className="text-sm font-semibold text-white flex items-center gap-2">
                <Download size={16} className="text-[#F5A623]" />
                Direct 1-Tap Browser Install Available
              </strong>
              <span className="font-mono-tech text-[10px] text-[#E5B85B]">READY</span>
            </div>
            <p className="text-xs text-[#D1D6E0] leading-relaxed">
              Your browser supports direct installation. Tap below to add Mechamo to your desktop or home screen with full offline access.
            </p>
            <button
              type="button"
              onClick={async () => {
                await install();
                onClose();
              }}
              className="w-full py-3 bg-[#F5A623] hover:bg-[#E09619] text-black font-display font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-transform active:scale-98 cursor-pointer shadow-lg"
            >
              <Download size={16} />
              <span>Install Mechamo App Now</span>
            </button>
          </div>
        )}

        {isInstalled && (
          <div className="p-3.5 bg-[#1A1710] border border-[#47391E] flex items-center gap-2.5 text-xs text-[#E5B85B]">
            <ShieldCheck size={18} className="shrink-0" />
            <span>Mechamo is already installed and running in standalone application mode!</span>
          </div>
        )}

        {/* Mobile View & QR Code Scan Tab */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center bg-[#1A1D23] border border-[#252932] p-5">
          <div className="sm:col-span-5 flex flex-col items-center justify-center text-center">
            <div className="p-2 bg-[#101216] border border-[#363D4A] shadow-md inline-block">
              <img
                src={qrCodeUrl}
                alt="Scan to open Mechamo on mobile"
                className="w-36 h-36 object-contain"
              />
            </div>
            <span className="font-mono-tech text-[10px] text-[#8E96A4] mt-2 block">
              Scan with phone camera
            </span>
          </div>

          <div className="sm:col-span-7 space-y-3 text-xs">
            <strong className="text-white block font-semibold text-sm">
              Open On Any Smartphone
            </strong>
            <p className="text-[#B0B7C3] leading-relaxed">
              Point your iPhone or Android camera at this QR code to view the live app immediately on your personal device.
            </p>
            <div className="pt-1 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3 py-1.5 bg-[#222730] hover:bg-[#2C313C] border border-[#3F4756] text-white text-[11px] font-mono-tech flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {copied ? <Check size={13} className="text-[#E5B85B]" /> : <Copy size={13} />}
                <span>{copied ? 'Link Copied!' : 'Copy App URL'}</span>
              </button>

              <button
                type="button"
                onClick={handleNativeShare}
                className="px-3 py-1.5 bg-[#F5A623]/20 hover:bg-[#F5A623]/30 border border-[#F5A623] text-[#F5A623] text-[11px] font-mono-tech flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Share2 size={13} />
                <span>Share via Chat / SMS</span>
              </button>
            </div>

            <div className="pt-2 border-t border-[#22262E] space-y-1.5">
              <span className="font-mono-tech text-[10px] text-[#E5B85B] uppercase block">
                DIRECT PORTAL LINKS:
              </span>
              <div className="flex flex-wrap gap-2 text-[11px] font-mono-tech">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`${appUrl}#customer`);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="px-2.5 py-1 bg-[#1E222A] hover:bg-[#262B34] border border-[#363D4A] text-[#D1D6E0] hover:text-white cursor-pointer"
                >
                  🚗 Copy Customer App Link
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`${appUrl}#agent`);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="px-2.5 py-1 bg-[#1E222A] hover:bg-[#262B34] border border-[#363D4A] text-[#E5B85B] hover:text-white cursor-pointer"
                >
                  🔧 Copy Agent Console Link
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Instructions by Device Platform */}
        <div className="space-y-3 pt-2">
          <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[#F5A623] block">
            HOW TO INSTALL ON MOBILE:
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {/* iOS Instructions */}
            <div className="p-3.5 bg-[#101216] border border-[#22262E] space-y-1.5">
              <div className="flex items-center gap-1.5 text-[#D1D6E0] font-semibold">
                <Smartphone size={13} className="text-[#F5A623]" />
                <span>Apple iPhone / iPad (Safari)</span>
              </div>
              <ol className="text-[11px] text-[#8E96A4] space-y-1 pl-3 list-decimal leading-relaxed">
                <li>Open the URL in <strong>Safari</strong></li>
                <li>Tap the <strong>Share</strong> button (box with up arrow)</li>
                <li>Scroll down and tap <strong>"Add to Home Screen"</strong></li>
                <li>Tap <strong>Add</strong> at top right</li>
              </ol>
            </div>

            {/* Android Instructions */}
            <div className="p-3.5 bg-[#101216] border border-[#22262E] space-y-1.5">
              <div className="flex items-center gap-1.5 text-[#D1D6E0] font-semibold">
                <Smartphone size={13} className="text-[#E5B85B]" />
                <span>Android (Chrome / Edge)</span>
              </div>
              <ol className="text-[11px] text-[#8E96A4] space-y-1 pl-3 list-decimal leading-relaxed">
                <li>Open the URL in <strong>Chrome</strong></li>
                <li>Tap the <strong>three dots (⋮)</strong> menu</li>
                <li>Tap <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong></li>
                <li>Mechamo installs like a native app</li>
              </ol>
            </div>
          </div>
        </div>

        {/* Public Web URL Readout */}
        <div className="pt-2 border-t border-[#22262E] flex items-center justify-between text-xs font-mono-tech text-[#7C8594]">
          <span className="truncate max-w-[280px] sm:max-w-[360px]" title={appUrl}>
            URL: {appUrl}
          </span>
          <button
            type="button"
            onClick={handleCopyLink}
            className="text-[#F5A623] hover:underline cursor-pointer shrink-0 ml-2"
          >
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </div>
    </div>
  );
}
