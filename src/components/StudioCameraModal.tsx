/*
 * Bepul, 100% brauzer WebRTC (getUserMedia) orqali ishlaydigan jonli portret kamera.
 * Oval biometrik yo'riqnoma, old/orqa kamera almashtirish, 3 soniyalik taymer va
 * darhol studiyaga uzatish imkoniyati bilan.
 */

import { useEffect, useId, useRef, useState } from 'react';
import { Camera, SwitchCamera, Timer, X, AlertTriangle, Loader2 } from 'lucide-react';
import { useLanguage } from '../i18n';

interface StudioCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
}

export function StudioCameraModal({
  isOpen,
  onClose,
  onCapture,
}: StudioCameraModalProps) {
  const { t } = useLanguage();
  const titleId = useId();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const countdownTimerRef = useRef<number | null>(null);

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timerOn, setTimerOn] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);

  const stopStream = () => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdown(null);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopStream();
      return;
    }

    let cancelled = false;
    setError(null);
    setStarting(true);

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (!cancelled) {
          setError(t.studioCameraError);
          setStarting(false);
        }
        return;
      }

      stopStream();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 1600 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        if (!cancelled) {
          setError(t.studioCameraError);
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    };

    void startCamera();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, facingMode]);

  if (!isOpen) return null;

  const captureFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `studio_camera_${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        stopStream();
        onCapture(file);
        onClose();
      },
      'image/jpeg',
      0.94
    );
  };

  const handleShutterClick = () => {
    if (starting || error || countdown !== null) return;
    if (!timerOn) {
      captureFrame();
      return;
    }

    let remaining = 3;
    setCountdown(remaining);
    countdownTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (countdownTimerRef.current !== null) {
          window.clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        setCountdown(null);
        captureFrame();
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-vault-fade fixed inset-0 z-[70] flex items-center justify-center bg-[#0F172A]/85 p-3 backdrop-blur-sm sm:p-5"
    >
      <div className="animate-vault-scale flex max-h-[94vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-[#3D477A] bg-[#161B38] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-[16px] font-bold">
              {t.studioCameraTitle}
            </h2>
            <p className="truncate text-[12px] text-[#CBD5E1]">{t.studioCameraHint}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModalAria}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#CBD5E1] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Viewfinder */}
        <div className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden bg-black">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`h-full w-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
          />

          {/* Oval biometrik yo'riqnoma */}
          {!error && !starting && (
            <svg
              viewBox="0 0 300 400"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <defs>
                <mask id="studio-cam-oval-mask">
                  <rect width="300" height="400" fill="white" />
                  <ellipse cx="150" cy="176" rx="86" ry="116" fill="black" />
                </mask>
              </defs>
              <rect
                width="300"
                height="400"
                fill="rgba(15, 23, 42, 0.36)"
                mask="url(#studio-cam-oval-mask)"
              />
              <ellipse
                cx="150"
                cy="176"
                rx="86"
                ry="116"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2.5"
                strokeDasharray="8 6"
              />
              <line
                x1="78"
                y1="168"
                x2="222"
                y2="168"
                stroke="rgba(255,255,255,0.55)"
                strokeWidth="1.5"
                strokeDasharray="5 5"
              />
            </svg>
          )}

          {starting && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 text-white">
              <Loader2 className="h-7 w-7 animate-spin text-[#38BDF8]" />
            </div>
          )}

          {error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#1E2547] px-6 text-center">
              <AlertTriangle className="h-9 w-9 text-[#FDA4AF]" />
              <p className="text-[13.5px] leading-relaxed text-[#E2E8F0]">{error}</p>
            </div>
          )}

          {countdown !== null && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
              <span className="flex h-24 w-24 items-center justify-center rounded-full bg-white/90 text-[48px] font-extrabold text-[#1E1B4B] shadow-2xl">
                {countdown}
              </span>
            </div>
          )}

          {flash && <div className="pointer-events-none absolute inset-0 bg-white/80" />}
        </div>

        {/* Bottom Controls */}
        <div className="flex items-center justify-between gap-4 border-t border-white/10 px-6 py-4">
          <button
            type="button"
            aria-pressed={timerOn}
            onClick={() => setTimerOn((v) => !v)}
            className={`inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1 rounded-2xl px-3 text-[12.5px] font-semibold transition-colors ${
              timerOn
                ? 'bg-[#38BDF8] text-[#0F172A]'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
            title={t.studioCameraTimer}
          >
            <Timer className="h-4 w-4" aria-hidden="true" />
            <span>3s</span>
          </button>

          <button
            type="button"
            disabled={starting || Boolean(error) || countdown !== null}
            onClick={handleShutterClick}
            aria-label={t.studioCameraCapture}
            className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-[#38BDF8] to-[#4F46E5] text-white shadow-lg transition-transform active:scale-95 disabled:opacity-45"
          >
            <Camera className="h-6 w-6" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
            aria-label={t.studioCameraSwitch}
            title={t.studioCameraSwitch}
            className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-2xl bg-white/10 text-white hover:bg-white/20"
          >
            <SwitchCamera className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
