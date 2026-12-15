import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ArrowDownUp,
  CheckCircle2,
  ClipboardCopy,
  Eye,
  Gamepad2,
  Languages,
  LogOut,
  RefreshCw,
  Search,
  ShieldAlert,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import {
  CLINIC_RANKS,
  EXAMS,
  UPGRADES,
  getClinicRank,
} from '../data/radiologyData';
import {
  fetchAllClinicUsersForAdmin,
  getServerNowMs,
  type AdminClinicUserRecord,
} from '../firebase';
import {useStageScroll} from '../hooks/useStageScroll';
import {useLanguage} from '../i18n/translations';
import type {Modality} from '../types/radiology';
import {DAILY_COOLDOWN_MS, formatCountdownHMS} from './DailyRewardModal';

interface AdminDashboardProps {
  adminName: string;
  adminEmail: string;
  onEnterGamePreview: () => void;
  onLogout: () => void;
}

type AdminSection = 'USERS' | 'GAME';
type UserFilter = 'ALL' | 'ACTIVE_24H' | 'MODALITIES' | 'CHALLENGE_100' | 'DAILY_CLAIMED';
type UserSortKey =
  | 'cash'
  | 'totalRevenue'
  | 'patientsServed'
  | 'upgradesCount'
  | 'currentDay'
  | 'totalXrEarned'
  | 'retakesCount'
  | 'updatedAt'
  | 'createdAt'
  | 'name';
type UserDetailTab = 'OVERVIEW' | 'UPGRADES' | 'CASES' | 'DAYS';

const DAY_MS = 24 * 60 * 60 * 1000;

const ADMIN_RULE_SNIPPET = `"clinics": {
  ".read": "auth != null && auth.token.email != null && auth.token.email.toLowerCase().endsWith('@admin.com')",
  "$uid": {
    ".read": "auth != null && auth.uid === $uid",
    ".write": "auth != null && auth.uid === $uid && (auth.token.email == null || !auth.token.email.toLowerCase().endsWith('@admin.com'))",`;

