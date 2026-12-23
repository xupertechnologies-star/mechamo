import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  Camera,
  Upload,
  ScanLine,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  SwitchCamera,
  FileText,
  RotateCcw,
  ArrowLeft,
} from 'lucide-react';
import { VehicleModel, VehicleType } from '../data/vehicleCatalog';
import { getFreshIdToken } from '../lib/firebase';

export type FuelTypeOption = 'Petrol' | 'Diesel' | 'CNG' | 'Hybrid' | 'Electric';
export type CardSide = 'front' | 'back';

export interface CapturedSidePhoto {
  base64: string;
  dataUrl: string;
  mimeType: string;
}

export interface ExtractedRCDetails {
  isRegistrationCard: boolean;
  bothSidesVerified?: boolean;
  vehicleType: VehicleType;
  brand: string;
  model: string;
  year: number;
  registrationNumber: string;
  fuelType: FuelTypeOption;
  ownerName?: string;
  ownerAddress?: string;
  chassisNumber?: string;
  engineNumber?: string;
  vehicleClass?: string;
  color?: string;
  cubicCapacity?: string;
  emissionNorms?: string;
  seatingCapacity?: string;
  registrationDate?: string;
  validUpto?: string;
  confidence: 'High' | 'Medium' | 'Low';
  notes?: string;
}

export interface CatalogMatchResult {
  matchedModel: VehicleModel | null;
  vehicleType: VehicleType;
  brand: string;
  model: string;
  year: number;
  registrationNumber: string;
  fuelType: FuelTypeOption;
  formattedVehicleString: string;
  usedExactCatalogMatch: boolean;
}

/**
 * Matches extracted RC card details against the stored vehicle catalog (fuzzy brand/model matching),
 * while preserving exact scanned strings when a vehicle is outside the preset dropdown list.
 */
export function matchExtractedToCatalog(
  extracted: ExtractedRCDetails,
  catalog: VehicleModel[]
): CatalogMatchResult {
  const vehicleType: VehicleType =
    extracted.vehicleType === '2-Wheeler' ? '2-Wheeler' : '4-Wheeler';
  const rawBrand = (extracted.brand || '').trim();
  const rawModel = (extracted.model || '').trim();
  const regNum = (extracted.registrationNumber || '').trim().toUpperCase();
  const currentYear = new Date().getFullYear();
  const validYear =
    extracted.year && extracted.year >= 1990 && extracted.year <= currentYear + 1
      ? extracted.year
      : currentYear - 2;

  const validFuels: FuelTypeOption[] = ['Petrol', 'Diesel', 'CNG', 'Hybrid', 'Electric'];
  const fuelType: FuelTypeOption = validFuels.includes(extracted.fuelType)
    ? extracted.fuelType
    : 'Petrol';

  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const brandNorm = norm(rawBrand);
  const modelNorm = norm(rawModel);

  const candidatesByType = catalog.filter(
    (m) => (m.vehicleType || '4-Wheeler') === vehicleType
  );
  const pool = candidatesByType.length > 0 ? candidatesByType : catalog;

  // 1. Find brand match
  const brandMatches = pool.filter((m) => {
    const cb = norm(m.brand);
    if (!brandNorm) return false;
    return (
      cb === brandNorm ||
      cb.includes(brandNorm) ||
      brandNorm.includes(cb) ||
      (brandNorm.includes('honda') && vehicleType === '2-Wheeler' && cb.includes('honda')) ||
      (brandNorm.includes('maruti') && cb.includes('maruti')) ||
      (brandNorm.includes('mercedes') && cb.includes('mercedes')) ||
      (brandNorm.includes('volkswagen') && cb.includes('volkswagen')) ||
      (brandNorm.includes('vw') && cb.includes('volkswagen')) ||
      (brandNorm.includes('hero') && cb.includes('hero'))
    );
  });

  // 2. Find model match within brandMatches (or full pool if brand had a typo)
  const searchPool = brandMatches.length > 0 ? brandMatches : pool;
  let matchedModel: VehicleModel | null = null;

  if (modelNorm) {
    matchedModel =
      searchPool.find((m) => {
        const cm = norm(m.model);
        const tokens = m.model
          .toLowerCase()
          .split(/[/,\-\s]+/)
          .filter((t) => t.length >= 2);
        return (
          cm === modelNorm ||
          cm.includes(modelNorm) ||
          modelNorm.includes(cm) ||
          tokens.some((tok) => modelNorm.includes(norm(tok)) && norm(tok).length >= 3)
        );
      }) || null;
  }

  const finalBrand = matchedModel ? matchedModel.brand : rawBrand || 'Hyundai';
  const finalModel = matchedModel ? matchedModel.model : rawModel || 'Vehicle';
  const displayBrand = rawBrand || finalBrand;
  const displayModel = rawModel || finalModel;
  const plateSuffix = regNum ? ` · ${regNum}` : '';
  const formattedVehicleString = `${validYear} ${displayBrand} ${displayModel}${plateSuffix}`;

  return {
    matchedModel,
    vehicleType: matchedModel?.vehicleType || vehicleType,
    brand: finalBrand,
    model: finalModel,
    year: validYear,
    registrationNumber: regNum,
    fuelType,
    formattedVehicleString,
    usedExactCatalogMatch: Boolean(matchedModel),
  };
}

