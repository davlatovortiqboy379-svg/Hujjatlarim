import { ArrowRight, Globe } from 'lucide-react';
import type { AppLang } from '../i18n';

interface LanguagePickerProps {
  onSelect: (lang: AppLang) => void;
}

export function LanguagePicker({ onSelect }: LanguagePickerProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#D9EAFF] via-[#EDE6FF] to-[#FFE5DC] px-4 py-8 text-[#1A1D38] dark:from-[#1D2047] dark:via-[#262357] dark:to-[#2F254E] dark:text-[#F1F5FF]">
      <div className="animate-vault-scale w-full max-w-[420px] rounded-[28px] border border-white/80 bg-white/95 p-6 shadow-[0_24px_65px_-20px_rgba(79,70,229,0.3)] backdrop-blur-md sm:p-8 dark:border-[#424C84]/75 dark:bg-[#252B58]/95">
        <div className="flex flex-col items-center text-center">
          <img
            src="/assets/hujjatlarim-logo.png"
            alt="Hujjatlarim"
            className="h-20 w-20 rounded-2xl object-cover shadow-[0_14px_30px_-8px_rgba(79,70,229,0.6)]"
          />
          <h1 className="mt-4 text-[25px] font-bold tracking-[-0.025em] text-[#1A1D38] dark:text-white">
            Hujjatlarim
          </h1>
          <div className="mt-2 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#5B6387] dark:text-[#BAC3E8]">
            <Globe className="h-4 w-4 text-[#4F46E5] dark:text-[#A5B4FC]" aria-hidden="true" />
            <span>Tilni tanlang · Выберите язык · Language</span>
          </div>
        </div>

        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={() => onSelect('uz')}
            className="group flex min-h-[66px] w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#C7D7FE] bg-gradient-to-r from-[#EFF6FF] via-[#EEF2FF] to-[#F5F3FF] px-4 py-3 text-left transition-all duration-150 hover:border-[#6366F1] hover:shadow-[0_10px_24px_-10px_rgba(79,70,229,0.45)] active:scale-[0.98] dark:border-[#4B589B] dark:from-[#2C366B] dark:to-[#362E6E] dark:hover:border-[#818CF8]"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#38BDF8] via-[#3B82F6] to-[#4F46E5] text-[14px] font-bold text-white shadow-[0_8px_18px_-6px_rgba(59,130,246,0.55)]">
                UZ
              </span>
              <div>
                <span className="block text-[16px] font-bold text-[#1A1D38] dark:text-white">
                  O'zbekcha
                </span>
                <span className="block text-[12.5px] text-[#5B6387] dark:text-[#BAC3E8]">
                  O'zbek tilida davom etish
                </span>
              </div>
            </div>
            <ArrowRight
              className="h-5 w-5 shrink-0 text-[#4F46E5] transition-transform group-hover:translate-x-0.5 dark:text-[#A5B4FC]"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onSelect('ru')}
            className="group flex min-h-[66px] w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#99F6E4] bg-gradient-to-r from-[#F0FDFA] via-[#ECFEFF] to-[#EFF6FF] px-4 py-3 text-left transition-all duration-150 hover:border-[#0D9488] hover:shadow-[0_10px_24px_-10px_rgba(13,148,136,0.45)] active:scale-[0.98] dark:border-[#246A68] dark:from-[#1B4549] dark:to-[#223C66] dark:hover:border-[#2DD4BF]"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2DD4BF] via-[#0D9488] to-[#0284C7] text-[14px] font-bold text-white shadow-[0_8px_18px_-6px_rgba(13,148,136,0.55)]">
                RU
              </span>
              <div>
                <span className="block text-[16px] font-bold text-[#1A1D38] dark:text-white">
                  Русский
                </span>
                <span className="block text-[12.5px] text-[#5B6387] dark:text-[#BAC3E8]">
                  Продолжить на русском языке
                </span>
              </div>
            </div>
            <ArrowRight
              className="h-5 w-5 shrink-0 text-[#0D9488] transition-transform group-hover:translate-x-0.5 dark:text-[#5EEAD4]"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onSelect('en')}
            className="group flex min-h-[66px] w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#E9D5FF] bg-gradient-to-r from-[#F5F3FF] via-[#FAF5FF] to-[#FDF2F8] px-4 py-3 text-left transition-all duration-150 hover:border-[#8B5CF6] hover:shadow-[0_10px_24px_-10px_rgba(124,58,237,0.45)] active:scale-[0.98] dark:border-[#6A4FAD] dark:from-[#342B68] dark:to-[#472A5E] dark:hover:border-[#C084FC]"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#A78BFA] via-[#7C3AED] to-[#EC4899] text-[14px] font-bold text-white shadow-[0_8px_18px_-6px_rgba(139,92,246,0.55)]">
                EN
              </span>
              <div>
                <span className="block text-[16px] font-bold text-[#1A1D38] dark:text-white">
                  English
                </span>
                <span className="block text-[12.5px] text-[#5B6387] dark:text-[#BAC3E8]">
                  Continue in English
                </span>
              </div>
            </div>
            <ArrowRight
              className="h-5 w-5 shrink-0 text-[#7C3AED] transition-transform group-hover:translate-x-0.5 dark:text-[#D8B4FE]"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </div>
  );
}