function formatDateTime(ts: number | undefined, isAr: boolean): string {
  if (!ts || !Number.isFinite(ts) || ts <= 0) {
    return isAr ? 'غير متوفر' : 'N/A';
  }
  try {
    return new Intl.DateTimeFormat(isAr ? 'ar-IQ' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString();
  }
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  adminName,
  adminEmail,
  onEnterGamePreview,
  onLogout,
}) => {
  const {lang, toggleLang} = useLanguage();
  const isAr = lang === 'ar';

  const [section, setSection] = useState<AdminSection>('USERS');
  const [users, setUsers] = useState<AdminClinicUserRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [permissionDenied, setPermissionDenied] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(0);
  const [ruleCopied, setRuleCopied] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [userFilter, setUserFilter] = useState<UserFilter>('ALL');
  const [sortKey, setSortKey] = useState<UserSortKey>('totalRevenue');
  const [sortDir, setSortDir] = useState<'DESC' | 'ASC'>('DESC');

  const [selectedUser, setSelectedUser] =
    useState<AdminClinicUserRecord | null>(null);
  const [detailTab, setDetailTab] = useState<UserDetailTab>('OVERVIEW');

  const {scrollRef: mainScrollRef, scrollHandlers: mainScrollHandlers} =
    useStageScroll<HTMLDivElement>(true);
  const {scrollRef: detailScrollRef, scrollHandlers: detailScrollHandlers} =
    useStageScroll<HTMLDivElement>(Boolean(selectedUser));

  const [examSearch, setExamSearch] = useState<string>('');
  const [examModalityFilter, setExamModalityFilter] = useState<
    'ALL' | Modality
  >('ALL');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    const res = await fetchAllClinicUsersForAdmin();
    setUsers(res.users);
    setPermissionDenied(res.permissionDenied);
    if (res.errorMessage) {
      setFetchError(res.errorMessage);
    }
    if (!res.permissionDenied && !res.errorMessage) {
      setLastSyncedAt(Date.now());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const nowMs = getServerNowMs();

  const globalStats = useMemo(() => {
    let totalCash = 0;
    let totalRevenue = 0;
    let totalPatients = 0;
    let totalRetakes = 0;
    let totalFilms = 0;
    let totalUpgradesOwned = 0;
    let active24h = 0;
    let drOwners = 0;
    let ctOwners = 0;
    let mriOwners = 0;
    let challengeCompleted = 0;
    let dailyClaims24h = 0;

    const upgradeCounts: Record<string, number> = {};
    const rankCounts: Record<string, number> = {};
    const examCounts: Record<string, number> = {};

    for (const u of users) {
      const s = u.save;
      const rev = s?.totalRevenue ?? 0;
      const rank = getClinicRank(rev);
      rankCounts[rank.id] = (rankCounts[rank.id] ?? 0) + 1;

      if (!s) continue;
      totalCash += s.cash || 0;
      totalRevenue += rev;
      totalPatients += s.patientsServed || 0;
      totalRetakes += s.retakesCount || 0;
      totalFilms += s.films || 0;

      const ups = Array.isArray(s.ownedUpgrades) ? s.ownedUpgrades : [];
      totalUpgradesOwned += ups.length;
      for (const upId of ups) {
        upgradeCounts[upId] = (upgradeCounts[upId] ?? 0) + 1;
      }
      if (ups.includes('digital_dr')) drOwners += 1;
      if (ups.includes('ct_scanner')) ctOwners += 1;
      if (ups.includes('mri_suite')) mriOwners += 1;

      if (s.updatedAt && nowMs - s.updatedAt <= DAY_MS) {
        active24h += 1;
      }
      if (s.challenge100?.status === 'COMPLETED') {
        challengeCompleted += 1;
      }
      if (
        s.dailyLastClaimTimestamp &&
        s.dailyLastClaimTimestamp > 0 &&
        nowMs - s.dailyLastClaimTimestamp < DAILY_COOLDOWN_MS
      ) {
        dailyClaims24h += 1;
      }

      if (Array.isArray(s.completedCases)) {
        for (const c of s.completedCases) {
          if (c.examTitleAr) {
            examCounts[c.examTitleAr] = (examCounts[c.examTitleAr] ?? 0) + 1;
          }
        }
      }
    }

    const totalAttempts = totalPatients + totalRetakes;
    const accuracyPct =
      totalAttempts > 0 ? Math.round((totalPatients / totalAttempts) * 100) : 100;

    return {
      totalUsers: users.length,
      active24h,
      totalCash,
      totalRevenue,
      totalPatients,
      totalRetakes,
      accuracyPct,
      totalFilms,
      totalUpgradesOwned,
      drOwners,
      ctOwners,
      mriOwners,
      challengeCompleted,
      dailyClaims24h,
      upgradeCounts,
      rankCounts,
      examCounts,
    };
  }, [users, nowMs]);

  const filteredAndSortedUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = users.filter((u) => {
      if (q) {
        const hay = `${u.name} ${u.email} ${u.uid}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      const s = u.save;
      const ups = Array.isArray(s?.ownedUpgrades) ? s!.ownedUpgrades : [];

      switch (userFilter) {
        case 'ACTIVE_24H':
          return Boolean(s?.updatedAt && nowMs - s.updatedAt <= DAY_MS);
        case 'MODALITIES':
          return (
            ups.includes('digital_dr') ||
            ups.includes('ct_scanner') ||
            ups.includes('mri_suite')
          );
        case 'CHALLENGE_100':
          return s?.challenge100?.status === 'COMPLETED';
        case 'DAILY_CLAIMED':
          return Boolean(
            s?.dailyLastClaimTimestamp &&
              s.dailyLastClaimTimestamp > 0 &&
              nowMs - s.dailyLastClaimTimestamp < DAILY_COOLDOWN_MS
          );
        default:
          return true;
      }
    });

    const dir = sortDir === 'DESC' ? -1 : 1;

    return [...filtered].sort((a, b) => {
      if (sortKey === 'name') {
        return a.name.localeCompare(b.name) * -dir;
      }

      const getVal = (rec: AdminClinicUserRecord): number => {
        const s = rec.save;
        switch (sortKey) {
          case 'cash':
            return s?.cash ?? 0;
          case 'totalRevenue':
            return s?.totalRevenue ?? 0;
          case 'patientsServed':
            return s?.patientsServed ?? 0;
          case 'upgradesCount':
            return Array.isArray(s?.ownedUpgrades) ? s!.ownedUpgrades.length : 0;
          case 'currentDay':
            return s?.currentDay ?? 1;
          case 'totalXrEarned':
            return s?.totalXrEarned ?? s?.xrPoints ?? 0;
          case 'retakesCount':
            return s?.retakesCount ?? 0;
          case 'updatedAt':
            return s?.updatedAt ?? rec.createdAt ?? 0;
          case 'createdAt':
            return rec.createdAt ?? 0;
          default:
            return 0;
        }
      };

      const diff = getVal(a) - getVal(b);
      if (diff !== 0) return diff * dir;
      return (b.save?.totalRevenue ?? 0) - (a.save?.totalRevenue ?? 0);
    });
  }, [users, searchQuery, userFilter, sortKey, sortDir, nowMs]);

  const filteredExams = useMemo(() => {
    const q = examSearch.trim().toLowerCase();
    return EXAMS.filter((ex) => {
      if (examModalityFilter !== 'ALL' && ex.modality !== examModalityFilter) {
        return false;
      }
      if (!q) return true;
      return `${ex.id} ${ex.titleAr} ${ex.titleEn} ${ex.regionLabelAr}`
        .toLowerCase()
        .includes(q);
    });
  }, [examSearch, examModalityFilter]);

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(ADMIN_RULE_SNIPPET);
      setRuleCopied(true);
      window.setTimeout(() => setRuleCopied(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleOpenUser = (u: AdminClinicUserRecord) => {
    setSelectedUser(u);
    setDetailTab('OVERVIEW');
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="h-[var(--stage-h,100vh)] w-full flex flex-col bg-[#080E18] text-slate-100 select-none overflow-hidden"
    >
      {/* Top Bar (3-zone contract) */}
      <header className="border-b border-slate-800 bg-[#0D1522] px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        {/* Zone 1: Brand & Breadcrumb */}
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="./pwa-192x192.png"
            alt="X-Ray Clinic Admin"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover border border-slate-700 shrink-0"
          />
          <div className="flex items-center gap-2 text-xs sm:text-sm whitespace-nowrap">
            <span className="font-display font-bold text-white">
              {isAr ? 'لوحة تحكم الإدارة' : 'Admin Console'}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              /
            </span>
            <span className="text-slate-400 font-medium">
              {section === 'USERS'
                ? isAr
                  ? 'المستخدمون والإحصائيات'
                  : 'Users & Statistics'
                : isAr
                  ? 'تفاصيل اللعبة'
                  : 'Game Details'}
            </span>
          </div>
        </div>

        {/* Zone 2: Section Switcher */}
        <nav className="flex items-center gap-1 p-1 rounded-lg bg-[#080E18] border border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setSection('USERS')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              section === 'USERS'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'المستخدمون' : 'Users'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('GAME')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              section === 'GAME'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'تفاصيل اللعبة' : 'Game Catalog'}</span>
          </button>
        </nav>

        {/* Zone 3: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 ${loading ? 'animate-spin' : ''}`}
            />
            <span>{isAr ? 'تحديث' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={onEnterGamePreview}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">
              {isAr ? 'معاينة اللعبة' : 'Preview Game'}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleLang}
            className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Languages className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'EN' : 'AR'}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-950/30 hover:bg-rose-900/50 text-rose-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'خروج' : 'Sign Out'}</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-60 shrink-0 border-e border-slate-800 bg-[#0B121E] p-4 flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="pb-3 border-b border-slate-800 space-y-1">
              <div className="text-xs font-bold text-white truncate">
                {adminName}
              </div>
              <div
                dir="ltr"
                className="text-[11px] font-mono text-slate-400 truncate text-start"
              >
                {adminEmail}
              </div>
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSection('USERS')}
                className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                  section === 'USERS'
                    ? 'bg-slate-800 text-white border border-slate-700'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/70'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Users className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'جميع المستخدمين' : 'All Users'}</span>
                </span>
                <span className="font-mono-num tabular-nums text-slate-300">
                  {globalStats.totalUsers}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSection('GAME')}
                className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                  section === 'GAME'
                    ? 'bg-slate-800 text-white border border-slate-700'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/70'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'تفاصيل اللعبة والمعدات' : 'Game & Catalog'}</span>
                </span>
                <span className="font-mono-num tabular-nums text-slate-300">
                  {EXAMS.length}
                </span>
              </button>
            </div>

            {/* Quick Distribution Summary */}
            <div className="pt-3 border-t border-slate-800 space-y-2 text-xs">
              <div className="font-semibold text-slate-300">
                {isAr ? 'توزيع الأجهزة الرئيسية' : 'Key Equipment Adoption'}
              </div>
              <div className="space-y-1.5 text-slate-400">
                <div className="flex items-center justify-between">
                  <span>{isAr ? 'جهاز DR الرقمي' : 'Digital DR'}</span>
                  <span className="font-mono-num tabular-nums text-slate-200">
                    {globalStats.drOwners}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>{isAr ? 'جهاز المفراس CT' : 'CT Scanner'}</span>
                  <span className="font-mono-num tabular-nums text-slate-200">
                    {globalStats.ctOwners}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>{isAr ? 'جهاز الرنين MRI' : 'MRI Suite'}</span>
                  <span className="font-mono-num tabular-nums text-slate-200">
                    {globalStats.mriOwners}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>{isAr ? 'مكافآت اليوم ($100)' : 'Daily $100 Claims'}</span>
                  <span className="font-mono-num tabular-nums text-emerald-400">
                    {globalStats.dailyClaims24h}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
            <div>{isAr ? 'آخر تحديث للبيانات:' : 'Last synced:'}</div>
            <div className="font-mono-num tabular-nums text-slate-300">
              {lastSyncedAt
                ? formatDateTime(lastSyncedAt, isAr)
                : isAr
                  ? 'جاري التحميل...'
                  : 'Syncing...'}
            </div>
          </div>
        </aside>

        {/* Scrollable Workspace */}
        <main
          ref={mainScrollRef}
          {...mainScrollHandlers}
          className="stage-scroll-area flex-1 overflow-y-auto p-3 sm:p-6 space-y-5"
        >
          {/* Permission Denied Guidance (Only visible to Admin if RTDB rules not yet updated in Firebase Console) */}
          {permissionDenied && (
            <div className="rounded-xl border border-amber-500/50 bg-amber-950/25 p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-amber-200">
                <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs leading-relaxed">
                  <div className="font-bold text-sm text-amber-100">
                    {isAr
                      ? 'يتطلب قراءة قائمة جميع المستخدمين تحديث قواعد Firebase Realtime Database'
                      : 'Firebase Realtime Database rules need to be published for full user list access'}
                  </div>
                  <p className="text-amber-200/90">
                    {isAr
                      ? 'تم تحديث ملف database.rules.json في المشروع. انسخ القاعدة التالية وضعها في Firebase Console → Realtime Database → Rules ثم اضغط Publish:'
                      : 'The project database.rules.json has been updated. Copy and publish the updated rules in Firebase Console → Realtime Database → Rules:'}
                  </p>
                </div>
              </div>
              <pre
                dir="ltr"
                className="p-3 rounded-lg bg-[#070B12] border border-slate-800 text-[11px] font-mono text-cyan-200 overflow-x-auto select-all"
              >
                {ADMIN_RULE_SNIPPET}
              </pre>
              <button
                type="button"
                onClick={() => void handleCopyRules()}
                className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {ruleCopied ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تم نسخ القاعدة' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    <span>{isAr ? 'نسخ قاعدة القراءة للإدارة' : 'Copy Admin Rule'}</span>
                  </>
                )}
              </button>
            </div>
          )}

          {fetchError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/25 p-3.5 text-xs text-rose-200">
              {fetchError}
            </div>
          )}

          {section === 'USERS' ? (
            <>
              {/* 4-Column Global KPI Strip */}
              <section className="grid grid-cols-2 lg:grid-cols-4 border border-slate-800 rounded-xl bg-[#0D1522] divide-y lg:divide-y-0 lg:divide-x rtl:lg:divide-x-reverse divide-slate-800 overflow-hidden">
                <div className="p-3.5 sm:p-4 space-y-1">
                  <div className="text-xs text-slate-400">
                    {isAr ? 'إجمالي المستخدمين' : 'Total Users'}
                  </div>
                  <div className="text-xl sm:text-2xl font-mono-num tabular-nums font-bold text-white">
                    {globalStats.totalUsers.toLocaleString('en-US')}
                  </div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <span>{isAr ? 'نشط خلال 24س:' : 'Active 24h:'}</span>
                    <span className="font-mono-num tabular-nums text-emerald-400 font-semibold">
                      {globalStats.active24h}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 sm:p-4 space-y-1">
                  <div className="text-xs text-slate-400">
                    {isAr ? 'إجمالي أرصدة اللاعبين' : 'Total Player Cash'}
                  </div>
                  <div className="text-xl sm:text-2xl font-mono-num tabular-nums font-bold text-emerald-400">
                    ${globalStats.totalCash.toLocaleString('en-US')}
                  </div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <span>{isAr ? 'الإيرادات التراكمية:' : 'Total Revenue:'}</span>
                    <span className="font-mono-num tabular-nums text-slate-200 font-semibold">
                      ${globalStats.totalRevenue.toLocaleString('en-US')}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 sm:p-4 space-y-1">
                  <div className="text-xs text-slate-400">
                    {isAr ? 'إجمالي الفحوصات المنجزة' : 'Total Exams Completed'}
                  </div>
                  <div className="text-xl sm:text-2xl font-mono-num tabular-nums font-bold text-cyan-300">
                    {globalStats.totalPatients.toLocaleString('en-US')}
                  </div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <span>
                      {isAr
                        ? `الإعادات: ${globalStats.totalRetakes.toLocaleString('en-US')}`
                        : `Retakes: ${globalStats.totalRetakes.toLocaleString('en-US')}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num tabular-nums text-slate-200">
                      {globalStats.accuracyPct}%
                    </span>
                  </div>
                </div>

                <div className="p-3.5 sm:p-4 space-y-1">
                  <div className="text-xs text-slate-400">
                    {isAr ? 'التجهيزات والتحديات' : 'Upgrades & Challenges'}
                  </div>
                  <div className="text-xl sm:text-2xl font-mono-num tabular-nums font-bold text-amber-300">
                    {globalStats.totalUpgradesOwned.toLocaleString('en-US')}
                  </div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <span>
                      {isAr
                        ? `تحدي 100: ${globalStats.challengeCompleted}`
                        : `Ch.100: ${globalStats.challengeCompleted}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {isAr
                        ? `مكافأة اليوم: ${globalStats.dailyClaims24h}`
                        : `Daily: ${globalStats.dailyClaims24h}`}
                    </span>
                  </div>
                </div>
              </section>

              {/* Search, Filter & Sort Toolbar */}
              <section
                data-no-stage-scroll
                className="rounded-xl border border-slate-800 bg-[#0D1522] p-3 sm:p-4 space-y-3"
              >
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search
                      className={`w-4 h-4 text-slate-500 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                        isAr ? 'right-3' : 'left-3'
                      }`}
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        isAr
                          ? 'ابحث بالاسم أو البريد الإلكتروني أو معرف الحساب (UID)...'
                          : 'Search by name, email, or UID...'
                      }
                      className={`w-full rounded-lg border border-slate-700 bg-[#080E18] py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 ${
                        isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'
                      }`}
                    />
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <label
                      htmlFor="admin-sort-select"
                      className="text-xs text-slate-400 whitespace-nowrap"
                    >
                      {isAr ? 'فرز حسب:' : 'Sort by:'}
                    </label>
                    <select
                      id="admin-sort-select"
                      value={sortKey}
                      onChange={(e) =>
                        setSortKey(e.target.value as UserSortKey)
                      }
                      className="rounded-lg border border-slate-700 bg-[#080E18] px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-400 cursor-pointer"
                    >
                      <option value="totalRevenue">
                        {isAr ? 'إجمالي الإيرادات ($)' : 'Total Revenue ($)'}
                      </option>
                      <option value="cash">
                        {isAr ? 'الرصيد الحالي ($)' : 'Current Cash ($)'}
                      </option>
                      <option value="patientsServed">
                        {isAr ? 'عدد الفحوصات المنجزة' : 'Exams Completed'}
                      </option>
                      <option value="upgradesCount">
                        {isAr ? 'عدد الأجهزة والتطويرات' : 'Upgrades Owned'}
                      </option>
                      <option value="currentDay">
                        {isAr ? 'اليوم الحالي في العيادة' : 'Clinic Day'}
                      </option>
                      <option value="totalXrEarned">
                        {isAr ? 'نقاط XR' : 'XR Points'}
                      </option>
                      <option value="retakesCount">
                        {isAr ? 'عدد الإعادات' : 'Retakes Count'}
                      </option>
                      <option value="updatedAt">
                        {isAr ? 'آخر نشاط' : 'Last Active'}
                      </option>
                      <option value="createdAt">
                        {isAr ? 'تاريخ التسجيل' : 'Joined Date'}
                      </option>
                      <option value="name">
                        {isAr ? 'الاسم أبجدياً' : 'Name (A-Z)'}
                      </option>
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        setSortDir((d) => (d === 'DESC' ? 'ASC' : 'DESC'))
                      }
                      className="px-3 py-2 rounded-lg border border-slate-700 bg-[#080E18] hover:bg-slate-800 text-xs font-semibold text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <ArrowDownUp className="w-3.5 h-3.5 shrink-0 text-cyan-400" />
                      <span>
                        {sortDir === 'DESC'
                          ? isAr
                            ? 'الأعلى أولاً'
                            : 'Highest First'
                          : isAr
                            ? 'الأقل أولاً'
                            : 'Lowest First'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Segmented Filter Tabs */}
                <div className="flex items-center justify-between flex-wrap gap-2 pt-1 border-t border-slate-800/80">
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-[#080E18] border border-slate-800 flex-wrap">
                    {(
                      [
                        {id: 'ALL', ar: 'الكل', en: 'All'},
                        {id: 'ACTIVE_24H', ar: 'نشط 24س', en: 'Active 24h'},
                        {
                          id: 'MODALITIES',
                          ar: 'ملاك DR / CT / MRI',
                          en: 'DR / CT / MRI Owners',
                        },
                        {
                          id: 'CHALLENGE_100',
                          ar: 'أكملوا تحدي 100',
                          en: 'Challenge 100 Done',
                        },
                        {
                          id: 'DAILY_CLAIMED',
                          ar: 'استلموا مكافأة اليوم',
                          en: 'Claimed Daily $100',
                        },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setUserFilter(tab.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                          userFilter === tab.id
                            ? 'bg-slate-800 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {isAr ? tab.ar : tab.en}
                      </button>
                    ))}
                  </div>

                  <div className="text-xs text-slate-400 font-mono-num tabular-nums">
                    {isAr
                      ? `عرض ${filteredAndSortedUsers.length} من ${users.length} مستخدم`
                      : `Showing ${filteredAndSortedUsers.length} of ${users.length} users`}
                  </div>
                </div>
              </section>

              {/* High-Density Users Table */}
              <section className="rounded-xl border border-slate-800 bg-[#0D1522] overflow-hidden">
                {loading && users.length === 0 ? (
                  <div className="p-6 space-y-2.5">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div
                        key={i}
                        className="h-10 rounded-lg bg-slate-800/50 animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredAndSortedUsers.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <div className="text-sm font-bold text-slate-200">
                      {isAr
                        ? 'لا توجد حسابات مطابقة للبحث أو الفلتر الحالي'
                        : 'No matching user accounts found'}
                    </div>
                    <p className="text-xs text-slate-400">
                      {isAr
                        ? 'جرّب تغيير كلمة البحث أو إعادة ضبط الفلتر لعرض جميع المستخدمين.'
                        : 'Try clearing the search query or switching to All users.'}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-start border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 bg-[#09101B] text-slate-400 font-semibold">
                          <th className="py-2.5 px-3 text-start">#</th>
                          <th className="py-2.5 px-3 text-start">
                            {isAr ? 'المستخدم' : 'User'}
                          </th>
                          <th className="py-2.5 px-3 text-start">
                            {isAr ? 'الرتبة' : 'Rank'}
                          </th>
                          <th className="py-2.5 px-3 text-end">
                            {isAr ? 'الرصيد' : 'Cash'}
                          </th>
                          <th className="py-2.5 px-3 text-end">
                            {isAr ? 'الإيرادات' : 'Revenue'}
                          </th>
                          <th className="py-2.5 px-3 text-end">
                            {isAr ? 'الفحوصات' : 'Exams'}
                          </th>
                          <th className="py-2.5 px-3 text-end">
                            {isAr ? 'الإعادات' : 'Retakes'}
                          </th>
                          <th className="py-2.5 px-3 text-end">
                            {isAr ? 'اليوم' : 'Day'}
                          </th>
                          <th className="py-2.5 px-3 text-end">
                            {isAr ? 'التطويرات' : 'Upgrades'}
                          </th>
                          <th className="py-2.5 px-3 text-start">
                            {isAr ? 'تحدي 100' : 'Ch. 100'}
                          </th>
                          <th className="py-2.5 px-3 text-start">
                            {isAr ? 'المكافأة اليومية' : 'Daily $100'}
                          </th>
                          <th className="py-2.5 px-3 text-start">
                            {isAr ? 'آخر نشاط' : 'Last Active'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {filteredAndSortedUsers.map((u, idx) => {
                          const s = u.save;
                          const cash = s?.cash ?? 0;
                          const rev = s?.totalRevenue ?? 0;
                          const exams = s?.patientsServed ?? 0;
                          const retakes = s?.retakesCount ?? 0;
                          const day = s?.currentDay ?? 1;
                          const upCount = Array.isArray(s?.ownedUpgrades)
                            ? s!.ownedUpgrades.length
                            : 0;
                          const rank = getClinicRank(rev);
                          const chStatus = s?.challenge100?.status ?? 'AVAILABLE';
                          const chDone = s?.challenge100?.patientsCompleted ?? 0;

                          const lastClaim = s?.dailyLastClaimTimestamp ?? 0;
                          const dailyCooldown =
                            lastClaim > 0 && nowMs - lastClaim < DAILY_COOLDOWN_MS;
                          const dailyRem = dailyCooldown
                            ? DAILY_COOLDOWN_MS - (nowMs - lastClaim)
                            : 0;

                          return (
                            <tr
                              key={u.uid}
                              onClick={() => handleOpenUser(u)}
                              className="hover:bg-slate-800/45 cursor-pointer transition-colors"
                            >
                              <td className="py-2.5 px-3 font-mono-num tabular-nums text-slate-400">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-3 min-w-[180px]">
                                <div className="font-semibold text-white truncate max-w-[220px]">
                                  {u.name}
                                </div>
                                <div
                                  dir="ltr"
                                  className="text-[11px] font-mono text-slate-400 truncate max-w-[220px] text-start"
                                >
                                  {u.email || u.uid}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                                {rank.titleAr}
                              </td>
                              <td className="py-2.5 px-3 text-end font-mono-num tabular-nums font-bold text-emerald-400 whitespace-nowrap">
                                ${cash.toLocaleString('en-US')}
                              </td>
                              <td className="py-2.5 px-3 text-end font-mono-num tabular-nums font-semibold text-slate-100 whitespace-nowrap">
                                ${rev.toLocaleString('en-US')}
                              </td>
                              <td className="py-2.5 px-3 text-end font-mono-num tabular-nums font-bold text-cyan-300 whitespace-nowrap">
                                {exams.toLocaleString('en-US')}
                              </td>
                              <td className="py-2.5 px-3 text-end font-mono-num tabular-nums text-slate-300 whitespace-nowrap">
                                {retakes.toLocaleString('en-US')}
                              </td>
                              <td className="py-2.5 px-3 text-end font-mono-num tabular-nums text-slate-200 whitespace-nowrap">
                                {day}
                              </td>
                              <td className="py-2.5 px-3 text-end font-mono-num tabular-nums text-slate-200 whitespace-nowrap">
                                {upCount}/{UPGRADES.length}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                {chStatus === 'COMPLETED' ? (
                                  <span className="text-emerald-400 font-semibold">
                                    {isAr ? 'مكتمل' : 'Done'}
                                  </span>
                                ) : chStatus === 'ACTIVE' ? (
                                  <span className="text-amber-300 font-mono-num tabular-nums">
                                    {chDone}/100
                                  </span>
                                ) : chStatus === 'EXPIRED' ? (
                                  <span className="text-rose-400">
                                    {isAr ? 'منتهي' : 'Expired'}
                                  </span>
                                ) : (
                                  <span className="text-slate-500">
                                    {isAr ? 'لم يبدأ' : 'Ready'}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                {dailyCooldown ? (
                                  <span
                                    dir="ltr"
                                    className="font-mono-num tabular-nums text-amber-300"
                                  >
                                    {formatCountdownHMS(dailyRem)}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">
                                    {isAr ? 'جاهزة' : 'Available'}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap font-mono-num tabular-nums text-[11px]">
                                {formatDateTime(
                                  s?.updatedAt || u.createdAt,
                                  isAr
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : (
            /* GAME CATALOG & GLOBAL ANALYTICS SECTION */
            <div className="space-y-5">
              {/* Clinic Ranks Distribution */}
              <section className="rounded-xl border border-slate-800 bg-[#0D1522] p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <h2 className="text-sm font-bold text-white">
                    {isAr
                      ? 'توزيع الرتب الطبية للاعبين'
                      : 'Clinic Ranks & Player Distribution'}
                  </h2>
                  <span className="text-xs text-slate-400 font-mono-num tabular-nums">
                    {CLINIC_RANKS.length} {isAr ? 'رتب' : 'ranks'}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 px-3 text-start">
                          {isAr ? 'الرتبة' : 'Rank'}
                        </th>
                        <th className="py-2 px-3 text-start">
                          {isAr ? 'الوصف' : 'Description'}
                        </th>
                        <th className="py-2 px-3 text-end">
                          {isAr ? 'الإيراد المطلوب' : 'Min Revenue'}
                        </th>
                        <th className="py-2 px-3 text-end">
                          {isAr ? 'عدد اللاعبين' : 'Players'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {CLINIC_RANKS.map((rank) => {
                        const count = globalStats.rankCounts[rank.id] ?? 0;
                        return (
                          <tr key={rank.id}>
                            <td className="py-2 px-3 font-semibold text-white whitespace-nowrap">
                              {rank.titleAr}
                            </td>
                            <td className="py-2 px-3 text-slate-400">
                              {rank.subtitleAr}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums text-emerald-400">
                              ${rank.minRevenue.toLocaleString('en-US')}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums font-bold text-slate-100">
                              {count}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Upgrades & Equipment Adoption */}
              <section className="rounded-xl border border-slate-800 bg-[#0D1522] p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <h2 className="text-sm font-bold text-white">
                    {isAr
                      ? 'جميع الأجهزة والتطويرات في اللعبة ونسبة امتلاكها'
                      : 'All Game Upgrades & Ownership Stats'}
                  </h2>
                  <span className="text-xs text-slate-400 font-mono-num tabular-nums">
                    {UPGRADES.length} {isAr ? 'جهاز وتطوير' : 'upgrades'}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 px-3 text-start">
                          {isAr ? 'التطوير / الجهاز' : 'Upgrade'}
                        </th>
                        <th className="py-2 px-3 text-start">
                          {isAr ? 'الفئة' : 'Category'}
                        </th>
                        <th className="py-2 px-3 text-end">
                          {isAr ? 'السعر' : 'Cost'}
                        </th>
                        <th className="py-2 px-3 text-end">
                          {isAr ? 'المكافأة' : 'Install Bonus'}
                        </th>
                        <th className="py-2 px-3 text-end">
                          {isAr ? 'المالكون' : 'Owners'}
                        </th>
                        <th className="py-2 px-3 text-end">
                          {isAr ? 'النسبة' : 'Share'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {UPGRADES.map((up) => {
                        const owners = globalStats.upgradeCounts[up.id] ?? 0;
                        const pct =
                          users.length > 0
                            ? Math.round((owners / users.length) * 100)
                            : 0;
                        return (
                          <tr key={up.id}>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-white">
                                {up.titleAr}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {up.subtitleAr}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-slate-300 whitespace-nowrap">
                              {up.category}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums text-emerald-400 whitespace-nowrap">
                              ${up.cost.toLocaleString('en-US')}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums text-cyan-300 whitespace-nowrap">
                              {up.installReward
                                ? `+$${up.installReward.toLocaleString('en-US')}`
                                : '—'}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums font-bold text-white whitespace-nowrap">
                              {owners}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums text-slate-300 whitespace-nowrap">
                              {pct}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Complete Exam Protocols Catalog */}
              <section
                data-no-stage-scroll
                className="rounded-xl border border-slate-800 bg-[#0D1522] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      {isAr
                        ? 'دليل الفحوصات والبروتوكولات الإشعاعية الكامل'
                        : 'Complete Radiology Exam Protocols'}
                    </h2>
                    <div className="text-[11px] text-slate-400 font-mono-num tabular-nums">
                      {filteredExams.length} / {EXAMS.length}{' '}
                      {isAr ? 'فحص' : 'exams'}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={examSearch}
                      onChange={(e) => setExamSearch(e.target.value)}
                      placeholder={
                        isAr ? 'بحث في الفحوصات...' : 'Filter exams...'
                      }
                      className="rounded-lg border border-slate-700 bg-[#080E18] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-[#080E18] border border-slate-800">
                      {(
                        ['ALL', 'XRAY', 'CT', 'MRI', 'ULTRASOUND'] as const
                      ).map((mod) => (
                        <button
                          key={mod}
                          type="button"
                          onClick={() => setExamModalityFilter(mod)}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                            examModalityFilter === mod
                              ? 'bg-slate-800 text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {mod}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 px-3 text-start">
                          {isAr ? 'الفحص' : 'Exam'}
                        </th>
                        <th className="py-2 px-3 text-start">
                          {isAr ? 'الجهاز' : 'Modality'}
                        </th>
                        <th className="py-2 px-3 text-start">
                          {isAr ? 'المنطقة / الوضعية' : 'Region / Projection'}
                        </th>
                        <th className="py-2 px-3 text-start">
                          {isAr ? 'العوامل' : 'Parameters'}
                        </th>
                        <th className="py-2 px-3 text-end">
                          {isAr ? 'الأجر الأساسي' : 'Base Fee'}
                        </th>
                        <th className="py-2 px-3 text-end">
                          {isAr ? 'مرات التنفيذ (المسجلة)' : 'Logged Runs'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {filteredExams.map((ex) => {
                        const loggedRuns =
                          globalStats.examCounts[ex.titleAr] ?? 0;
                        return (
                          <tr key={ex.id}>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-white">
                                {isAr ? ex.titleAr : ex.titleEn}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500">
                                {ex.id}
                              </div>
                            </td>
                            <td className="py-2 px-3 font-mono text-cyan-300 whitespace-nowrap">
                              {ex.modality}
                            </td>
                            <td className="py-2 px-3 text-slate-300 whitespace-nowrap">
                              {ex.regionLabelAr} · {ex.projectionLabelAr}
                            </td>
                            <td
                              dir="ltr"
                              className="py-2 px-3 font-mono-num tabular-nums text-slate-300 whitespace-nowrap text-start"
                            >
                              {ex.modality === 'ULTRASOUND' &&
                              ex.frequencyRangeMhz &&
                              ex.depthRangeCm
                                ? `${ex.frequencyRangeMhz[0]}-${ex.frequencyRangeMhz[1]} MHz · ${ex.depthRangeCm[0]}-${ex.depthRangeCm[1]} cm`
                                : `${ex.kvpRange[0]}-${ex.kvpRange[1]} kVp · ${ex.masRange[0]}-${ex.masRange[1]} mAs`}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums text-emerald-400 whitespace-nowrap">
                              ${ex.baseFee}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums text-slate-200 whitespace-nowrap">
                              {loggedRuns}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Selected User Full Detail Inspector Modal */}
      {selectedUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[180] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
        >
          <div className="w-full max-w-4xl max-h-[calc(var(--stage-h,100vh)-1.5rem)] flex flex-col rounded-2xl border border-slate-700 bg-[#0D1522] text-slate-100 shadow-2xl overflow-hidden">
            {/* Inspector Header */}
            <div className="px-4 sm:px-6 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-bold text-white truncate">
                  {selectedUser.name}
                </h3>
                <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2 font-mono">
                  <span dir="ltr">{selectedUser.email}</span>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr" className="text-slate-500">
                    UID: {selectedUser.uid}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="w-8 h-8 rounded-lg border border-slate-700 bg-slate-900 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                aria-label={isAr ? 'إغلاق' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Inspector Tabs */}
            <div className="px-4 sm:px-6 py-2.5 border-b border-slate-800 bg-[#09101B] flex items-center gap-1.5 overflow-x-auto shrink-0">
              {(
                [
                  {
                    id: 'OVERVIEW',
                    ar: 'الإحصائيات والأرصدة',
                    en: 'Overview & Stats',
                  },
                  {
                    id: 'UPGRADES',
                    ar: `الأجهزة والتطويرات (${selectedUser.save?.ownedUpgrades?.length ?? 0}/${UPGRADES.length})`,
                    en: `Upgrades (${selectedUser.save?.ownedUpgrades?.length ?? 0}/${UPGRADES.length})`,
                  },
                  {
                    id: 'CASES',
                    ar: `سجل الفحوصات (${selectedUser.save?.completedCases?.length ?? 0})`,
                    en: `Completed Cases (${selectedUser.save?.completedCases?.length ?? 0})`,
                  },
                  {
                    id: 'DAYS',
                    ar: `سجل الأيام (${selectedUser.save?.dayHistory?.length ?? 0})`,
                    en: `Day History (${selectedUser.save?.dayHistory?.length ?? 0})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDetailTab(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    detailTab === tab.id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isAr ? tab.ar : tab.en}
                </button>
              ))}
            </div>

            {/* Inspector Body */}
            <div
              ref={detailScrollRef}
              {...detailScrollHandlers}
              className="stage-scroll-area flex-1 overflow-y-auto p-4 sm:p-6 space-y-5"
            >
              {detailTab === 'OVERVIEW' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-800 rounded-xl bg-[#09101B] divide-y sm:divide-y-0 sm:divide-x rtl:sm:divide-x-reverse divide-slate-800 overflow-hidden">
                    <div className="p-3 space-y-0.5">
                      <div className="text-[11px] text-slate-400">
                        {isAr ? 'الرصيد الحالي' : 'Current Cash'}
                      </div>
                      <div className="text-lg font-mono-num tabular-nums font-bold text-emerald-400">
                        ${(selectedUser.save?.cash ?? 0).toLocaleString('en-US')}
                      </div>
                    </div>
                    <div className="p-3 space-y-0.5">
                      <div className="text-[11px] text-slate-400">
                        {isAr ? 'إجمالي الإيرادات' : 'Total Revenue'}
                      </div>
                      <div className="text-lg font-mono-num tabular-nums font-bold text-white">
                        $
                        {(selectedUser.save?.totalRevenue ?? 0).toLocaleString(
                          'en-US'
                        )}
                      </div>
                    </div>
                    <div className="p-3 space-y-0.5">
                      <div className="text-[11px] text-slate-400">
                        {isAr ? 'الفحوصات المنجزة' : 'Patients Served'}
                      </div>
                      <div className="text-lg font-mono-num tabular-nums font-bold text-cyan-300">
                        {(selectedUser.save?.patientsServed ?? 0).toLocaleString(
                          'en-US'
                        )}
                      </div>
                    </div>
                    <div className="p-3 space-y-0.5">
                      <div className="text-[11px] text-slate-400">
                        {isAr ? 'الإعادات' : 'Retakes'}
                      </div>
                      <div className="text-lg font-mono-num tabular-nums font-bold text-amber-300">
                        {(selectedUser.save?.retakesCount ?? 0).toLocaleString(
                          'en-US'
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="rounded-xl border border-slate-800 bg-[#09101B] p-4 space-y-2.5">
                      <div className="font-bold text-slate-200 border-b border-slate-800 pb-2">
                        {isAr ? 'المخزون وتقدم اليوم' : 'Inventory & Daily Progress'}
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          {isAr ? 'الرتبة الحالية' : 'Clinic Rank'}
                        </span>
                        <span className="font-semibold text-white">
                          {
                            getClinicRank(selectedUser.save?.totalRevenue ?? 0)
                              .titleAr
                          }
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          {isAr ? 'اليوم الحالي' : 'Current Day'}
                        </span>
                        <span className="font-mono-num tabular-nums text-slate-200">
                          {selectedUser.save?.currentDay ?? 1}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          {isAr ? 'تقدم مرضى اليوم' : 'Today Patients'}
                        </span>
                        <span className="font-mono-num tabular-nums text-slate-200">
                          {selectedUser.save?.dailyPatientsHandled ?? 0} /{' '}
                          {selectedUser.save?.dailyTargetPatients ?? 12}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          {isAr ? 'الأفلام المتبقية' : 'Films Remaining'}
                        </span>
                        <span className="font-mono-num tabular-nums text-slate-200">
                          {selectedUser.save?.films ?? 0}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          {isAr ? 'الكراتين المشتراة / الديون' : 'Cartons / Debt'}
                        </span>
                        <span className="font-mono-num tabular-nums text-slate-200">
                          {selectedUser.save?.cartonsBought ?? 0} · $
                          {selectedUser.save?.filmDebt ?? 0}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          {isAr ? 'مخزون جل السونار' : 'Ultrasound Gel Uses'}
                        </span>
                        <span className="font-mono-num tabular-nums text-slate-200">
                          {selectedUser.save?.gelUses ?? 10}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          {isAr ? 'نقاط XR' : 'XR Points'}
                        </span>
                        <span className="font-mono-num tabular-nums text-slate-200">
                          {selectedUser.save?.xrPoints ?? 0} (
                          {isAr ? 'إجمالي' : 'total'}:{' '}
                          {selectedUser.save?.totalXrEarned ?? 0})
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-[#09101B] p-4 space-y-2.5">
                      <div className="font-bold text-slate-200 border-b border-slate-800 pb-2">
                        {isAr ? 'التحديات والمكافآت والتواريخ' : 'Challenges, Rewards & Dates'}
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          {isAr ? 'تحدي 100 مريض' : '100-Patient Challenge'}
                        </span>
                        <span className="font-mono-num tabular-nums text-slate-200">
                          {selectedUser.save?.challenge100?.status ??
                            'AVAILABLE'}{' '}
                          ({selectedUser.save?.challenge100?.patientsCompleted ?? 0}
                          /100)
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          {isAr ? 'آخر مكافأة يومية ($100)' : 'Last $100 Daily Claim'}
                        </span>
                        <span className="font-mono-num tabular-nums text-slate-200">
                          {selectedUser.save?.dailyLastClaimTimestamp
                            ? formatDateTime(
                                selectedUser.save.dailyLastClaimTimestamp,
                                isAr
                              )
                            : isAr
                              ? 'لم تُستلم بعد'
                              : 'Never claimed'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          {isAr ? 'دخل اليوم' : 'Daily Earned'}
                        </span>
                        <span className="font-mono-num tabular-nums text-emerald-400">
                          $
                          {(selectedUser.save?.dailyEarned ?? 0).toLocaleString(
                            'en-US'
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          {isAr ? 'مشتريات / مصاريف اليوم' : 'Daily Spent / Expenses'}
                        </span>
                        <span className="font-mono-num tabular-nums text-slate-200">
                          ${selectedUser.save?.dailySpentPurchases ?? 0} · $
                          {selectedUser.save?.dailySpentExpenses ?? 0}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          {isAr ? 'تاريخ التسجيل' : 'Registered At'}
                        </span>
                        <span className="font-mono-num tabular-nums text-slate-200">
                          {formatDateTime(selectedUser.createdAt, isAr)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          {isAr ? 'آخر مزامنة' : 'Last Synced'}
                        </span>
                        <span className="font-mono-num tabular-nums text-slate-200">
                          {formatDateTime(selectedUser.save?.updatedAt, isAr)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {detailTab === 'UPGRADES' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {UPGRADES.map((up) => {
                    const owned = Boolean(
                      selectedUser.save?.ownedUpgrades?.includes(up.id)
                    );
                    return (
                      <div
                        key={up.id}
                        className={`rounded-lg border p-3 flex items-center justify-between gap-2 ${
                          owned
                            ? 'border-emerald-500/40 bg-emerald-950/15'
                            : 'border-slate-800 bg-[#09101B] opacity-70'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">
                            {up.titleAr}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-num tabular-nums">
                            ${up.cost.toLocaleString('en-US')}
                          </div>
                        </div>
                        <span
                          className={`font-semibold whitespace-nowrap ${
                            owned ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        >
                          {owned
                            ? isAr
                              ? 'مملوك'
                              : 'Owned'
                            : isAr
                              ? 'غير مملوك'
                              : 'Locked'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {detailTab === 'CASES' && (
                <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#09101B]">
                  {!selectedUser.save?.completedCases?.length ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      {isAr
                        ? 'لا توجد فحوصات مسجلة لهذا المستخدم بعد.'
                        : 'No completed cases recorded for this user yet.'}
                    </div>
                  ) : (
                    <table className="w-full text-start border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2 px-3 text-start">
                            {isAr ? 'المريض' : 'Patient'}
                          </th>
                          <th className="py-2 px-3 text-start">
                            {isAr ? 'الفحص' : 'Exam'}
                          </th>
                          <th className="py-2 px-3 text-start">
                            {isAr ? 'الجهاز' : 'Modality'}
                          </th>
                          <th className="py-2 px-3 text-start">kVp / mAs</th>
                          <th className="py-2 px-3 text-end">
                            {isAr ? 'العائد' : 'Earned'}
                          </th>
                          <th className="py-2 px-3 text-start">
                            {isAr ? 'التاريخ' : 'Date'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {selectedUser.save.completedCases.map((c) => (
                          <tr key={c.id}>
                            <td className="py-2 px-3 font-medium text-white whitespace-nowrap">
                              {c.patientNameAr}
                            </td>
                            <td className="py-2 px-3 text-slate-300">
                              {c.examTitleAr}
                            </td>
                            <td className="py-2 px-3 font-mono text-cyan-300 whitespace-nowrap">
                              {c.modality}
                            </td>
                            <td
                              dir="ltr"
                              className="py-2 px-3 font-mono-num tabular-nums text-slate-400 whitespace-nowrap text-start"
                            >
                              {c.kvpUsed} / {c.masUsed}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums text-emerald-400 whitespace-nowrap">
                              +${c.earned}
                            </td>
                            <td className="py-2 px-3 text-slate-400 font-mono-num tabular-nums whitespace-nowrap text-[11px]">
                              {formatDateTime(c.timestamp, isAr)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {detailTab === 'DAYS' && (
                <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#09101B]">
                  {!selectedUser.save?.dayHistory?.length ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      {isAr
                        ? 'لم يُكمل هذا المستخدم أي يوم عمل مسجل بعد.'
                        : 'No completed shift history recorded yet.'}
                    </div>
                  ) : (
                    <table className="w-full text-start border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2 px-3 text-start">
                            {isAr ? 'اليوم' : 'Day'}
                          </th>
                          <th className="py-2 px-3 text-end">
                            {isAr ? 'المرضى' : 'Patients'}
                          </th>
                          <th className="py-2 px-3 text-end">
                            {isAr ? 'الإيرادات' : 'Earned'}
                          </th>
                          <th className="py-2 px-3 text-end">
                            {isAr ? 'المشتريات' : 'Purchases'}
                          </th>
                          <th className="py-2 px-3 text-end">
                            {isAr ? 'المصاريف' : 'Expenses'}
                          </th>
                          <th className="py-2 px-3 text-end">
                            {isAr ? 'صافي الربح' : 'Net Profit'}
                          </th>
                          <th className="py-2 px-3 text-end">
                            {isAr ? 'الإعادات / الأفلام' : 'Retakes / Films'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {selectedUser.save.dayHistory.map((d) => (
                          <tr key={`${d.dayNumber}-${d.endedAt}`}>
                            <td className="py-2 px-3 font-mono-num tabular-nums font-bold text-white">
                              #{d.dayNumber}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums text-slate-200">
                              {d.patientsCompleted}/{d.patientsTarget}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums text-emerald-400">
                              ${d.earned.toLocaleString('en-US')}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums text-slate-300">
                              ${d.spentPurchases.toLocaleString('en-US')}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums text-slate-300">
                              ${d.spentExpenses.toLocaleString('en-US')}
                            </td>
                            <td
                              className={`py-2 px-3 text-end font-mono-num tabular-nums font-bold ${
                                d.netProfit >= 0
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                              }`}
                            >
                              ${d.netProfit.toLocaleString('en-US')}
                            </td>
                            <td className="py-2 px-3 text-end font-mono-num tabular-nums text-slate-300">
                              {d.retakes} / {d.filmsUsed}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
