/*
 * Faqat ilova egasiga (davlatovortiqboy379@gmail.com) ko'rinadigan Statistika oynasi.
 * Server tarafidagi Firestore qoidalari boshqa barcha foydalanuvchilarni rad etadi.
 */

import { useEffect, useId, useState } from 'react';
import {
  X,
  BarChart3,
  Users,
  Activity,
  Download,
  FileText,
  Image as ImageIcon,
  Camera,
  RefreshCw,
  ShieldCheck,
  Loader2,
  AlertTriangle,
  Globe2,
  FolderPlus,
  Network,
} from 'lucide-react';
import architectureMapUrl from '../assets/images/hujjatlarim_architecture_map_1798212635021.jpg';
import {
  fetchOwnerStatistics,
  OWNER_ADMIN_EMAIL,
  type OwnerStatsSummary,
} from '../adminStatsService';
import { useLanguage } from '../i18n';

interface AdminStatsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AdminStatsModal({ isOpen, onClose }: AdminStatsModalProps) {
  const { lang } = useLanguage();
  const titleId = useId();
  const [stats, setStats] = useState<OwnerStatsSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'stats' | 'map'>('stats');

  const tr = (uz: string, ru: string, en: string) =>
    lang === 'uz' ? uz : lang === 'ru' ? ru : en;

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOwnerStatistics();
      setStats(data);
    } catch {
      setError(
        tr(
          "Statistikani yuklab bo'lmadi. Birozdan so'ng qayta urinib ko'ring.",
          'Не удалось загрузить статистику. Попробуйте снова чуть позже.',
          'Could not load statistics. Please try again in a moment.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setTab('stats');
    void load();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const maxDailyActive = stats
    ? Math.max(1, ...stats.recentDays.map((d) => d.activeUsers))
    : 1;

  const totalLangUsers = stats ? stats.uzUsers + stats.enUsers + stats.ruUsers : 0;
  const uzPct =
    stats && totalLangUsers > 0 ? Math.round((stats.uzUsers / totalLangUsers) * 100) : 0;
  const ruPct =
    stats && totalLangUsers > 0 ? Math.round((stats.ruUsers / totalLangUsers) * 100) : 0;
  const enPct =
    stats && totalLangUsers > 0 ? Math.round((stats.enUsers / totalLangUsers) * 100) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-vault-fade fixed inset-0 z-50 flex items-end justify-center bg-[#1F2D47]/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="animate-vault-scale flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#DCE3EE] bg-white shadow-2xl sm:rounded-3xl dark:border-[#3D477A] dark:bg-[#232954]">
        <div
          className="h-1.5 w-full bg-gradient-to-r from-[#2563EB] via-[#7C3AED] to-[#EC4899]"
          aria-hidden="true"
        />

        {/* Sarlavha */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E5EBF3] px-5 py-4 dark:border-[#3A4475]">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.6)]">
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id={titleId}
                className="truncate text-[18px] font-bold tracking-[-0.015em] text-[#1A1D38] dark:text-white"
              >
                {tr('Ilova statistikasi', 'Статистика приложения', 'App Statistics')}
              </h2>
              <p className="truncate text-[12px] text-[#646B8E] dark:text-[#B1BAE0]">
                {OWNER_ADMIN_EMAIL}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              aria-label={tr('Yangilash', 'Обновить', 'Refresh')}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-[#5D6588] transition-colors hover:bg-[#EEF2FF] hover:text-[#4F46E5] disabled:opacity-50 dark:text-[#B8C2EA] dark:hover:bg-[#313A70]"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Yopish', 'Закрыть', 'Close')}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-[#5D6588] transition-colors hover:bg-[#F1F5FF] hover:text-[#1A1D38] dark:text-[#B8C2EA] dark:hover:bg-[#313A70] dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Bo'limlar almashish: Statistika / Arxitektura */}
          <div
            role="tablist"
            className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E4E8F8] bg-[#F5F7FF] p-1 dark:border-[#3A4475] dark:bg-[#2A3163]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'stats'}
              onClick={() => setTab('stats')}
              className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl text-[13px] font-semibold transition-colors ${
                tab === 'stats'
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-sm'
                  : 'text-[#646B8E] hover:text-[#1A1D38] dark:text-[#B1BAE0]'
              }`}
            >
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              <span>{tr('Statistika', 'Статистика', 'Statistics')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'map'}
              onClick={() => setTab('map')}
              className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl text-[13px] font-semibold transition-colors ${
                tab === 'map'
                  ? 'bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm'
                  : 'text-[#646B8E] hover:text-[#1A1D38] dark:text-[#B1BAE0]'
              }`}
            >
              <Network className="h-4 w-4" aria-hidden="true" />
              <span>{tr('Arxitektura xaritasi', 'Карта архитектуры', 'Architecture map')}</span>
            </button>
          </div>

          {tab === 'map' ? (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-2xl border border-[#DCE3EE] bg-[#F6F8FF] shadow-sm dark:border-[#424C84]">
                <img
                  src={architectureMapUrl}
                  alt={tr(
                    'Hujjatlarim arxitektura xaritasi',
                    'Карта архитектуры Hujjatlarim',
                    'Hujjatlarim architecture map'
                  )}
                  referrerPolicy="no-referrer"
                  className="h-auto w-full object-contain"
                />
              </div>

              <a
                href={architectureMapUrl}
                download="hujjatlarim_architecture_map.jpg"
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 text-[13.5px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.55)]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{tr('Rasmni yuklab olish (JPG)', 'Скачать изображение (JPG)', 'Download image (JPG)')}</span>
              </a>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#DBEAFE] bg-[#F8FAFF] p-3.5 text-[12.5px] leading-relaxed text-[#334155] dark:border-[#3A4D86] dark:bg-[#2A3163] dark:text-[#DCE3FF]">
                  <p className="font-bold text-[#1D4ED8] dark:text-[#93C5FD]">
                    {tr('1. Frontend (Qurilma / PWA)', '1. Frontend (Устройство / PWA)', '1. Frontend (Browser / PWA)')}
                  </p>
                  <p className="mt-1">
                    {tr(
                      "React 19, TypeScript, Tailwind CSS va oflayn PWA. Surat tayyorlash studiyasi (MediaPipe AI + 16 kiyim) 100% qurilmaning o'zida ishlaydi.",
                      'React 19, TypeScript, Tailwind CSS и офлайн-PWA. Фотостудия и сканер работают на 100% локально на устройстве.',
                      'React 19, TypeScript, Tailwind CSS & offline PWA. Photo Studio runs 100% locally on-device.'
                    )}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E9D5FF] bg-[#F8FAFF] p-3.5 text-[12.5px] leading-relaxed text-[#334155] dark:border-[#53428E] dark:bg-[#2A3163] dark:text-[#DCE3FF]">
                  <p className="font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
                    {tr('2. Backend (Google Firebase)', '2. Backend (Google Firebase)', '2. Backend (Google Firebase)')}
                  </p>
                  <p className="mt-1">
                    {tr(
                      'Firebase Auth (Google kirish) va Cloud Firestore bazasi: profil, hujjatlar, alohida rasmlar, guruhlar, taklif kodlari, ruxsatlar va statistika.',
                      'Firebase Auth (вход через Google) и база Cloud Firestore со строгим разделением коллекций.',
                      'Firebase Auth (Google sign-in) and Cloud Firestore collections with strict separation.'
                    )}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#D1FAE5] bg-[#F8FAFF] p-3.5 text-[12.5px] leading-relaxed text-[#334155] dark:border-[#2C645E] dark:bg-[#2A3163] dark:text-[#DCE3FF]">
                  <p className="font-bold text-[#047857] dark:text-[#6EE7B7]">
                    {tr('3. Live ma’lumotlar (Real-Time)', '3. Синхронизация в реальном времени', '3. Live Real-Time Sync')}
                  </p>
                  <p className="mt-1">
                    {tr(
                      "Firestore onSnapshot tinglovchilari orqali o'zgarishlar sahifani yangilamasdan barcha qurilmalarda darhol ko'rinadi.",
                      'Подписки Firestore onSnapshot мгновенно обновляют данные на всех устройствах.',
                      'Firestore onSnapshot listeners push updates instantly across devices.'
                    )}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#FBCFE8] bg-[#F8FAFF] p-3.5 text-[12.5px] leading-relaxed text-[#334155] dark:border-[#7A3F63] dark:bg-[#2A3163] dark:text-[#DCE3FF]">
                  <p className="font-bold text-[#BE185D] dark:text-[#F9A8D4]">
                    {tr('4. Xavfsizlik (4 qatlam)', '4. Безопасность (4 уровня)', '4. Security (4 Layers)')}
                  </p>
                  <p className="mt-1">
                    {tr(
                      "Google kirish, serverdagi default-deny qoidalar, ixtiyoriy PBKDF2-SHA256 kirish paroli va rasmlarni lokal qayta ishlash.",
                      'Вход Google, серверные правила default-deny, пароль PBKDF2-SHA256 и локальная обработка фото.',
                      'Google Sign-In, server-side default-deny rules, optional PBKDF2-SHA256 app lock, and local photo processing.'
                    )}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Maxfiylik xabari */}
              <div className="flex items-start gap-2.5 rounded-2xl border border-[#C7D2FE] bg-[#EEF2FF] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#312E81] dark:border-[#4955A0] dark:bg-[#2F3872] dark:text-[#E0E7FF]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4F46E5] dark:text-[#A5B4FC]" />
                <span>
                  {tr(
                    "Bu sahifa faqat sizning akkauntingizga ko'rinadi (server darajasida himoyalangan). Foydalanuvchilarning hujjatlari, rasmlari va shaxsiy ma'lumotlari bu yerda saqlanmaydi — faqat umumiy sonlar.",
                    'Этот раздел виден только владельцу приложения (защищено правилами сервера). Документы, фото и личные данные пользователей не отображаются — только общие счётчики.',
                    'Only your owner account can view this panel (enforced by server rules). No private documents, photos, or emails are included — only anonymous totals.'
                  )}
                </span>
              </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-[#FDA4AF] bg-[#FFF1F2] px-4 py-3 text-[13px] text-[#9F1239] dark:border-[#9F1239] dark:bg-[#4A2034] dark:text-[#FECDD3]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading && !stats ? (
            <div className="flex flex-col items-center justify-center gap-3 py-14 text-[#646B8E] dark:text-[#B1BAE0]">
              <Loader2 className="h-7 w-7 animate-spin text-[#4F46E5] dark:text-[#A5B4FC]" />
              <p className="text-[13.5px]">
                {tr('Statistika yuklanmoqda…', 'Загрузка статистики…', 'Loading statistics…')}
              </p>
            </div>
          ) : stats ? (
            <>
              {/* Asosiy 4 ta ko'rsatkich */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-[#DBEAFE] bg-gradient-to-br from-[#EFF6FF] to-white p-3.5 dark:border-[#3A4D86] dark:from-[#26346B] dark:to-[#232954]">
                  <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#1D4ED8] dark:text-[#93C5FD]">
                    <Users className="h-4 w-4" aria-hidden="true" />
                    <span>{tr('Jami foydalanuvchi', 'Всего пользователей', 'Total users')}</span>
                  </div>
                  <p className="mt-2 text-[26px] font-extrabold tracking-tight text-[#1E1B4B] tabular-nums dark:text-white">
                    {stats.totalUsers}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#D1FAE5] bg-gradient-to-br from-[#ECFDF5] to-white p-3.5 dark:border-[#2C645E] dark:from-[#1F4A48] dark:to-[#232954]">
                  <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#047857] dark:text-[#6EE7B7]">
                    <Activity className="h-4 w-4" aria-hidden="true" />
                    <span>{tr('Bugun faol', 'Активны сегодня', 'Active today')}</span>
                  </div>
                  <p className="mt-2 text-[26px] font-extrabold tracking-tight text-[#064E3B] tabular-nums dark:text-white">
                    {stats.activeToday}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E9D5FF] bg-gradient-to-br from-[#F5F3FF] to-white p-3.5 dark:border-[#53428E] dark:from-[#362B6C] dark:to-[#232954]">
                  <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#6D28D9] dark:text-[#C4B5FD]">
                    <Activity className="h-4 w-4" aria-hidden="true" />
                    <span>{tr('Oxirgi 7 kun', 'За 7 дней', 'Last 7 days')}</span>
                  </div>
                  <p className="mt-2 text-[26px] font-extrabold tracking-tight text-[#4C1D95] tabular-nums dark:text-white">
                    {stats.active7d}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#FBCFE8] bg-gradient-to-br from-[#FDF2F8] to-white p-3.5 dark:border-[#7A3F63] dark:from-[#4C2645] dark:to-[#232954]">
                  <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#BE185D] dark:text-[#F9A8D4]">
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>{tr("O'rnatilgan (PWA)", 'Установлено (PWA)', 'Installed (PWA)')}</span>
                  </div>
                  <p className="mt-2 text-[26px] font-extrabold tracking-tight text-[#831843] tabular-nums dark:text-white">
                    {stats.installedUsers}
                  </p>
                </div>
              </div>

              {/* Oxirgi 14 kunlik faollik grafigi */}
              <div className="rounded-2xl border border-[#E5EBF3] bg-[#F9FAFF] p-4 dark:border-[#3A4475] dark:bg-[#2A3163]">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-[14px] font-bold text-[#1A1D38] dark:text-white">
                    {tr(
                      'Oxirgi 14 kunlik faol foydalanuvchilar',
                      'Активность за последние 14 дней',
                      'Daily active users (last 14 days)'
                    )}
                  </h3>
                  <span className="text-[12px] font-medium text-[#646B8E] tabular-nums dark:text-[#B1BAE0]">
                    {tr(
                      `Yangi: +${stats.totals14d.newUsers}`,
                      `Новые: +${stats.totals14d.newUsers}`,
                      `New: +${stats.totals14d.newUsers}`
                    )}
                  </span>
                </div>

                <div className="flex h-32 items-end gap-1.5 sm:gap-2">
                  {stats.recentDays.map((day) => {
                    const pct = Math.max(
                      day.activeUsers > 0 ? 12 : 4,
                      Math.round((day.activeUsers / maxDailyActive) * 100)
                    );
                    const label = day.dateKey.slice(5);
                    return (
                      <div
                        key={day.dateKey}
                        className="flex flex-1 flex-col items-center justify-end gap-1"
                        title={`${day.dateKey}: ${day.activeUsers}`}
                      >
                        <span className="text-[10px] font-semibold text-[#475569] tabular-nums dark:text-[#CBD5E1]">
                          {day.activeUsers > 0 ? day.activeUsers : ''}
                        </span>
                        <div className="flex h-20 w-full items-end">
                          <div
                            style={{ height: `${pct}%` }}
                            className={`w-full rounded-t-md transition-all ${
                              day.activeUsers > 0
                                ? 'bg-gradient-to-t from-[#4F46E5] to-[#38BDF8]'
                                : 'bg-[#E2E8F0] dark:bg-[#3E487E]'
                            }`}
                          />
                        </div>
                        <span className="hidden text-[9.5px] text-[#646B8E] tabular-nums sm:inline dark:text-[#94A3B8]">
                          {label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 14 kunlik amallar jamlanmasi */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-[#E5EBF3] bg-white p-3.5 dark:border-[#3A4475] dark:bg-[#2A3163]">
                  <div className="flex items-center gap-1.5 text-[12px] text-[#646B8E] dark:text-[#B1BAE0]">
                    <FileText className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span>{tr('Hujjatlar (14 kun)', 'Документы (14 дн.)', 'Docs saved (14d)')}</span>
                  </div>
                  <p className="mt-1.5 text-[20px] font-bold text-[#1A1D38] tabular-nums dark:text-white">
                    {stats.totals14d.docsSaved}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5EBF3] bg-white p-3.5 dark:border-[#3A4475] dark:bg-[#2A3163]">
                  <div className="flex items-center gap-1.5 text-[12px] text-[#646B8E] dark:text-[#B1BAE0]">
                    <ImageIcon className="h-3.5 w-3.5 text-[#DB2777]" />
                    <span>{tr('Suratlar (14 kun)', 'Фото (14 дн.)', 'Photos saved (14d)')}</span>
                  </div>
                  <p className="mt-1.5 text-[20px] font-bold text-[#1A1D38] tabular-nums dark:text-white">
                    {stats.totals14d.photosSaved}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5EBF3] bg-white p-3.5 dark:border-[#3A4475] dark:bg-[#2A3163]">
                  <div className="flex items-center gap-1.5 text-[12px] text-[#646B8E] dark:text-[#B1BAE0]">
                    <Camera className="h-3.5 w-3.5 text-[#7C3AED]" />
                    <span>{tr('Studiya (14 kun)', 'Студия (14 дн.)', 'Studio exports (14d)')}</span>
                  </div>
                  <p className="mt-1.5 text-[20px] font-bold text-[#1A1D38] tabular-nums dark:text-white">
                    {stats.totals14d.studioExports}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5EBF3] bg-white p-3.5 dark:border-[#3A4475] dark:bg-[#2A3163]">
                  <div className="flex items-center gap-1.5 text-[12px] text-[#646B8E] dark:text-[#B1BAE0]">
                    <FolderPlus className="h-3.5 w-3.5 text-[#059669]" />
                    <span>{tr('Guruhlar (14 kun)', 'Группы (14 дн.)', 'Groups (14d)')}</span>
                  </div>
                  <p className="mt-1.5 text-[20px] font-bold text-[#1A1D38] tabular-nums dark:text-white">
                    {stats.totals14d.groupsCreated}
                  </p>
                </div>
              </div>

              {/* Til taqsimoti */}
              <div className="rounded-2xl border border-[#E5EBF3] bg-white p-4 dark:border-[#3A4475] dark:bg-[#2A3163]">
                <div className="mb-2.5 flex items-center gap-2 text-[13.5px] font-bold text-[#1A1D38] dark:text-white">
                  <Globe2 className="h-4 w-4 text-[#4F46E5] dark:text-[#A5B4FC]" />
                  <span>{tr('Foydalanuvchilar tili', 'Язык пользователей', 'User languages')}</span>
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#3A4475]">
                  {totalLangUsers > 0 && (
                    <>
                      <div
                        style={{ width: `${uzPct}%` }}
                        className="bg-gradient-to-r from-[#2563EB] to-[#38BDF8]"
                      />
                      <div
                        style={{ width: `${ruPct}%` }}
                        className="bg-gradient-to-r from-[#0D9488] to-[#2DD4BF]"
                      />
                      <div
                        style={{ width: `${enPct}%` }}
                        className="bg-gradient-to-r from-[#7C3AED] to-[#EC4899]"
                      />
                    </>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#475569] tabular-nums dark:text-[#CBD5E1]">
                  <span>
                    O‘zbekcha: <strong>{stats.uzUsers}</strong> ({uzPct}%)
                  </span>
                  <span>
                    Русский: <strong>{stats.ruUsers}</strong> ({ruPct}%)
                  </span>
                  <span>
                    English: <strong>{stats.enUsers}</strong> ({enPct}%)
                  </span>
                </div>
              </div>
            </>
          ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
