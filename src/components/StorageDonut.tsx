/*
 * Aylana shaklidagi xotira ko'rsatkichi (Screenshot 1 va 2 uslubida).
 * Haqiqiy localStorage hajmini ko'rsatadi.
 */

import { formatBytes } from '../imageUtils';
import { useLanguage } from '../i18n';

interface StorageDonutProps {
  usedBytes: number;
  maxBytes: number;
  docCount: number;
}

export function StorageDonut({ usedBytes, maxBytes, docCount }: StorageDonutProps) {
  const { t } = useLanguage();
  const pct = maxBytes > 0 ? Math.min(100, Math.round((usedBytes / maxBytes) * 100)) : 0;
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const clampedVisible = usedBytes > 0 ? Math.max(2, pct) : 0;
  const dashOffset = circumference * (1 - clampedVisible / 100);
  const isWarning = pct >= 85;

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-[136px] w-[136px] items-center justify-center">
        <svg viewBox="0 0 124 124" className="h-full w-full -rotate-90">
          <defs>
            <linearGradient id="storage-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isWarning ? '#FB7185' : '#38BDF8'} />
              <stop offset="50%" stopColor={isWarning ? '#F43F5E' : '#4F46E5'} />
              <stop offset="100%" stopColor={isWarning ? '#E11D48' : '#8B5CF6'} />
            </linearGradient>
          </defs>
          <circle
            cx="62"
            cy="62"
            r={radius}
            fill="none"
            strokeWidth="12"
            className="stroke-[#E8ECFB] dark:stroke-[#363F72]"
          />
          <circle
            cx="62"
            cy="62"
            r={radius}
            fill="none"
            stroke="url(#storage-ring-grad)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-[22px] font-bold tracking-tight text-[#1A1D38] tabular-nums dark:text-[#F4F6FF]">
            {pct}%
          </span>
          <span className="mt-0.5 font-mono text-[11px] text-[#646B8E] tabular-nums dark:text-[#B1BAE0]">
            {formatBytes(usedBytes)} / {Math.round(maxBytes / (1024 * 1024))} MB
          </span>
        </div>
      </div>

      <p className="mt-2.5 text-[12.5px] font-medium text-[#646B8E] tabular-nums dark:text-[#B1BAE0]">
        {t.filesStored(docCount)}
      </p>
    </div>
  );
}