/**
 * Compresses large mobile camera photos into a crisp JPEG under ~1600px wide for fast OCR.
 */
async function compressImageToBase64(source: File | Blob): Promise<CapturedSidePhoto> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected photo.'));
    reader.onload = () => {
      const originalDataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file. Please use JPG, PNG, or WebP.'));
      img.onload = () => {
        const maxDim = 1600;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            base64: originalDataUrl.split(',')[1] || originalDataUrl,
            dataUrl: originalDataUrl,
            mimeType: source.type || 'image/jpeg',
          });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.86);
        resolve({
          base64: compressedUrl.split(',')[1] || compressedUrl,
          dataUrl: compressedUrl,
          mimeType: 'image/jpeg',
        });
      };
      img.src = originalDataUrl;
    };
    reader.readAsDataURL(source);
  });
}

interface RegistrationCardScannerProps {
  onExtracted: (
    details: ExtractedRCDetails,
    frontPreviewDataUrl: string,
    backPreviewDataUrl?: string
  ) => void;
  compact?: boolean;
  label?: string;
  onRequireSignIn?: () => void;
}

export function RegistrationCardScanner({
  onExtracted,
  compact = false,
  label = 'Upload your vehicle RC to autofill details',
  onRequireSignIn,
}: RegistrationCardScannerProps) {
  const frontFileRef = useRef<HTMLInputElement>(null);
  const backFileRef = useRef<HTMLInputElement>(null);
  const frontNativeCameraRef = useRef<HTMLInputElement>(null);
  const backNativeCameraRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [popupOpen, setPopupOpen] = useState(false);
  const [frontPhoto, setFrontPhoto] = useState<CapturedSidePhoto | null>(null);
  const [backPhoto, setBackPhoto] = useState<CapturedSidePhoto | null>(null);

  const [cameraMode, setCameraMode] = useState(false);
  const [activeCameraSide, setActiveCameraSide] = useState<CardSide>('front');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [extractedResult, setExtractedResult] = useState<ExtractedRCDetails | null>(null);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  useEffect(() => {
    if (!popupOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isScanning) {
        stopCameraStream();
        setCameraMode(false);
        setPopupOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [popupOpen, isScanning, stopCameraStream]);

  const startCamera = useCallback(
    async (requestedFacing: 'environment' | 'user') => {
      stopCameraStream();
      setCameraError('');
      setCameraStarting(true);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraStarting(false);
        setCameraError(
          'Live camera preview is not available in this browser. Use your device camera or upload a photo below.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: requestedFacing },
            width: { ideal: 1600 },
            height: { ideal: 1000 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to access camera.';
        setCameraError(
          msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('permission')
            ? 'Camera permission was denied. Allow camera access or upload the front and back photos instead.'
            : 'Could not start live camera preview. You can still use your device camera or upload photos.'
        );
      } finally {
        setCameraStarting(false);
      }
    },
    [stopCameraStream]
  );

  const openPopup = () => {
    setScanError('');
    setPopupOpen(true);
  };

  const closePopup = () => {
    if (isScanning) return;
    stopCameraStream();
    setCameraMode(false);
    setCameraError('');
    setPopupOpen(false);
  };

  const openLiveCamera = (side: CardSide) => {
    setScanError('');
    setActiveCameraSide(side);
    setCameraMode(true);
    void startCamera(facingMode);
  };

  const exitLiveCamera = () => {
    stopCameraStream();
    setCameraMode(false);
    setCameraError('');
  };

  const toggleFacingMode = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    void startCamera(next);
  };

  const analyzeBothSides = useCallback(
    async (front: CapturedSidePhoto, back: CapturedSidePhoto) => {
      setIsScanning(true);
      setScanError('');
      setExtractedResult(null);

      try {
        const idToken = await getFreshIdToken();
        if (!idToken) {
          setScanError('Please sign in to scan your vehicle registration card.');
          onRequireSignIn?.();
          return;
        }

        const response = await fetch('/api/scan-registration-card', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            frontImageBase64: front.base64,
            frontMimeType: front.mimeType,
            backImageBase64: back.base64,
            backMimeType: back.mimeType,
          }),
        });

        const payload = await response.json().catch(() => ({}));

        if (!response.ok || !payload.success || !payload.data) {
          if (response.status === 401) {
            onRequireSignIn?.();
            throw new Error('Please sign in again to scan your registration card.');
          }
          if (response.status === 429) {
            throw new Error(
              payload.error || 'RC scan limit reached (15/day). Please try again later.'
            );
          }
          throw new Error(
            payload.error ||
              'Could not read the registration card photos. Please capture clearer, well-lit photos of both sides.'
          );
        }

        const data = payload.data as ExtractedRCDetails;

        if (!data.isRegistrationCard && !data.registrationNumber && !data.brand) {
          setScanError(
            data.notes ||
              'These photos do not appear to show a readable vehicle registration card. Hold each side flat in good lighting and try again.'
          );
          return;
        }

        setExtractedResult(data);
        onExtracted(data, front.dataUrl, back.dataUrl);

        // Close popup automatically when both sides are verified cleanly so the user sees the filled form right away
        if (data.bothSidesVerified !== false) {
          stopCameraStream();
          setCameraMode(false);
          setPopupOpen(false);
        }
      } catch (err: unknown) {
        setScanError(
          err instanceof Error
            ? err.message
            : 'Failed to scan registration card photos. Please try again.'
        );
      } finally {
        setIsScanning(false);
      }
    },
    [onExtracted, onRequireSignIn, stopCameraStream]
  );

  const applyCapturedPhoto = async (
    side: CardSide,
    photo: CapturedSidePhoto,
    fromCamera: boolean
  ) => {
    const nextFront = side === 'front' ? photo : frontPhoto;
    const nextBack = side === 'back' ? photo : backPhoto;

    if (side === 'front') {
      setFrontPhoto(photo);
    } else {
      setBackPhoto(photo);
    }
    setScanError('');
    setExtractedResult(null);

    if (nextFront && nextBack) {
      if (fromCamera) {
        exitLiveCamera();
      }
      await analyzeBothSides(nextFront, nextBack);
      return;
    }

    if (fromCamera) {
      setActiveCameraSide(side === 'front' ? 'back' : 'front');
    }
  };

  const handleCaptureFromVideo = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const canvas = document.createElement('canvas');
    const maxDim = 1600;
    let width = video.videoWidth;
    let height = video.videoHeight;
    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const base64 = dataUrl.split(',')[1] || dataUrl;

    await applyCapturedPhoto(
      activeCameraSide,
      { base64, dataUrl, mimeType: 'image/jpeg' },
      true
    );
  };

  const handleFileSelected =
    (side: CardSide) => async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      try {
        setScanError('');
        const compressed = await compressImageToBase64(file);
        await applyCapturedPhoto(side, compressed, false);
      } catch (err: unknown) {
        setScanError(err instanceof Error ? err.message : 'Unable to process image file.');
      }
    };

  const removeSide = (side: CardSide) => {
    if (side === 'front') {
      setFrontPhoto(null);
    } else {
      setBackPhoto(null);
    }
    setExtractedResult(null);
    setScanError('');
  };

  const clearAll = () => {
    setFrontPhoto(null);
    setBackPhoto(null);
    setExtractedResult(null);
    setScanError('');
  };

  const bothCaptured = Boolean(frontPhoto && backPhoto);
  const capturedCount = (frontPhoto ? 1 : 0) + (backPhoto ? 1 : 0);
  const missingSide: CardSide | null = !frontPhoto ? 'front' : !backPhoto ? 'back' : null;

  const extraDetails: { label: string; value: string }[] = extractedResult
    ? [
        extractedResult.ownerName ? { label: 'Owner', value: extractedResult.ownerName } : null,
        extractedResult.vehicleClass ? { label: 'Class', value: extractedResult.vehicleClass } : null,
        extractedResult.cubicCapacity ? { label: 'Engine', value: extractedResult.cubicCapacity } : null,
        extractedResult.emissionNorms ? { label: 'Emission', value: extractedResult.emissionNorms } : null,
        extractedResult.color ? { label: 'Color', value: extractedResult.color } : null,
        extractedResult.chassisNumber ? { label: 'Chassis', value: extractedResult.chassisNumber } : null,
      ].filter((item): item is { label: string; value: string } => Boolean(item))
    : [];

  const renderSideSlot = (
    side: CardSide,
    title: string,
    hint: string,
    photo: CapturedSidePhoto | null,
    fileInputRef: React.RefObject<HTMLInputElement | null>
  ) => (
    <div
      data-testid={`rc-slot-${side}`}
      className={`border p-3 flex flex-col justify-between gap-2.5 transition-colors ${
        photo ? 'border-[#35541D] bg-[#10160B]' : 'border-[#2D323D] bg-[#181B21]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs">
          <span className="font-semibold text-white whitespace-nowrap">{title}</span>
          <span aria-hidden="true" className="text-[#555555]">·</span>
          <span
            className={`font-mono-tech text-[11px] whitespace-nowrap ${
              photo ? 'text-[#E5B85B]' : 'text-[#8E96A4]'
            }`}
          >
            {photo ? 'Ready' : 'Required'}
          </span>
        </div>
        {photo && (
          <button
            type="button"
            disabled={isScanning}
            onClick={() => removeSide(side)}
            className="text-[#7C8594] hover:text-white disabled:opacity-50 p-0.5 cursor-pointer"
            aria-label={`Remove ${title.toLowerCase()} photo`}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {photo ? (
        <div className="space-y-2">
          <div className="aspect-[1.58/1] w-full overflow-hidden border border-[#2C3E1E] bg-black">
            <img
              src={photo.dataUrl}
              alt={`Registration card ${side} side`}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid={`rc-retake-${side}-btn`}
              disabled={isScanning}
              onClick={() => openLiveCamera(side)}
              className="px-2 py-1.5 bg-[#1F232B] hover:bg-[#262B34] disabled:opacity-50 border border-[#363D4A] text-white text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Camera size={12} className="text-[#F5A623] shrink-0" />
              <span>Retake</span>
            </button>
            <button
              type="button"
              data-testid={`rc-replace-${side}-btn`}
              disabled={isScanning}
              onClick={() => fileInputRef.current?.click()}
              className="px-2 py-1.5 bg-[#1F232B] hover:bg-[#262B34] disabled:opacity-50 border border-[#363D4A] text-white text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Upload size={12} className="text-[#E5B85B] shrink-0" />
              <span>Replace</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="aspect-[1.58/1] w-full border border-dashed border-[#343434] bg-[#0B0B0B] flex flex-col items-center justify-center p-2.5 text-center gap-1">
            <FileText size={18} className="text-[#666666]" />
            <p className="text-[11px] text-[#A1A7B3] leading-snug">{hint}</p>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid={`rc-camera-${side}-btn`}
              disabled={isScanning}
              onClick={() => openLiveCamera(side)}
              className="px-2 py-2 bg-[#F5A623] hover:bg-[#E09619] disabled:opacity-50 text-black text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap min-h-[36px]"
            >
              <Camera size={12} className="shrink-0" />
              <span>Photo</span>
            </button>
            <button
              type="button"
              data-testid={`rc-upload-${side}-btn`}
              disabled={isScanning}
              onClick={() => fileInputRef.current?.click()}
              className="px-2 py-2 bg-[#1E222A] hover:bg-[#262B34] disabled:opacity-50 border border-[#363D4A] hover:border-[#E5B85B] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap min-h-[36px]"
            >
              <Upload size={12} className="text-[#E5B85B] shrink-0" />
              <span>Upload</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div data-testid="rc-card-scanner" className="space-y-2">
      {/* Hidden File Inputs for Front & Back */}
      <input
        ref={frontFileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        onChange={handleFileSelected('front')}
        className="hidden"
        aria-label="Upload registration card front side photo"
      />
      <input
        ref={backFileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        onChange={handleFileSelected('back')}
        className="hidden"
        aria-label="Upload registration card back side photo"
      />
      <input
        ref={frontNativeCameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelected('front')}
        className="hidden"
        aria-label="Capture registration card front side photo using camera"
      />
      <input
        ref={backNativeCameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelected('back')}
        className="hidden"
        aria-label="Capture registration card back side photo using camera"
      />

      {/* Compact Inline Trigger Bar */}
      <div
        className={
          compact
            ? 'border border-[#323845] bg-[#181B21] px-3 py-2.5 flex items-center justify-between gap-3'
            : 'border border-[#F5A623]/45 bg-[#15110C] px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3'
        }
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 bg-[#1F190E] border border-[#F5A623]/50 text-[#F5A623] grid place-items-center shrink-0">
            <ScanLine size={15} />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-[13px] font-semibold text-white truncate">
              {label}
            </p>
            <p className="text-[11px] text-[#A1A7B3] truncate">
              {extractedResult
                ? `Auto-filled · ${extractedResult.year} ${extractedResult.brand} ${extractedResult.model}${extractedResult.registrationNumber ? ` · ${extractedResult.registrationNumber}` : ''}`
                : 'Front & back RC photo or upload'}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="rc-open-popup-btn"
          onClick={openPopup}
          className="px-3.5 py-2 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors min-h-[36px] whitespace-nowrap shrink-0"
        >
          <Camera size={14} className="shrink-0" />
          <span>{extractedResult ? 'Change RC' : 'Upload RC'}</span>
        </button>
      </div>

      {/* Compact Inline Confirmation Summary (Only After Auto-Fill) */}
      {extractedResult && !popupOpen && (
        <div className="px-3 py-2.5 bg-[#0F170A] border border-[#2D4719] flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <CheckCircle2 size={13} className="text-[#E5B85B] shrink-0" />
              <span className="font-semibold text-[#E5B85B]">RC Details Auto-Filled</span>
              <span aria-hidden="true" className="text-[#4B6638]">·</span>
              <span className="font-mono-tech text-[11px] text-[#D1D6E0] tabular-nums">
                {extractedResult.vehicleType} · {extractedResult.fuelType}
              </span>
            </div>
            {extraDetails.length > 0 && (
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-mono-tech text-[#99AA8C] tabular-nums">
                {extraDetails.map((item) => (
                  <span key={item.label}>
                    {item.label}: <span className="text-[#E0ECD6]">{item.value}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={clearAll}
            className="text-[#7C8594] hover:text-white cursor-pointer p-0.5 shrink-0"
            aria-label="Clear auto-filled RC details"
            title="Clear RC"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* SMALL POP-UP MODAL: UPLOAD / CAPTURE RC FRONT & BACK              */}
      {/* ================================================================= */}
      {popupOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closePopup();
            }
          }}
        >
          <div
            data-testid="rc-upload-popup"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rc-popup-title"
            className="w-full max-w-lg bg-[#14161A] border border-[#313744] shadow-2xl overflow-hidden"
          >
            {/* Pop-up Header */}
            <div className="px-4 py-3 bg-[#101216] border-b border-[#22262E] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {cameraMode ? (
                  <button
                    type="button"
                    onClick={exitLiveCamera}
                    className="p-1.5 text-[#B0B7C3] hover:text-white cursor-pointer shrink-0"
                    aria-label="Back to upload options"
                  >
                    <ArrowLeft size={16} />
                  </button>
                ) : (
                  <div className="w-7 h-7 bg-[#1F190E] border border-[#F5A623]/50 text-[#F5A623] grid place-items-center shrink-0">
                    <ScanLine size={14} />
                  </div>
                )}
                <div className="min-w-0">
                  <h3
                    id="rc-popup-title"
                    className="font-display text-sm sm:text-base font-bold text-white tracking-wide truncate"
                  >
                    Upload your vehicle RC to autofill details
                  </h3>
                  <p className="text-[11px] text-[#A1A7B3] truncate">
                    {cameraMode
                      ? activeCameraSide === 'front'
                        ? 'Step 1 of 2 · Align Front side inside frame'
                        : 'Step 2 of 2 · Flip card and align Back side'
                      : `Capture or upload both sides · ${capturedCount} of 2 ready`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isScanning}
                onClick={closePopup}
                className="p-1.5 text-[#8E96A4] hover:text-white disabled:opacity-40 cursor-pointer shrink-0"
                aria-label="Close popup"
              >
                <X size={18} />
              </button>
            </div>

            {cameraMode ? (
              /* ---------------- LIVE CAMERA VIEW INSIDE POP-UP ---------------- */
              <div>
                {/* Front / Back Switcher */}
                <div className="px-4 py-2 bg-[#101216] border-b border-[#22262E] grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveCameraSide('front')}
                    className={`px-3 py-1.5 text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      activeCameraSide === 'front'
                        ? 'bg-[#1F190E] border-[#F5A623] text-white'
                        : 'bg-[#191C22] border-[#2C313C] text-[#A1A7B3] hover:text-white'
                    }`}
                  >
                    {frontPhoto && <CheckCircle2 size={12} className="text-[#E5B85B] shrink-0" />}
                    <span>1. Front Side</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveCameraSide('back')}
                    className={`px-3 py-1.5 text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      activeCameraSide === 'back'
                        ? 'bg-[#1F190E] border-[#F5A623] text-white'
                        : 'bg-[#191C22] border-[#2C313C] text-[#A1A7B3] hover:text-white'
                    }`}
                  >
                    {backPhoto && <CheckCircle2 size={12} className="text-[#E5B85B] shrink-0" />}
                    <span>2. Back Side</span>
                  </button>
                </div>

                {/* Camera Viewfinder */}
                <div className="relative bg-black aspect-[4/3] w-full flex items-center justify-center overflow-hidden">
                  {cameraError ? (
                    <div className="p-5 text-center space-y-3.5 max-w-sm">
                      <AlertCircle size={28} className="mx-auto text-[#F5A623]" />
                      <p className="text-xs text-[#D1D6E0] leading-relaxed">{cameraError}</p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const target =
                              activeCameraSide === 'front'
                                ? frontNativeCameraRef.current
                                : backNativeCameraRef.current;
                            exitLiveCamera();
                            target?.click();
                          }}
                          className="px-3.5 py-2 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Camera size={13} />
                          <span>Device Camera</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const target =
                              activeCameraSide === 'front'
                                ? frontFileRef.current
                                : backFileRef.current;
                            exitLiveCamera();
                            target?.click();
                          }}
                          className="px-3.5 py-2 bg-[#1D1D1D] hover:bg-[#2B303A] border border-[#3C4352] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Upload size={13} className="text-[#E5B85B]" />
                          <span>Choose File</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-full object-cover"
                      />

                      {cameraStarting && (
                        <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center gap-2 text-xs font-mono-tech text-[#D1D6E0]">
                          <Loader2 size={22} className="animate-spin text-[#F5A623]" />
                          <span>Initializing camera...</span>
                        </div>
                      )}

                      {!cameraStarting && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
                          <div className="w-full max-w-sm aspect-[1.58/1] border-2 border-[#F5A623] shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] relative">
                            <span className="absolute -top-6 left-0 text-[10px] font-mono-tech uppercase text-[#F5A623] font-bold bg-black/80 px-2 py-0.5">
                              {activeCameraSide === 'front'
                                ? 'Front Side · Reg. No & Owner'
                                : 'Back Side · Make, Model & Fuel'}
                            </span>
                            <div className="absolute top-0 left-0 w-3.5 h-3.5 border-t-4 border-l-4 border-[#E5B85B]" />
                            <div className="absolute top-0 right-0 w-3.5 h-3.5 border-t-4 border-r-4 border-[#E5B85B]" />
                            <div className="absolute bottom-0 left-0 w-3.5 h-3.5 border-b-4 border-l-4 border-[#E5B85B]" />
                            <div className="absolute bottom-0 right-0 w-3.5 h-3.5 border-b-4 border-r-4 border-[#E5B85B]" />
                          </div>
                        </div>
                      )}

                      {(frontPhoto || backPhoto) && !cameraStarting && (
                        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between bg-black/80 border border-[#2C3E1E] px-2.5 py-1.5 text-[11px] text-[#E0ECD6]">
                          <span>
                            {frontPhoto && !backPhoto
                              ? 'Front captured · Flip card for Back side'
                              : !frontPhoto && backPhoto
                              ? 'Back captured · Now capture Front side'
                              : 'Both sides captured'}
                          </span>
                          <CheckCircle2 size={13} className="text-[#E5B85B] shrink-0" />
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Camera Footer */}
                <div className="px-4 py-3 bg-[#101216] border-t border-[#22262E] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {!cameraError && (
                      <button
                        type="button"
                        onClick={toggleFacingMode}
                        className="px-3 py-2 bg-[#1E222A] hover:bg-[#252932] border border-[#333946] text-xs text-[#D1D6E0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <SwitchCamera size={13} />
                        <span>Flip</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const target =
                          activeCameraSide === 'front'
                            ? frontFileRef.current
                            : backFileRef.current;
                        exitLiveCamera();
                        target?.click();
                      }}
                      className="px-3 py-2 bg-[#1E222A] hover:bg-[#252932] border border-[#333946] text-xs text-[#D1D6E0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Upload size={13} className="text-[#E5B85B]" />
                      <span>Upload</span>
                    </button>
                  </div>

                  {!cameraError && (
                    <button
                      type="button"
                      data-testid="rc-shutter-btn"
                      disabled={cameraStarting}
                      onClick={handleCaptureFromVideo}
                      className="px-4 py-2 bg-[#F5A623] hover:bg-[#E09619] disabled:opacity-50 text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Camera size={13} />
                      <span>
                        {activeCameraSide === 'front'
                          ? backPhoto
                            ? 'Capture & Autofill'
                            : 'Capture Front'
                          : frontPhoto
                          ? 'Capture & Autofill'
                          : 'Capture Back'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* ---------------- UPLOAD / CAPTURE SLOTS INSIDE POP-UP ---------------- */
              <div className="p-4 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {renderSideSlot(
                    'front',
                    '1. Front Side',
                    'Reg. number, owner, chassis & engine #',
                    frontPhoto,
                    frontFileRef
                  )}
                  {renderSideSlot(
                    'back',
                    '2. Back Side',
                    'Make, model, fuel, year & class',
                    backPhoto,
                    backFileRef
                  )}
                </div>

                {/* Single-Side Guidance */}
                {!isScanning && capturedCount === 1 && !scanError && (
                  <div className="px-3 py-2 bg-[#1A1D23] border border-[#2D323D] text-xs text-[#D1D6E0] flex items-center justify-between gap-2">
                    <span>
                      {frontPhoto
                        ? 'Add Back side to autofill complete details.'
                        : 'Add Front side to autofill complete details.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => openLiveCamera(frontPhoto ? 'back' : 'front')}
                      className="text-[#F5A623] hover:underline font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Take Photo
                    </button>
                  </div>
                )}

                {/* Scanning Progress */}
                {isScanning && (
                  <div className="p-3 bg-[#15120E] border border-[#F5A623]/45 flex items-center gap-2.5 text-xs">
                    <Loader2 size={16} className="animate-spin text-[#F5A623] shrink-0" />
                    <div>
                      <strong className="block text-white font-semibold">
                        Reading Front &amp; Back RC Details...
                      </strong>
                      <span className="text-[11px] text-[#A1A7B3]">
                        Extracting vehicle type, make, model, year, plate number &amp; fuel
                      </span>
                    </div>
                  </div>
                )}

                {/* Error Message */}
                {!isScanning && scanError && (
                  <div className="p-3 bg-[#24120A] border border-[#F5A623]/60 text-xs text-[#FFB366] flex items-start gap-2">
                    <AlertCircle size={15} className="text-[#F5A623] shrink-0 mt-0.5" />
                    <span>{scanError}</span>
                  </div>
                )}

                {/* Partial Verification Notice (kept open if one side looked unclear) */}
                {!isScanning && extractedResult && (
                  <div className="p-3 bg-[#0F170A] border border-[#2D4719] space-y-1.5 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-[#E5B85B]">
                      <CheckCircle2 size={14} className="shrink-0" />
                      <span>Details extracted and applied to your form</span>
                    </div>
                    {extractedResult.bothSidesVerified === false && (
                      <p className="text-[11px] text-[#FFB366]">
                        One side appeared unclear or duplicated. You can retake that side or click Done to review the filled form.
                      </p>
                    )}
                  </div>
                )}

                {/* Pop-up Footer Actions */}
                <div className="pt-2.5 border-t border-[#22262E] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={isScanning}
                    onClick={() => openLiveCamera(missingSide || 'front')}
                    className="px-3.5 py-2 bg-[#1E222A] hover:bg-[#252932] disabled:opacity-50 border border-[#363D4A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Camera size={13} className="text-[#F5A623]" />
                    <span>{bothCaptured ? 'Retake with Camera' : 'Capture Both with Camera'}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    {bothCaptured && !isScanning && (
                      <button
                        type="button"
                        data-testid="rc-rescan-btn"
                        onClick={() => {
                          if (frontPhoto && backPhoto) {
                            void analyzeBothSides(frontPhoto, backPhoto);
                          }
                        }}
                        className="px-3.5 py-2 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw size={13} />
                        <span>{extractedResult ? 'Re-Scan' : 'Autofill Details'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isScanning}
                      onClick={closePopup}
                      className="px-3.5 py-2 bg-[#1B1F26] hover:bg-[#22262E] border border-[#333946] text-xs text-[#D1D6E0] hover:text-white cursor-pointer whitespace-nowrap"
                    >
                      {extractedResult ? 'Done' : 'Close'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
