import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { DICTS, type AppLang } from '../i18n';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function getFallbackLang(): AppLang {
  try {
    const val = window.localStorage.getItem('hujjatlarim_lang_v1');
    if (val === 'en' || val === 'uz') return val;
  } catch {
    // ignore
  }
  return 'uz';
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Unexpected error.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const t = DICTS[getFallbackLang()];
    const isQuota = this.state.message.toLowerCase().includes('quota exceeded');

    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#D9EAFF] via-[#EDE6FF] to-[#FFE5DC] p-5 dark:from-[#1D2047] dark:via-[#262357] dark:to-[#2F254E]">
        <div className="w-full max-w-md rounded-3xl border border-[#E4E8F8] bg-white p-6 text-center shadow-[0_24px_60px_-20px_rgba(79,70,229,0.28)] dark:border-[#3D477A] dark:bg-[#262C5A]">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFE4E6] text-[#E11D48] dark:bg-[#5E2B49] dark:text-[#FDA4AF]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-[19px] font-bold text-[#1A1D38] dark:text-white">
            {isQuota ? t.quotaExceededTitle : t.unexpectedErrorTitle}
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#525A7B] dark:text-[#C5CEEE]">
            {isQuota ? t.quotaExceededBody : t.unexpectedErrorBody}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-5 text-[14px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.5)] hover:opacity-95"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{t.reloadBtn}</span>
          </button>
        </div>
      </div>
    );
  }
}
