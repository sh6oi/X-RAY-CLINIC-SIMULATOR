import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {
  ArrowLeftRight,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronUp,
  Coins,
  Copy,
  Crosshair,
  DoorClosed,
  DoorOpen,
  Droplets,
  Film,
  Gamepad2,
  Hand,
  Languages,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  Monitor,
  Package,
  Plus,
  RotateCcw,
  ScanLine,
  Shield,
  Sliders,
  Sun,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import type {
  BodyRegion,
  BodySide,
  CassetteState,
  Challenge100State,
  ClinicSaveState,
  CompletedCase,
  DaySummaryRecord,
  GraphicsQuality,
  JoystickConfig,
  Modality,
  PatientCase,
  PatientPosture,
  PlayerSkinConfig,
  ProjectionType,
  RemotePlayerPresence,
  ScanEvaluation,
  ScreenMode,
  SharedRoomSessionState,
  TechLocation,
  TechProfile,
  UltrasoundBodyPos,
  UltrasoundHandTool,
  UltrasoundProbeType,
  UltrasoundTargetRegion,
  UpgradeId,
  WorkspaceTab,
  XrayCenterOffset,
  XraySidCm,
} from './types/radiology';
import {
  BULK_CARTON_COST,
  BULK_CARTON_SIZE,
  EMERGENCY_LOAN_DEBT,
  FILM_CARTON_COST,
  FILM_CARTON_SIZE,
  GEL_BOTTLE_COST,
  GEL_BOTTLE_USES,
  MEGA_CRATE_COST,
  MEGA_CRATE_SIZE,
  MINI_PACK_COST,
  MINI_PACK_SIZE,
  PATIENT_AVATARS,
  ULTRASOUND_TARGET_SPOTS,
  UPGRADES,
  evaluateExposure,
  evaluateUltrasoundScan,
  generatePatient,
  getClinicRank,
  getEffectiveExamRanges,
  getEffectiveUltrasoundProtocol,
  getExamById,
  getInitialXrayCenterOffset,
  getRadiographImage,
  getRecommendedSidCm,
  getUltrasoundProbeMetrics,
  getXrayCenterMetrics,
  isPediatricPatientAge,
  isUltrasoundProbeAligned,
  resolveAssetUrl,
  resolveCaseExamImage,
} from './data/radiologyData';
import {
  POSTURE_SHORT_I18N,
  RANK_TITLES_I18N,
  SIDE_SHORT_I18N,
  UPGRADE_EN,
  formatRegionWithSide,
  isBilateralRegion,
  useLanguage,
} from './i18n/translations';
import {
  applyAccountCashGrants,
  auth,
  getProgressScore,
  getServerNowMs,
  isAdminEmail,
  isAuthFlowBusy,
  loadClinicProgressFromCloud,
  logoutTechAccount,
  mergeAppliedGrants,
  mergeChallenge100,
  readAccountDailyClaim,
  saveClinicProgressLocal,
  saveClinicProgressToCloud,
  subscribeToClinicProgress,
  writeAccountDailyClaim,
  type AuthResult,
} from './firebase';
import {AdminDashboard} from './components/AdminDashboard';
import {AuthScreen} from './components/AuthScreen';
import {
  RadiologyRoom3D,
  type SceneTargetAction,
} from './components/RadiologyRoom3D';
import {ClinicPCModal} from './components/ClinicPCModal';
import {ControlSettingsModal} from './components/ControlSettingsModal';
import {
  CHALLENGE_100_DURATION_MS,
  CHALLENGE_100_REWARD,
  CHALLENGE_100_TARGET,
  ChallengeCenterAnnouncement,
  ChallengeHudWidget,
  ChallengesModal,
} from './components/ChallengesModal';
import {DaySummaryModal} from './components/DaySummaryModal';
import {ExposureConsolePanel} from './components/ExposureConsolePanel';
import {UltrasoundConsolePanel} from './components/UltrasoundConsolePanel';
import {
  DAILY_COOLDOWN_MS,
  DailyRewardModal,
  DailyRewardSideButton,
  formatCountdownHMS,
} from './components/DailyRewardModal';
import {XrayCenteringPanel} from './components/XrayCenteringPanel';
import {PWAInstallButton} from './components/PWAInstallButton';
import {PatientPostureMenu} from './components/PatientPostureMenu';
import {PatientRegionMenu} from './components/PatientRegionMenu';
import {PatientRequisitionModal} from './components/PatientRequisitionModal';
import {VirtualJoystick} from './components/VirtualJoystick';
import {DesignerCredit} from './components/DesignerCredit';
import {OnlineCoopModal} from './components/OnlineCoopModal';
import {UpdateNotificationBanner} from './components/UpdateNotificationBanner';
import {useAppUpdate} from './hooks/useAppUpdate';
import {
  DEFAULT_PLAYER_SKIN,
  SHARED_CLINIC_PRICE,
  readStoredPlayerSkin,
  sanitizePlayerSkin,
  writeStoredPlayerSkin,
} from './data/playerSkins';
import {
  generateSharedRoomCode,
  joinFriendSharedRoom,
  leaveSharedRoom,
  normalizeRoomCode,
  openHostSharedRoom,
  pushSharedPlayerShove,
  pushSharedPlayerSkin,
  pushSharedPlayerTransform,
  pushSharedRoomSave,
  pushSharedRoomSession,
  subscribeToSharedRoom,
} from './coopFirebase';
import {soundFx} from './utils/soundFx';
import {
  getStageDimensions,
  syncStageViewport,
  toStagePoint,
} from './utils/stageViewport';

function rollDailyTargetPatients(ownedUpgrades: UpgradeId[]): number {
  const hasWaitingRoom = ownedUpgrades.includes('waiting_room');
  return hasWaitingRoom
    ? 20 + Math.floor(Math.random() * 6) // 20..25
    : 10 + Math.floor(Math.random() * 6); // 10..15
}

const DEFAULT_CHALLENGE_100: Challenge100State = {
  status: 'AVAILABLE',
  patientsCompleted: 0,
};

function sanitizeChallenge100(
  raw?: Partial<Challenge100State> | null
): Challenge100State {
  if (!raw || !raw.status) return {...DEFAULT_CHALLENGE_100};
  const validStatus =
    raw.status === 'AVAILABLE' ||
    raw.status === 'ACTIVE' ||
    raw.status === 'COMPLETED' ||
    raw.status === 'EXPIRED'
      ? raw.status
      : 'AVAILABLE';
  const patientsCompleted =
    typeof raw.patientsCompleted === 'number' && raw.patientsCompleted >= 0
      ? Math.min(CHALLENGE_100_TARGET, Math.floor(raw.patientsCompleted))
      : 0;
  if (validStatus === 'ACTIVE') {
    const expiresAt =
      typeof raw.expiresAt === 'number' && raw.expiresAt > 0
        ? raw.expiresAt
        : 0;
    if (!expiresAt || Date.now() >= expiresAt) {
      return {
        status: 'EXPIRED',
        startedAt: raw.startedAt,
        expiresAt,
        patientsCompleted,
        rewardClaimed: false,
      };
    }
    return {
      status: 'ACTIVE',
      startedAt: raw.startedAt,
      expiresAt,
      patientsCompleted,
      rewardClaimed: false,
    };
  }
  return {
    status: validStatus,
    startedAt: raw.startedAt,
    expiresAt: raw.expiresAt,
    patientsCompleted,
    rewardClaimed: Boolean(raw.rewardClaimed),
    completedAt: raw.completedAt,
  };
}

const INITIAL_SAVE: ClinicSaveState = {
  cash: 0,
  totalRevenue: 0,
  films: 20,
  gelUses: GEL_BOTTLE_USES,
  cartonsBought: 0,
  patientsServed: 0,
  retakesCount: 0,
  filmDebt: 0,
  ownedUpgrades: [],
  completedCases: [],
  soundEnabled: true,
  currentDay: 1,
  dailyTargetPatients: 12,
  dailyPatientsHandled: 0,
  dailyEarned: 0,
  dailySpentPurchases: 0,
  dailySpentExpenses: 0,
  dailyRetakes: 0,
  dailyFilmsUsed: 0,
  dayCompletedAwaitingNext: false,
  dayHistory: [],
  challenge100: {...DEFAULT_CHALLENGE_100},
  dailyLastClaimTimestamp: 0,
  appliedGrants: [],
};

function sanitizeSaveState(
  raw: Partial<ClinicSaveState> | null,
  uid?: string | null
): ClinicSaveState {
  const localClaim = readAccountDailyClaim(uid);

  if (!raw) {
    return {
      ...INITIAL_SAVE,
      dailyTargetPatients: rollDailyTargetPatients([]),
      challenge100: {...DEFAULT_CHALLENGE_100},
      dailyLastClaimTimestamp: localClaim > 0 ? localClaim : 0,
    };
  }
  const upgrades = Array.isArray(raw.ownedUpgrades) ? raw.ownedUpgrades : [];
  const hasWaiting = upgrades.includes('waiting_room');
  const rawTarget =
    typeof raw.dailyTargetPatients === 'number' && raw.dailyTargetPatients > 0
      ? raw.dailyTargetPatients
      : rollDailyTargetPatients(upgrades);
  const adjustedTarget =
    hasWaiting && rawTarget < 20
      ? rollDailyTargetPatients(upgrades)
      : rawTarget;

  return {
    ...INITIAL_SAVE,
    ...raw,
    gelUses:
      typeof raw.gelUses === 'number' && raw.gelUses >= 0
        ? raw.gelUses
        : GEL_BOTTLE_USES,
    ownedUpgrades: upgrades,
    completedCases: Array.isArray(raw.completedCases)
      ? raw.completedCases.map((c) => ({
          ...c,
          patientAvatarPath: resolveAssetUrl(
            c.patientAvatarPath,
            PATIENT_AVATARS.manYoung
          ),
          examImagePath: resolveCaseExamImage(
            c.examImagePath,
            c.examTitleAr,
            c.modality
          ),
        }))
      : [],
    currentDay:
      typeof raw.currentDay === 'number' && raw.currentDay >= 1
        ? raw.currentDay
        : 1,
    dailyTargetPatients: adjustedTarget,
    dailyPatientsHandled:
      typeof raw.dailyPatientsHandled === 'number' &&
      raw.dailyPatientsHandled >= 0
        ? raw.dailyPatientsHandled
        : 0,
    dailyEarned: typeof raw.dailyEarned === 'number' ? raw.dailyEarned : 0,
    dailySpentPurchases:
      typeof raw.dailySpentPurchases === 'number'
        ? raw.dailySpentPurchases
        : 0,
    dailySpentExpenses:
      typeof raw.dailySpentExpenses === 'number' ? raw.dailySpentExpenses : 0,
    dailyRetakes:
      typeof raw.dailyRetakes === 'number' ? raw.dailyRetakes : 0,
    dailyFilmsUsed:
      typeof raw.dailyFilmsUsed === 'number' ? raw.dailyFilmsUsed : 0,
    dayCompletedAwaitingNext: Boolean(raw.dayCompletedAwaitingNext),
    dayHistory: Array.isArray(raw.dayHistory) ? raw.dayHistory : [],
    challenge100: sanitizeChallenge100(raw.challenge100),
    dailyLastClaimTimestamp: (() => {
      const rawClaim =
        typeof raw.dailyLastClaimTimestamp === 'number' &&
        Number.isFinite(raw.dailyLastClaimTimestamp) &&
        raw.dailyLastClaimTimestamp > 0
          ? raw.dailyLastClaimTimestamp
          : 0;
      const best = Math.max(rawClaim, localClaim);
      if (best > 0) writeAccountDailyClaim(uid, best);
      return best;
    })(),
    appliedGrants: mergeAppliedGrants(raw.appliedGrants),
    ownedRoomCode:
      typeof raw.ownedRoomCode === 'string' &&
      normalizeRoomCode(raw.ownedRoomCode).length >= 4
        ? normalizeRoomCode(raw.ownedRoomCode)
        : undefined,
    playerSkin: raw.playerSkin ? sanitizePlayerSkin(raw.playerSkin) : undefined,
  };
}

const ULTRASOUND_EXAM_IDS = [
  'us_renal',
  'us_ob_abdomen',
  'us_liver_gb',
  'us_cardiac_echo',
  'us_pelvis_bladder',
] as const;

function generateAlternatingPatient(
  upgrades: UpgradeId[],
  slotIndex: number
): PatientCase {
  const isUltrasoundSlot = slotIndex % 2 === 1;
  if (isUltrasoundSlot) {
    const usExamId =
      ULTRASOUND_EXAM_IDS[
        Math.floor(slotIndex / 2) % ULTRASOUND_EXAM_IDS.length
      ];
    return generatePatient(upgrades, {forcedExamId: usExamId});
  }
  if (slotIndex === 0) {
    return generatePatient(upgrades, {forcedExamId: 'chest_pa'});
  }
  return generatePatient(upgrades, {modalityGroup: 'RADIOLOGY'});
}

function buildDayInitialQueue(
  upgrades: UpgradeId[],
  targetPatients: number,
  handledToday: number,
  maxQueueSize: number
): PatientCase[] {
  const remaining = Math.max(0, targetPatients - handledToday);
  const count = Math.min(maxQueueSize, remaining);
  if (count <= 0) return [];

  return Array.from({length: count}, (_, i) =>
    generateAlternatingPatient(upgrades, handledToday + i)
  );
}

export default function App() {
  const {lang, toggleLang} = useLanguage();
  const isAr = lang === 'ar';
  const beforeAutoUpdateRef = useRef<(() => Promise<void>) | null>(null);
  const appUpdate = useAppUpdate({
    onBeforeApply: () => beforeAutoUpdateRef.current?.(),
  });

  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [techProfile, setTechProfile] = useState<TechProfile | null>(null);
  const [screenMode, setScreenMode] = useState<ScreenMode>('AUTH');

  const [save, setSave] = useState<ClinicSaveState>(() => ({
    ...INITIAL_SAVE,
    dailyTargetPatients: rollDailyTargetPatients([]),
  }));
  const [queue, setQueue] = useState<PatientCase[]>(() =>
    buildDayInitialQueue([], 12, 0, 3)
  );
  const [activePatientId, setActivePatientId] = useState<string | null>(null);

  // First-Person 3D Clinical Workflow State
  const [techLocation, setTechLocation] = useState<TechLocation>('ROOM');
  const [doorClosed, setDoorClosed] = useState<boolean>(false);
  const [ctDoorOpen, setCtDoorOpen] = useState<boolean>(false);
  const [mriDoorOpen, setMriDoorOpen] = useState<boolean>(false);
  const [usDoorOpen, setUsDoorOpen] = useState<boolean>(false);
  const [cassetteState, setCassetteState] = useState<CassetteState>('RACK');
  const [crExposedPending, setCrExposedPending] = useState<boolean>(false);

  // Separate Ultrasound Suite Console State (3-Step Hands-On Workflow)
  const [usConsoleOpen, setUsConsoleOpen] = useState<boolean>(false);
  const [usTargetRegion, setUsTargetRegion] =
    useState<UltrasoundTargetRegion>('kidney');
  const [usProbeType, setUsProbeType] =
    useState<UltrasoundProbeType>('LINEAR');
  const [usHandTool, setUsHandTool] = useState<UltrasoundHandTool>('NONE');
  const [usGelApplied, setUsGelApplied] = useState<boolean>(false);
  const [usProbePlaced, setUsProbePlaced] = useState<boolean>(false);
  const [usProbePos, setUsProbePos] = useState<UltrasoundBodyPos>({
    x: 0.0,
    y: -0.15,
  });
  const [usFrequencyMhz, setUsFrequencyMhz] = useState<number>(5.5);
  const [usDepthCm, setUsDepthCm] = useState<number>(10);

  // Patient Positioning & Generator Console State
  const [selectedRegion, setSelectedRegion] = useState<BodyRegion>('chest');
  const [selectedSide, setSelectedSide] = useState<BodySide>('NONE');
  const [selectedPosture, setSelectedPosture] =
    useState<PatientPosture>('ERECT_PA');
  const [selectedProjection, setSelectedProjection] =
    useState<ProjectionType>('PA');
  const [kvp, setKvp] = useState<number>(115);
  const [mas, setMas] = useState<number>(2.5);
  const [shieldUsed, setShieldUsed] = useState<boolean>(false);
  const [breathHeld, setBreathHeld] = useState<boolean>(false);
  const [xrayCenterOffset, setXrayCenterOffset] = useState<XrayCenterOffset>(() =>
    getInitialXrayCenterOffset('initial-chest')
  );
  const [selectedSidCm, setSelectedSidCm] = useState<XraySidCm>(100);
  const prevXrayPatientIdRef = useRef<string | null>(null);

  // Exposure, Developing, Patient Speech & Case Approval
  const [isExposing, setIsExposing] = useState<boolean>(false);
  const [isDeveloping, setIsDeveloping] = useState<boolean>(false);
  const [currentEvaluation, setCurrentEvaluation] =
    useState<ScanEvaluation | null>(null);
  const [capturedPosture, setCapturedPosture] =
    useState<PatientPosture | null>(null);
  const [capturedProjection, setCapturedProjection] =
    useState<ProjectionType | null>(null);
  const [capturedSide, setCapturedSide] = useState<BodySide | null>(null);
  const [caseApproved, setCaseApproved] = useState<boolean>(false);
  const [patientSpeech, setPatientSpeech] = useState<string | null>(null);

  // Control Booth Console Drawer, Clinic PC Modal, Settings, Challenges, End-of-Day Summary
  const [consoleOpen, setConsoleOpen] = useState<boolean>(true);
  const [pcOpen, setPcOpen] = useState<boolean>(false);
  const [pcTab, setPcTab] = useState<WorkspaceTab>('IMAGE');
  const [controlsModalOpen, setControlsModalOpen] = useState<boolean>(false);
  const [challengesModalOpen, setChallengesModalOpen] =
    useState<boolean>(false);
  const [challengePromoOpen, setChallengePromoOpen] = useState<boolean>(false);
  const [challengeNowMs, setChallengeNowMs] = useState<number>(() =>
    Date.now()
  );
  const [daySummaryOpen, setDaySummaryOpen] = useState<boolean>(false);
  const [activeDaySummary, setActiveDaySummary] =
    useState<DaySummaryRecord | null>(null);
  const [brightnessOpen, setBrightnessOpen] = useState<boolean>(false);
  const [patientMenuOpen, setPatientMenuOpen] = useState<boolean>(false);
  const [regionMenuOpen, setRegionMenuOpen] = useState<boolean>(false);
  const [requisitionOpen, setRequisitionOpen] = useState<boolean>(false);
  const [isRepositioningJoystick, setIsRepositioningJoystick] =
    useState<boolean>(false);
  const [draftJoystickCoords, setDraftJoystickCoords] = useState<{
    x: number;
    y: number;
  }>({x: 0.14, y: 0.72});
  const [designerPopupOpen, setDesignerPopupOpen] = useState<boolean>(false);
  const [designerMilestoneCount, setDesignerMilestoneCount] =
    useState<number>(10);
  const [dailyRewardModalOpen, setDailyRewardModalOpen] =
    useState<boolean>(false);
  const [cashPopAnim, setCashPopAnim] = useState<boolean>(false);
  const cashPopTimerRef = useRef<number | null>(null);

  // Online Co-op Shared Clinic & Mandatory 3D Player Skin State
  const [coopModalOpen, setCoopModalOpen] = useState<boolean>(false);
  const [playerSkin, setPlayerSkin] = useState<PlayerSkinConfig>(() => ({
    ...DEFAULT_PLAYER_SKIN,
  }));
  const [skinConfirmed, setSkinConfirmed] = useState<boolean>(false);
  const [coopRoomCode, setCoopRoomCode] = useState<string | null>(null);
  const [coopIsHost, setCoopIsHost] = useState<boolean>(false);
  const [coopBusy, setCoopBusy] = useState<boolean>(false);
  const [coopError, setCoopError] = useState<string | null>(null);
  const [coopPermDenied, setCoopPermDenied] = useState<boolean>(false);
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerPresence[]>(
    []
  );
  const [incomingCoopShove, setIncomingCoopShove] = useState<{
    id: string;
    dx: number;
    dz: number;
    attackerName: string;
  } | null>(null);
  const lastHandledCoopShoveIdRef = useRef<string>('');
  const [coopCodeCopied, setCoopCodeCopied] = useState<boolean>(false);

  // Toast message
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const getDefaultJoystickConfig = (): JoystickConfig => ({
    preset: 'bottom-left',
    size: 'md',
    customX: 0.12,
    customY: 0.74,
  });

  const [joystickConfig, setJoystickConfig] = useState<JoystickConfig>(() => {
    try {
      const raw = localStorage.getItem('clinic_joystick_config_v2');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<JoystickConfig>;
        if (
          parsed &&
          (parsed.preset === 'bottom-left' ||
            parsed.preset === 'bottom-right' ||
            parsed.preset === 'top-left' ||
            parsed.preset === 'top-right' ||
            parsed.preset === 'custom')
        ) {
          return {
            preset: parsed.preset,
            size:
              parsed.size === 'sm' || parsed.size === 'lg'
                ? parsed.size
                : 'md',
            customX:
              typeof parsed.customX === 'number'
                ? Math.min(0.92, Math.max(0.08, parsed.customX))
                : 0.12,
            customY:
              typeof parsed.customY === 'number'
                ? Math.min(0.88, Math.max(0.16, parsed.customY))
                : 0.74,
          };
        }
      }
    } catch {
      // Ignore storage errors
    }
    return getDefaultJoystickConfig();
  });

  const DEFAULT_BRIGHTNESS = 2.0;
  const [brightness, setBrightness] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('clinic_brightness_v3');
      if (raw) {
        const val = Number(raw);
        if (Number.isFinite(val)) {
          return Math.min(2.0, Math.max(0.5, val));
        }
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_BRIGHTNESS;
  });

  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(
    () => {
      try {
        const raw = localStorage.getItem('clinic_graphics_quality_v1');
        if (
          raw === 'low' ||
          raw === 'medium' ||
          raw === 'high' ||
          raw === 'ultra'
        ) {
          return raw;
        }
      } catch {
        // Ignore storage errors
      }
      return 'high';
    }
  );

  const joystickRef = useRef<{x: number; y: number}>({x: 0, y: 0});
  const exposeTimerRef = useRef<number | null>(null);
  const developTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const speechTimerRef = useRef<number | null>(null);
  const cloudSyncTimerRef = useRef<number | null>(null);
  const hydratedUidRef = useRef<string | null>(null);
  const cloudWriteGuardRef = useRef<boolean>(false);
  const cloudPermWarnedRef = useRef<boolean>(false);
  const dirtyCloudSyncRef = useRef<boolean>(false);
  const suppressNextCloudWriteRef = useRef<boolean>(false);
  const latestSaveRef = useRef<ClinicSaveState>(save);
  const latestUidRef = useRef<string | null>(null);
  const pendingCrEvalRef = useRef<ScanEvaluation | null>(null);
  const moveCountRef = useRef<number>(0);

  // Co-op isolation & real-time synchronization refs
  const inCoopRef = useRef<boolean>(false);
  const coopRoomCodeRef = useRef<string | null>(null);
  const coopIsHostRef = useRef<boolean>(false);
  const techLocationRef = useRef<TechLocation>(techLocation);
  const soloBackupRef = useRef<{
    save: ClinicSaveState;
    queue: PatientCase[];
    activePatientId: string | null;
  } | null>(null);
  const applyingRemoteCoopRef = useRef<boolean>(false);
  const lastRemoteSaveUpdatedAtRef = useRef<number>(0);
  const lastRemoteSessionUpdatedAtRef = useRef<number>(0);
  const coopSavePushTimerRef = useRef<number | null>(null);
  const coopSessionPushTimerRef = useRef<number | null>(null);
  const prevPartnerUidsRef = useRef<string[]>([]);
  const localTransformRef = useRef<{
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
  }>({x: 0.35, y: 1.56, z: 1.58, yaw: 0, pitch: 0});

  latestSaveRef.current = save;
  latestUidRef.current = techProfile?.uid ?? null;
  techLocationRef.current = techLocation;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 4000);
  }, []);

  useEffect(() => {
    const tryLockLandscape = () => {
      const orientation = screen.orientation as
        | (ScreenOrientation & {lock?: (type: string) => Promise<void>})
        | undefined;
      void orientation?.lock?.('landscape')?.catch(() => {});
    };
    const checkViewport = () => {
      syncStageViewport();
      tryLockLandscape();
    };
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      checkViewport();
    };
    const onFocusShift = () => {
      window.setTimeout(checkViewport, 80);
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    window.addEventListener('orientationchange', checkViewport);
    window.visualViewport?.addEventListener('resize', checkViewport);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('focusin', onFocusShift);
    document.addEventListener('focusout', onFocusShift);
    return () => {
      window.removeEventListener('resize', checkViewport);
      window.removeEventListener('orientationchange', checkViewport);
      window.visualViewport?.removeEventListener('resize', checkViewport);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('focusin', onFocusShift);
      document.removeEventListener('focusout', onFocusShift);
    };
  }, []);

  const handleToggleLandscapeFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        const orientation = screen.orientation as
          | (ScreenOrientation & {lock?: (type: string) => Promise<void>})
          | undefined;
        await orientation?.lock?.('landscape').catch(() => {});
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Fullscreen/orientation lock not supported on this browser; user rotates physically
    }
  };

  const updateJoystickConfig = useCallback((next: JoystickConfig) => {
    setJoystickConfig(next);
    try {
      localStorage.setItem('clinic_joystick_config_v2', JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const updateBrightness = useCallback((next: number) => {
    const clamped = Math.min(2.0, Math.max(0.5, Number(next.toFixed(2))));
    setBrightness(clamped);
    try {
      localStorage.setItem('clinic_brightness_v3', String(clamped));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const updateGraphicsQuality = useCallback(
    (next: GraphicsQuality) => {
      setGraphicsQuality(next);
      try {
        localStorage.setItem('clinic_graphics_quality_v1', next);
      } catch {
        // Ignore storage errors
      }
      const labelMap: Record<GraphicsQuality, {ar: string; en: string}> = {
        ultra: {ar: 'فائقة جداً', en: 'Ultra'},
        high: {ar: 'عالية', en: 'High'},
        medium: {ar: 'متوسطة', en: 'Medium'},
        low: {ar: 'خفيفة', en: 'Low'},
      };
      showToast(
        isAr
          ? `تم ضبط دقة اللعبة على: ${labelMap[next].ar}`
          : `Graphics quality set to: ${labelMap[next].en}`
      );
    },
    [isAr, showToast]
  );

  const triggerPatientSpeech = useCallback(
    (msgAr: string, msgEn: string, durationMs = 6500) => {
      setPatientSpeech(isAr ? msgAr : msgEn);
      if (speechTimerRef.current) window.clearTimeout(speechTimerRef.current);
      speechTimerRef.current = window.setTimeout(() => {
        setPatientSpeech(null);
      }, durationMs);
    },
    [isAr]
  );

  const triggerEvaluationSpeech = useCallback(
    (ev: ScanEvaluation) => {
      if (ev.success) {
        triggerPatientSpeech(
          'ممتاز! فحص سريع ومريح، شكراً جزيلاً لك!',
          'Great job! Smooth and comfortable scan, thank you!'
        );
        return;
      }
      switch (ev.reasonCode) {
        case 'WRONG_REGION':
          triggerPatientSpeech(
            'مهلاً! لماذا صوّرت هذا المكان؟ ألمي ليس هنا!',
            'Hey! Why did you scan there? That is not where it hurts!'
          );
          break;
        case 'WRONG_SIDE':
          triggerPatientSpeech(
            'انتبه! طلبت فحص الجهة الأخرى (اليمين أم اليسار)!',
            'Wait! My pain is on the other side (Left vs Right)!'
          );
          break;
        case 'WRONG_POSTURE':
        case 'WRONG_PROJECTION':
          triggerPatientSpeech(
            'أشعر أن وضعيتي كانت خاطئة.. هل سنعيد التصوير؟',
            'That posture felt wrong... do we have to retake it?'
          );
          break;
        case 'WRONG_CENTERING':
          triggerPatientSpeech(
            'يبدو أن ضوء الأشعة لم يكن على منتصف المنطقة المصابة!',
            'The collimator light crosshair was off-center from the target!'
          );
          break;
        case 'WRONG_SID':
          triggerPatientSpeech(
            'هل مسافة الأنبوب (SID) مناسبة لهذا التصوير؟',
            'Was the tube distance (SID) right for this exam?'
          );
          break;
        case 'UNDEREXPOSED':
          triggerPatientSpeech(
            'الصورة باهتة جداً! ألم تكن الجرعة ضعيفة؟',
            'The scan came out faint! Was the exposure too low?'
          );
          break;
        case 'OVEREXPOSED':
          triggerPatientSpeech(
            'يا إلهي! هذه جرعة أشعة قوية جداً، احترقت الصورة!',
            'Whoa! That radiation dose was way too high!'
          );
          break;
      }
    },
    [triggerPatientSpeech]
  );

  // Stamp updatedAt on every state mutation and persist synchronously to localStorage (solo) or sharedRooms (co-op)
  const commitSaveUpdate = useCallback(
    (updater: (prev: ClinicSaveState) => ClinicSaveState) => {
      if (!inCoopRef.current) {
        dirtyCloudSyncRef.current = true;
      }
      setSave((prev) => {
        const next: ClinicSaveState = {
          ...updater(prev),
          updatedAt: Date.now(),
        };
        latestSaveRef.current = next;
        if (inCoopRef.current) {
          const code = coopRoomCodeRef.current;
          if (code && !applyingRemoteCoopRef.current) {
            if (coopSavePushTimerRef.current) {
              window.clearTimeout(coopSavePushTimerRef.current);
            }
            coopSavePushTimerRef.current = window.setTimeout(() => {
              void pushSharedRoomSave(code, latestSaveRef.current);
            }, 140);
          }
        } else if (latestUidRef.current) {
          saveClinicProgressLocal(latestUidRef.current, next);
        }
        return next;
      });
    },
    []
  );

  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const isArRef = useRef(isAr);
  isArRef.current = isAr;

  // Listen for persistent Firebase Auth session across refreshes/days
  useEffect(() => {
    let settled = false;
    const fallbackTimer = window.setTimeout(() => {
      if (!settled) setAuthChecking(false);
    }, 4000);

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      settled = true;
      window.clearTimeout(fallbackTimer);

      if (!user) {
        hydratedUidRef.current = null;
        cloudWriteGuardRef.current = false;
        setTechProfile(null);
        setDailyRewardModalOpen(false);
        const freshSave: ClinicSaveState = {
          ...INITIAL_SAVE,
          dailyTargetPatients: rollDailyTargetPatients([]),
          challenge100: {...DEFAULT_CHALLENGE_100},
        };
        latestSaveRef.current = freshSave;
        setSave(freshSave);
        setScreenMode('AUTH');
        setAuthChecking(false);
        return;
      }

      // If interactive Login/Register is currently running, let handleAuthenticated finish cleanly without racing
      if (isAuthFlowBusy() || hydratedUidRef.current === user.uid) {
        return;
      }

      const adminUser = isAdminEmail(user.email);
      const profile: TechProfile = {
        uid: user.uid,
        name:
          user.displayName ||
          user.email?.split('@')[0] ||
          (adminUser ? 'Admin' : 'Radiographer'),
        email: user.email || '',
        isAdmin: adminUser,
      };
      setTechProfile(profile);

      if (adminUser) {
        hydratedUidRef.current = user.uid;
        dirtyCloudSyncRef.current = false;
        suppressNextCloudWriteRef.current = true;
        cloudWriteGuardRef.current = true;
        setScreenMode('ADMIN');
        setAuthChecking(false);
        return;
      }

      const loaded = await loadClinicProgressFromCloud(user.uid);
      if (isAuthFlowBusy() || hydratedUidRef.current === user.uid) {
        return;
      }

      cloudWriteGuardRef.current = !loaded.cloudReachable && loaded.saveState === null;
      if (loaded.permissionDenied && !cloudPermWarnedRef.current) {
        cloudPermWarnedRef.current = true;
        showToastRef.current(
          isArRef.current
            ? 'تعذر الوصول للحفظ السحابي بسبب صلاحيات قاعدة البيانات في Firebase!'
            : 'Cloud sync blocked by Firebase database rules!'
        );
      }

      const baseRestored = sanitizeSaveState(loaded.saveState, user.uid);
      const {save: restored, changed: grantApplied} = applyAccountCashGrants(
        user.email,
        baseRestored
      );
      hydratedUidRef.current = user.uid;
      dirtyCloudSyncRef.current = grantApplied;
      suppressNextCloudWriteRef.current = true;
      latestSaveRef.current = restored;
      setSave(restored);
      saveClinicProgressLocal(user.uid, restored);
      const storedSkin = readStoredPlayerSkin(user.uid);
      if (restored.playerSkin) {
        const cleanSkin = sanitizePlayerSkin(restored.playerSkin);
        setPlayerSkin(cleanSkin);
        setSkinConfirmed(true);
        writeStoredPlayerSkin(user.uid, cleanSkin, true);
      } else {
        setPlayerSkin(storedSkin.skin);
        setSkinConfirmed(storedSkin.confirmed);
      }
      if (grantApplied && !cloudWriteGuardRef.current) {
        const grantStamp = restored.updatedAt ?? 0;
        void saveClinicProgressToCloud(user.uid, restored).then((res) => {
          if (
            res.synced &&
            (latestSaveRef.current.updatedAt ?? 0) === grantStamp
          ) {
            dirtyCloudSyncRef.current = false;
          }
        });
      }
      const maxCap = restored.ownedUpgrades.includes('waiting_room') ? 6 : 3;
      if (restored.dayCompletedAwaitingNext && restored.dayHistory?.length) {
        setQueue([]);
        setActiveDaySummary(restored.dayHistory[0]);
        setDaySummaryOpen(true);
      } else {
        setQueue(
          buildDayInitialQueue(
            restored.ownedUpgrades,
            restored.dailyTargetPatients ?? 12,
            restored.dailyPatientsHandled ?? 0,
            maxCap
          )
        );
      }
      setScreenMode('PLAYING');
      setAuthChecking(false);
    });

    return () => {
      window.clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, []);

  // Continuous synchronous local backup + fast debounced cloud sync (SOLO ONLY — never overwrites solo with co-op state)
  useEffect(() => {
    soundFx.setEnabled(save.soundEnabled);
    if (coopRoomCode || inCoopRef.current) return;
    if (!techProfile || techProfile.isAdmin || hydratedUidRef.current !== techProfile.uid) return;

    saveClinicProgressLocal(techProfile.uid, save);

    if (suppressNextCloudWriteRef.current) {
      suppressNextCloudWriteRef.current = false;
      return;
    }

    // If initial cloud load failed while offline on a fresh install, don't overwrite cloud with blank INITIAL_SAVE
    if (cloudWriteGuardRef.current && getProgressScore(save) <= 0) {
      return;
    }
    if (getProgressScore(save) > 0) {
      cloudWriteGuardRef.current = false;
    }

    if (cloudSyncTimerRef.current) window.clearTimeout(cloudSyncTimerRef.current);
    const syncTimestamp = save.updatedAt ?? 0;
    cloudSyncTimerRef.current = window.setTimeout(() => {
      void saveClinicProgressToCloud(techProfile.uid, save).then((res) => {
        if (
          res.synced &&
          (latestSaveRef.current.updatedAt ?? 0) === syncTimestamp
        ) {
          dirtyCloudSyncRef.current = false;
        }
        if (res.permissionDenied && !cloudPermWarnedRef.current) {
          cloudPermWarnedRef.current = true;
          showToast(
            isAr
              ? 'تنبيه: قواعد Firebase تمنع حفظ التقدم السحابي حاليًا — تأكد من تحديث قواعد قاعدة البيانات.'
              : 'Warning: Firebase rules are blocking cloud save — update database rules.'
          );
        }
      });
    }, 280);
  }, [save, techProfile, isAr, showToast, coopRoomCode]);

  // Real-time cross-device sync (PC / Phone / Tablet): apply newer cloud updates immediately
  // and pull fresh progress whenever the app regains focus or becomes visible.
  useEffect(() => {
    const uid = techProfile?.uid;
    if (
      !uid ||
      techProfile?.isAdmin ||
      screenMode !== 'PLAYING' ||
      hydratedUidRef.current !== uid ||
      coopRoomCode !== null
    ) {
      return;
    }

    const applyRemoteIfAhead = (rawCloud: ClinicSaveState | null | undefined) => {
      if (!rawCloud) return;
      const cur = latestSaveRef.current;
      const mergedChallenge = mergeChallenge100(
        rawCloud.challenge100,
        cur.challenge100
      );
      const cloudScore = getProgressScore(rawCloud);
      const localScore = getProgressScore(cur);
      const cloudTime = rawCloud.updatedAt || 0;
      const localTime = cur.updatedAt || 0;

      const curCh = cur.challenge100 ?? DEFAULT_CHALLENGE_100;
      const challengeChanged =
        Boolean(mergedChallenge) &&
        (mergedChallenge!.status !== curCh.status ||
          mergedChallenge!.patientsCompleted !== curCh.patientsCompleted ||
          mergedChallenge!.startedAt !== curCh.startedAt ||
          mergedChallenge!.expiresAt !== curCh.expiresAt);

      const mergedClaimTs = Math.max(
        cur.dailyLastClaimTimestamp || 0,
        rawCloud.dailyLastClaimTimestamp || 0,
        readAccountDailyClaim(uid)
      );
      if (mergedClaimTs > 0) {
        writeAccountDailyClaim(uid, mergedClaimTs);
      }
      const claimChanged =
        mergedClaimTs > (cur.dailyLastClaimTimestamp || 0);

      const shouldApply =
        cloudScore > localScore ||
        (cloudScore === localScore && cloudTime > localTime + 500);

      if (!shouldApply) {
        if ((challengeChanged && mergedChallenge) || claimChanged) {
          const nextPatched: ClinicSaveState = {
            ...cur,
            ...(mergedChallenge ? {challenge100: mergedChallenge} : {}),
            ...(mergedClaimTs > 0 ? {dailyLastClaimTimestamp: mergedClaimTs} : {}),
            updatedAt: Math.max(cur.updatedAt || 0, cloudTime),
          };
          latestSaveRef.current = nextPatched;
          suppressNextCloudWriteRef.current = true;
          saveClinicProgressLocal(uid, nextPatched);
          setSave(nextPatched);
        }
        return;
      }

      const mergedGrants = mergeAppliedGrants(
        cur.appliedGrants,
        rawCloud.appliedGrants
      );
      const baseRestored = sanitizeSaveState(
        {
          ...rawCloud,
          ...(mergedChallenge ? {challenge100: mergedChallenge} : {}),
          ...(mergedClaimTs > 0 ? {dailyLastClaimTimestamp: mergedClaimTs} : {}),
          ...(mergedGrants.length > 0 ? {appliedGrants: mergedGrants} : {}),
        },
        uid
      );
      const {save: restored, changed: grantApplied} = applyAccountCashGrants(
        techProfile?.email,
        baseRestored
      );
      latestSaveRef.current = restored;
      suppressNextCloudWriteRef.current = true;
      dirtyCloudSyncRef.current = grantApplied;
      saveClinicProgressLocal(uid, restored);
      setSave(restored);
      if (grantApplied) {
        const grantStamp = restored.updatedAt ?? 0;
        void saveClinicProgressToCloud(uid, restored).then((res) => {
          if (
            res.synced &&
            (latestSaveRef.current.updatedAt ?? 0) === grantStamp
          ) {
            dirtyCloudSyncRef.current = false;
          }
        });
      }

      const maxCap = restored.ownedUpgrades.includes('waiting_room') ? 6 : 3;
      if (restored.dayCompletedAwaitingNext && restored.dayHistory?.length) {
        setQueue([]);
        setActiveDaySummary(restored.dayHistory[0]);
        setDaySummaryOpen(true);
      } else if (
        (restored.currentDay ?? 1) !== (cur.currentDay ?? 1) ||
        (restored.dailyPatientsHandled ?? 0) !== (cur.dailyPatientsHandled ?? 0)
      ) {
        setDaySummaryOpen(false);
        setActiveDaySummary(null);
        setQueue(
          buildDayInitialQueue(
            restored.ownedUpgrades,
            restored.dailyTargetPatients ?? 12,
            restored.dailyPatientsHandled ?? 0,
            maxCap
          )
        );
      }
    };

    const unsubRtdb = subscribeToClinicProgress(uid, (cloudSave) => {
      applyRemoteIfAhead(cloudSave);
    });

    const pullOnResume = () => {
      if (document.visibilityState === 'hidden') return;
      void loadClinicProgressFromCloud(uid).then((res) => {
        if (res.saveState) {
          applyRemoteIfAhead(res.saveState);
        }
      });
    };

    window.addEventListener('focus', pullOnResume);
    document.addEventListener('visibilitychange', pullOnResume);
    return () => {
      unsubRtdb();
      window.removeEventListener('focus', pullOnResume);
      document.removeEventListener('visibilitychange', pullOnResume);
    };
  }, [
    techProfile?.uid,
    techProfile?.email,
    techProfile?.isAdmin,
    screenMode,
    coopRoomCode,
  ]);

  // Flush unsaved local changes immediately before tab closes / app minimizes / page navigates away
  useEffect(() => {
    const flushSave = () => {
      const uid = latestUidRef.current;
      if (!uid || hydratedUidRef.current !== uid) return;
      if (inCoopRef.current) {
        const code = coopRoomCodeRef.current;
        if (code) {
          void pushSharedRoomSave(code, latestSaveRef.current);
        }
        return;
      }
      if (!dirtyCloudSyncRef.current) return;
      if (
        cloudWriteGuardRef.current &&
        getProgressScore(latestSaveRef.current) <= 0
      ) {
        return;
      }
      const stamped: ClinicSaveState = {
        ...latestSaveRef.current,
        updatedAt: latestSaveRef.current.updatedAt || Date.now(),
      };
      dirtyCloudSyncRef.current = false;
      saveClinicProgressLocal(uid, stamped);
      void saveClinicProgressToCloud(uid, stamped);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushSave();
    };

    window.addEventListener('beforeunload', flushSave);
    window.addEventListener('pagehide', flushSave);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flushSave);
      window.removeEventListener('pagehide', flushSave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (exposeTimerRef.current) window.clearTimeout(exposeTimerRef.current);
      if (developTimerRef.current) window.clearTimeout(developTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (speechTimerRef.current) window.clearTimeout(speechTimerRef.current);
      if (cloudSyncTimerRef.current)
        window.clearTimeout(cloudSyncTimerRef.current);
      if (coopSavePushTimerRef.current)
        window.clearTimeout(coopSavePushTimerRef.current);
      if (coopSessionPushTimerRef.current)
        window.clearTimeout(coopSessionPushTimerRef.current);
      if (cashPopTimerRef.current) window.clearTimeout(cashPopTimerRef.current);
    };
  }, []);

  // Assistant Radiographer passive income loop (host-authoritative during co-op)
  const hasAssistant = save.ownedUpgrades.includes('assistant_tech');
  useEffect(() => {
    if (
      screenMode !== 'PLAYING' ||
      !hasAssistant ||
      !techProfile ||
      appUpdate.updateAvailable ||
      (coopRoomCode !== null && !coopIsHost)
    ) {
      return;
    }
    const interval = window.setInterval(() => {
      commitSaveUpdate((prev) => {
        if (prev.dayCompletedAwaitingNext) return prev;
        const fee = prev.ownedUpgrades.includes('digital_dr') ? 17 : 15;
        return {
          ...prev,
          cash: prev.cash + fee,
          totalRevenue: prev.totalRevenue + fee,
          dailyEarned: (prev.dailyEarned ?? 0) + fee,
          patientsServed: prev.patientsServed + 1,
        };
      });
    }, 7500);
    return () => window.clearInterval(interval);
  }, [
    screenMode,
    hasAssistant,
    techProfile,
    appUpdate.updateAvailable,
    commitSaveUpdate,
    coopRoomCode,
    coopIsHost,
  ]);

  const challenge100: Challenge100State =
    save.challenge100 ?? DEFAULT_CHALLENGE_100;

  // Live 1-second countdown & auto-expiration for the one-time 24h challenge
  useEffect(() => {
    if (challenge100.status !== 'ACTIVE' || !challenge100.expiresAt) return;
    const expiresAt = challenge100.expiresAt;
    const checkExpiry = () => {
      const now = Date.now();
      setChallengeNowMs(now);
      if (now >= expiresAt) {
        commitSaveUpdate((prev) => {
          const cur = prev.challenge100 ?? DEFAULT_CHALLENGE_100;
          if (cur.status !== 'ACTIVE') return prev;
          return {
            ...prev,
            challenge100: {
              ...cur,
              status: 'EXPIRED',
              rewardClaimed: false,
            },
          };
        });
        soundFx.playError();
        showToast(
          isAr
            ? 'انتهى وقت تحدي الـ 24 ساعة واختفى التحدي نهائياً.'
            : 'The 24-hour challenge timer ended and the challenge has expired.'
        );
      }
    };
    checkExpiry();
    const timer = window.setInterval(checkExpiry, 1000);
    return () => window.clearInterval(timer);
  }, [
    challenge100.status,
    challenge100.expiresAt,
    commitSaveUpdate,
    isAr,
    showToast,
  ]);

  const handleStartChallenge100 = () => {
    if (inCoopRef.current || challenge100.status !== 'AVAILABLE') return;
    const now = Date.now();
    const expiresAt = now + CHALLENGE_100_DURATION_MS;
    const nextChallenge: Challenge100State = {
      status: 'ACTIVE',
      startedAt: now,
      expiresAt,
      patientsCompleted: 0,
      rewardClaimed: false,
    };
    const nextSave: ClinicSaveState = {
      ...latestSaveRef.current,
      challenge100: nextChallenge,
      updatedAt: now,
    };
    setChallengeNowMs(now);
    setChallengePromoOpen(false);
    commitSaveUpdate((prev) => ({
      ...prev,
      challenge100: nextChallenge,
    }));
    // Flush immediately to Firebase RTDB so updates, reloads, logouts, or other devices never lose the started challenge
    const uid = latestUidRef.current;
    if (uid && hydratedUidRef.current === uid) {
      if (cloudSyncTimerRef.current) {
        window.clearTimeout(cloudSyncTimerRef.current);
        cloudSyncTimerRef.current = null;
      }
      saveClinicProgressLocal(uid, nextSave);
      void saveClinicProgressToCloud(uid, nextSave).then((res) => {
        if (res.synced && (latestSaveRef.current.updatedAt ?? 0) === now) {
          dirtyCloudSyncRef.current = false;
        }
      });
    }
    soundFx.playPurchase();
    showToast(
      isAr
        ? 'بدأ التحدي وتم حفظه على حسابك! أكمل 100 مريض خلال 24 ساعة لتحصل على $1,000.'
        : 'Challenge started & saved to your account! Complete 100 patients within 24h to earn $1,000.'
    );
  };

  // Track whether another blocking overlay is currently active so the periodic
  // center-screen challenge announcement never collides with active panels/modals
  const challengePromoBlockedRef = useRef<boolean>(false);
  challengePromoBlockedRef.current =
    pcOpen ||
    controlsModalOpen ||
    challengesModalOpen ||
    coopModalOpen ||
    coopRoomCode !== null ||
    daySummaryOpen ||
    designerPopupOpen ||
    isRepositioningJoystick ||
    appUpdate.updateAvailable ||
    isExposing ||
    isDeveloping ||
    challengePromoOpen ||
    dailyRewardModalOpen;

  // Periodic center-screen challenge reminder while the one-time challenge is AVAILABLE
  useEffect(() => {
    if (
      screenMode !== 'PLAYING' ||
      challenge100.status !== 'AVAILABLE' ||
      coopRoomCode !== null
    ) {
      setChallengePromoOpen(false);
      return;
    }

    let intervalId: number | null = null;
    const tryShowPromo = () => {
      if (!challengePromoBlockedRef.current) {
        setChallengePromoOpen(true);
      }
    };

    const firstTimeoutId = window.setTimeout(() => {
      tryShowPromo();
      intervalId = window.setInterval(tryShowPromo, 90000);
    }, 25000);

    return () => {
      window.clearTimeout(firstTimeoutId);
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, [screenMode, challenge100.status, coopRoomCode]);

  const hasWaitingRoom = save.ownedUpgrades.includes('waiting_room');
  const gelUsesRemaining = save.gelUses ?? GEL_BOTTLE_USES;
  const maxQueueSize = hasWaitingRoom ? 6 : 3;
  const currentDay = save.currentDay ?? 1;
  const dailyTargetPatients = save.dailyTargetPatients ?? (hasWaitingRoom ? 22 : 12);
  const dailyPatientsHandled = save.dailyPatientsHandled ?? 0;
  const remainingPatientsToday = Math.max(
    0,
    dailyTargetPatients - dailyPatientsHandled
  );
  const allDayPatientsDone =
    remainingPatientsToday === 0 && queue.length === 0;

  useEffect(() => {
    if (
      techLocation !== 'ROOM' ||
      pcOpen ||
      caseApproved ||
      crExposedPending ||
      allDayPatientsDone
    ) {
      setPatientMenuOpen(false);
      setRegionMenuOpen(false);
    }
  }, [
    techLocation,
    pcOpen,
    caseApproved,
    crExposedPending,
    allDayPatientsDone,
  ]);

  const hasDR = save.ownedUpgrades.includes('digital_dr');
  const hasAutoProc = save.ownedUpgrades.includes('auto_processor');
  const hasProtocolAssist = save.ownedUpgrades.includes('protocol_assist');
  const hasLeadShield = save.ownedUpgrades.includes('lead_shield');
  const hasDosimeter = save.ownedUpgrades.includes('dosimeter_badge');
  const hasTubeCooler = save.ownedUpgrades.includes('tube_cooler');
  const hasLaserCollimator = save.ownedUpgrades.includes('collimator_laser');
  const hasCT = save.ownedUpgrades.includes('ct_scanner');
  const hasMRI = save.ownedUpgrades.includes('mri_suite');

  // Keep queue topped up ONLY up to today's remaining daily quota (strictly alternating X-Ray <-> Ultrasound; host-authoritative in co-op)
  useEffect(() => {
    if (coopRoomCode !== null && !coopIsHost) {
      return;
    }
    if (save.dayCompletedAwaitingNext) {
      if (queue.length > 0) setQueue([]);
      return;
    }
    const desiredQueueSize = Math.min(maxQueueSize, remainingPatientsToday);
    if (queue.length < desiredQueueSize) {
      const needed = desiredQueueSize - queue.length;
      setQueue((prev) => {
        const nextList = [...prev];
        for (let i = 0; i < needed; i++) {
          const lastPatient = nextList[nextList.length - 1];
          if (lastPatient) {
            const lastWasUs =
              getExamById(lastPatient.examId).modality === 'ULTRASOUND';
            if (lastWasUs) {
              nextList.push(
                generatePatient(save.ownedUpgrades, {modalityGroup: 'RADIOLOGY'})
              );
            } else {
              const lastUs = [...nextList]
                .reverse()
                .find((p) => getExamById(p.examId).modality === 'ULTRASOUND');
              const lastIdx = lastUs
                ? ULTRASOUND_EXAM_IDS.indexOf(
                    lastUs.examId as (typeof ULTRASOUND_EXAM_IDS)[number]
                  )
                : -1;
              const usExamId =
                lastIdx >= 0
                  ? ULTRASOUND_EXAM_IDS[
                      (lastIdx + 1) % ULTRASOUND_EXAM_IDS.length
                    ]
                  : ULTRASOUND_EXAM_IDS[
                      Math.floor(dailyPatientsHandled / 2) %
                        ULTRASOUND_EXAM_IDS.length
                    ];
              nextList.push(
                generatePatient(save.ownedUpgrades, {forcedExamId: usExamId})
              );
            }
          } else {
            nextList.push(
              generateAlternatingPatient(
                save.ownedUpgrades,
                dailyPatientsHandled + nextList.length
              )
            );
          }
        }
        return nextList;
      });
    }
  }, [
    queue.length,
    maxQueueSize,
    remainingPatientsToday,
    dailyPatientsHandled,
    save.ownedUpgrades,
    save.dayCompletedAwaitingNext,
    coopRoomCode,
    coopIsHost,
  ]);

  const activePatient = useMemo(() => {
    if (queue.length === 0) return null;
    return queue.find((p) => p.id === activePatientId) || queue[0];
  }, [queue, activePatientId]);

  const requestedExam = useMemo(
    () =>
      activePatient
        ? getExamById(activePatient.examId)
        : getExamById('chest_pa'),
    [activePatient]
  );

  const effectiveRanges = useMemo(
    () => getEffectiveExamRanges(requestedExam, activePatient?.age),
    [requestedExam, activePatient?.age]
  );
  const isChildPatient = isPediatricPatientAge(activePatient?.age);

  const currentRank = getClinicRank(save.totalRevenue);
  const rankTitle =
    RANK_TITLES_I18N[lang][currentRank.id] || currentRank.titleAr;
  const isChestExam = requestedExam.region === 'chest';
  const effectiveBreathHeld = isChestExam && breathHeld;
  const isUltrasoundExam = requestedExam.modality === 'ULTRASOUND';
  const isBoreScan =
    requestedExam.modality === 'CT' || requestedExam.modality === 'MRI';
  const isErect = selectedPosture.startsWith('ERECT_');
  const requiredCassetteSlot: CassetteState = isErect
    ? 'WALL_BUCKY'
    : 'TABLE_BUCKY';
  const cassetteReady =
    hasDR || isBoreScan || isUltrasoundExam || cassetteState === requiredCassetteSlot;

  const xrayCenterMetrics = useMemo(
    () => getXrayCenterMetrics(xrayCenterOffset, hasLaserCollimator),
    [xrayCenterOffset, hasLaserCollimator]
  );
  const recommendedSidCm = getRecommendedSidCm(requestedExam, selectedPosture);

  useEffect(() => {
    const pid = activePatient?.id ?? null;
    if (!pid || prevXrayPatientIdRef.current === pid) return;
    prevXrayPatientIdRef.current = pid;
    if (requestedExam.modality === 'XRAY') {
      setXrayCenterOffset(getInitialXrayCenterOffset(pid));
      setSelectedSidCm(100);
    } else {
      setXrayCenterOffset({long: 0, trans: 0});
      setSelectedSidCm(100);
    }
  }, [activePatient?.id, requestedExam.modality]);

  const deriveProjectionFromState = (
    posture: PatientPosture,
    region: BodyRegion,
    modality: Modality
  ): ProjectionType => {
    if (modality === 'ULTRASOUND') return 'SONOGRAM';
    if (modality === 'CT') return 'AXIAL';
    if (modality === 'MRI') return 'SAGITTAL';
    if (posture === 'ERECT_PA' || posture === 'PRONE') return 'PA';
    if (posture === 'ERECT_AP') return 'AP';
    if (
      posture === 'ERECT_LEFT_LAT' ||
      posture === 'ERECT_RIGHT_LAT' ||
      posture === 'TABLE_LEFT_LAT' ||
      posture === 'TABLE_RIGHT_LAT'
    ) {
      return 'LATERAL';
    }
    if (
      posture === 'ERECT_RAO' ||
      posture === 'ERECT_LAO' ||
      posture === 'TABLE_RPO' ||
      posture === 'TABLE_LPO'
    ) {
      return 'OBLIQUE';
    }
    return region === 'hand' ||
      region === 'wrist' ||
      region === 'facial_bones'
      ? 'PA'
      : 'AP';
  };

  const registerPatientMovement = () => {
    moveCountRef.current += 1;
    if (moveCountRef.current === 3) {
      triggerPatientSpeech(
        'هل أنت مدرك ما تفعل؟ دوّختني من كثرة التحريك!',
        'Do you know what you are doing? You are making me dizzy moving me so much!'
      );
    } else if (moveCountRef.current >= 5 && moveCountRef.current % 2 === 1) {
      triggerPatientSpeech(
        'رجاءً استقر على وضعية واحدة، تعبت من الحركة!',
        'Please pick one posture, I am getting tired of moving!'
      );
    }
  };

  const handleAuthenticated = (result: AuthResult) => {
    const adminUser = Boolean(result.isAdmin || isAdminEmail(result.user.email));
    const profile: TechProfile = {
      uid: result.user.uid,
      name:
        result.user.displayName ||
        result.user.email?.split('@')[0] ||
        (adminUser ? 'Admin' : 'Radiographer'),
      email: result.user.email || '',
      isAdmin: adminUser,
    };

    if (adminUser) {
      hydratedUidRef.current = profile.uid;
      dirtyCloudSyncRef.current = false;
      suppressNextCloudWriteRef.current = true;
      cloudWriteGuardRef.current = true;
      setTechProfile(profile);
      setAuthChecking(false);
      setScreenMode('ADMIN');
      return;
    }
    cloudWriteGuardRef.current =
      !result.cloudReachable && result.saveState === null;
    if (result.permissionDenied && !cloudPermWarnedRef.current) {
      cloudPermWarnedRef.current = true;
      showToast(
        isAr
          ? 'تنبيه: قواعد Firebase تمنع الوصول للحفظ السحابي — راجع قواعد قاعدة البيانات.'
          : 'Warning: Firebase rules blocked cloud sync — check database rules.'
      );
    }

    const baseRestored = sanitizeSaveState(result.saveState, profile.uid);
    const {save: restored, changed: grantApplied} = applyAccountCashGrants(
      profile.email,
      baseRestored
    );
    hydratedUidRef.current = profile.uid;
    dirtyCloudSyncRef.current = grantApplied;
    suppressNextCloudWriteRef.current = true;
    latestSaveRef.current = restored;
    setTechProfile(profile);
    setSave(restored);
    saveClinicProgressLocal(profile.uid, restored);
    const storedSkin = readStoredPlayerSkin(profile.uid);
    if (restored.playerSkin) {
      const cleanSkin = sanitizePlayerSkin(restored.playerSkin);
      setPlayerSkin(cleanSkin);
      setSkinConfirmed(true);
      writeStoredPlayerSkin(profile.uid, cleanSkin, true);
    } else {
      setPlayerSkin(storedSkin.skin);
      setSkinConfirmed(storedSkin.confirmed);
    }
    if (grantApplied && !cloudWriteGuardRef.current) {
      const grantStamp = restored.updatedAt ?? 0;
      void saveClinicProgressToCloud(profile.uid, restored).then((res) => {
        if (
          res.synced &&
          (latestSaveRef.current.updatedAt ?? 0) === grantStamp
        ) {
          dirtyCloudSyncRef.current = false;
        }
      });
    }
    const maxCap = restored.ownedUpgrades.includes('waiting_room') ? 6 : 3;
    if (restored.dayCompletedAwaitingNext && restored.dayHistory?.length) {
      setQueue([]);
      setActiveDaySummary(restored.dayHistory[0]);
      setDaySummaryOpen(true);
    } else {
      setQueue(
        buildDayInitialQueue(
          restored.ownedUpgrades,
          restored.dailyTargetPatients ?? 12,
          restored.dailyPatientsHandled ?? 0,
          maxCap
        )
      );
      setDaySummaryOpen(false);
    }
    setAuthChecking(false);
    setScreenMode('PLAYING');
  };

  const flushProgressBeforeNavigation = useCallback(async () => {
    if (cloudSyncTimerRef.current) {
      window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
    }
    const uid = latestUidRef.current;
    if (!uid || isAdminEmail(techProfile?.email) || hydratedUidRef.current !== uid) return;

    if (inCoopRef.current) {
      const code = coopRoomCodeRef.current;
      if (code) {
        await Promise.race([
          leaveSharedRoom(code, uid, coopIsHostRef.current),
          new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
        ]);
      }
      if (soloBackupRef.current) {
        const soloSave = soloBackupRef.current.save;
        saveClinicProgressLocal(uid, soloSave);
        if (!cloudWriteGuardRef.current || getProgressScore(soloSave) > 0) {
          await Promise.race([
            saveClinicProgressToCloud(uid, soloSave),
            new Promise<void>((resolve) => window.setTimeout(resolve, 2000)),
          ]);
        }
      }
      return;
    }

    const cur = latestSaveRef.current;
    const stamped: ClinicSaveState = {
      ...cur,
      updatedAt: dirtyCloudSyncRef.current ? Date.now() : cur.updatedAt || Date.now(),
    };
    saveClinicProgressLocal(uid, stamped);
    const shouldPush =
      (dirtyCloudSyncRef.current ||
        (stamped.challenge100 && stamped.challenge100.status !== 'AVAILABLE') ||
        (stamped.dailyLastClaimTimestamp && stamped.dailyLastClaimTimestamp > 0)) &&
      (!cloudWriteGuardRef.current || getProgressScore(stamped) > 0);
    if (shouldPush) {
      await Promise.race([
        saveClinicProgressToCloud(uid, stamped),
        new Promise<void>((resolve) => window.setTimeout(resolve, 2500)),
      ]);
      dirtyCloudSyncRef.current = false;
    }
  }, [techProfile?.email]);

  beforeAutoUpdateRef.current = flushProgressBeforeNavigation;

  const handleApplyAppUpdate = useCallback(async () => {
    await flushProgressBeforeNavigation();
    await appUpdate.applyUpdate(true);
  }, [flushProgressBeforeNavigation, appUpdate]);

  const handleLogout = async () => {
    await flushProgressBeforeNavigation();
    inCoopRef.current = false;
    coopRoomCodeRef.current = null;
    coopIsHostRef.current = false;
    soloBackupRef.current = null;
    setCoopRoomCode(null);
    setCoopIsHost(false);
    setCoopModalOpen(false);
    setRemotePlayers([]);
    dirtyCloudSyncRef.current = false;
    hydratedUidRef.current = null;
    cloudWriteGuardRef.current = false;
    await logoutTechAccount();
    setTechProfile(null);
    setDesignerPopupOpen(false);
    setDaySummaryOpen(false);
    setChallengesModalOpen(false);
    setDailyRewardModalOpen(false);
    const freshSave: ClinicSaveState = {
      ...INITIAL_SAVE,
      dailyTargetPatients: rollDailyTargetPatients([]),
      challenge100: {...DEFAULT_CHALLENGE_100},
    };
    latestSaveRef.current = freshSave;
    setSave(freshSave);
    setScreenMode('AUTH');
  };

  // =========================================================================
  // ONLINE CO-OP SHARED CLINIC & MANDATORY 3D PLAYER SKIN SYSTEM
  // =========================================================================

  const buildFreshSharedSave = useCallback((): ClinicSaveState => {
    return {
      ...INITIAL_SAVE,
      cash: 0,
      totalRevenue: 0,
      films: 20,
      gelUses: GEL_BOTTLE_USES,
      cartonsBought: 0,
      patientsServed: 0,
      retakesCount: 0,
      filmDebt: 0,
      ownedUpgrades: [],
      completedCases: [],
      soundEnabled: latestSaveRef.current.soundEnabled,
      currentDay: 1,
      dailyTargetPatients: rollDailyTargetPatients([]),
      dailyPatientsHandled: 0,
      dailyEarned: 0,
      dailySpentPurchases: 0,
      dailySpentExpenses: 0,
      dailyRetakes: 0,
      dailyFilmsUsed: 0,
      dayCompletedAwaitingNext: false,
      dayHistory: [],
      challenge100: {...DEFAULT_CHALLENGE_100},
      dailyLastClaimTimestamp: 0,
      appliedGrants: [],
      updatedAt: Date.now(),
    };
  }, []);

  const buildInitialSharedSession = useCallback(
    (
      initialQueue: PatientCase[],
      uid: string,
      name: string
    ): SharedRoomSessionState => {
      const firstId = initialQueue[0]?.id ?? null;
      return {
        queue: initialQueue,
        activePatientId: firstId,
        selectedRegion: 'chest',
        selectedSide: 'NONE',
        selectedPosture: 'ERECT_PA',
        selectedProjection: 'PA',
        kvp: 115,
        mas: 2.5,
        shieldUsed: false,
        breathHeld: false,
        xrayCenterOffset: getInitialXrayCenterOffset(firstId ?? 'coop-init'),
        selectedSidCm: 100,
        doorClosed: false,
        ctDoorOpen: false,
        mriDoorOpen: false,
        usDoorOpen: false,
        cassetteState: 'RACK',
        crExposedPending: false,
        usTargetRegion: 'kidney',
        usProbeType: 'LINEAR',
        usGelApplied: false,
        usProbePlaced: false,
        usProbePos: {x: 0.0, y: -0.15},
        usFrequencyMhz: 5.5,
        usDepthCm: 10,
        caseApproved: false,
        currentEvaluation: null,
        capturedPosture: null,
        capturedProjection: null,
        capturedSide: null,
        updatedByUid: uid,
        updatedByName: name,
        updatedAt: Date.now(),
      };
    },
    []
  );

  const applySharedSessionToLocal = useCallback(
    (session: SharedRoomSessionState) => {
      applyingRemoteCoopRef.current = true;
      const incomingQueue = Array.isArray(session.queue) ? session.queue : [];
      setQueue(incomingQueue);
      setActivePatientId(session.activePatientId ?? incomingQueue[0]?.id ?? null);
      if (session.selectedRegion) setSelectedRegion(session.selectedRegion);
      if (session.selectedSide) setSelectedSide(session.selectedSide);
      if (session.selectedPosture) setSelectedPosture(session.selectedPosture);
      if (session.selectedProjection)
        setSelectedProjection(session.selectedProjection);
      if (typeof session.kvp === 'number') setKvp(session.kvp);
      if (typeof session.mas === 'number') setMas(session.mas);
      setShieldUsed(Boolean(session.shieldUsed));
      setBreathHeld(Boolean(session.breathHeld));
      if (session.xrayCenterOffset) {
        setXrayCenterOffset(session.xrayCenterOffset);
      }
      if (session.selectedSidCm) setSelectedSidCm(session.selectedSidCm);
      setDoorClosed(Boolean(session.doorClosed));
      setCtDoorOpen(Boolean(session.ctDoorOpen));
      setMriDoorOpen(Boolean(session.mriDoorOpen));
      setUsDoorOpen(Boolean(session.usDoorOpen));
      if (session.cassetteState) setCassetteState(session.cassetteState);
      setCrExposedPending(Boolean(session.crExposedPending));
      if (session.usTargetRegion) setUsTargetRegion(session.usTargetRegion);
      if (session.usProbeType) setUsProbeType(session.usProbeType);
      setUsGelApplied(Boolean(session.usGelApplied));
      setUsProbePlaced(Boolean(session.usProbePlaced));
      if (session.usProbePos) setUsProbePos(session.usProbePos);
      if (typeof session.usFrequencyMhz === 'number')
        setUsFrequencyMhz(session.usFrequencyMhz);
      if (typeof session.usDepthCm === 'number') setUsDepthCm(session.usDepthCm);
      setCaseApproved(Boolean(session.caseApproved));
      setCurrentEvaluation(session.currentEvaluation ?? null);
      setCapturedPosture(session.capturedPosture ?? null);
      setCapturedProjection(session.capturedProjection ?? null);
      setCapturedSide(session.capturedSide ?? null);
      window.setTimeout(() => {
        applyingRemoteCoopRef.current = false;
      }, 90);
    },
    []
  );

  const handleSavePlayerSkin = useCallback(
    (skin: PlayerSkinConfig) => {
      const clean = sanitizePlayerSkin(skin);
      setPlayerSkin(clean);
      setSkinConfirmed(true);
      const uid = latestUidRef.current;
      writeStoredPlayerSkin(uid, clean, true);

      if (!uid || isAdminEmail(techProfile?.email)) return;

      if (inCoopRef.current) {
        if (coopRoomCodeRef.current) {
          pushSharedPlayerSkin(coopRoomCodeRef.current, uid, clean);
        }
        if (soloBackupRef.current) {
          const updatedSolo: ClinicSaveState = {
            ...soloBackupRef.current.save,
            playerSkin: clean,
            updatedAt: Date.now(),
          };
          soloBackupRef.current = {
            ...soloBackupRef.current,
            save: updatedSolo,
          };
          saveClinicProgressLocal(uid, updatedSolo);
          void saveClinicProgressToCloud(uid, updatedSolo);
        }
      } else {
        commitSaveUpdate((prev) => ({
          ...prev,
          playerSkin: clean,
        }));
      }
      soundFx.playPurchase();
    },
    [commitSaveUpdate, techProfile?.email]
  );

  const handleExitCoopClinic = useCallback(
    async (reasonMsg?: string) => {
      const code = coopRoomCodeRef.current;
      const uid = latestUidRef.current;
      const wasHost = coopIsHostRef.current;

      if (coopSavePushTimerRef.current) {
        window.clearTimeout(coopSavePushTimerRef.current);
        coopSavePushTimerRef.current = null;
      }
      if (coopSessionPushTimerRef.current) {
        window.clearTimeout(coopSessionPushTimerRef.current);
        coopSessionPushTimerRef.current = null;
      }

      inCoopRef.current = false;
      coopRoomCodeRef.current = null;
      coopIsHostRef.current = false;
      prevPartnerUidsRef.current = [];
      lastHandledCoopShoveIdRef.current = '';
      setCoopRoomCode(null);
      setCoopIsHost(false);
      setRemotePlayers([]);
      setIncomingCoopShove(null);
      setCoopError(null);
      setCoopPermDenied(false);

      if (code && uid) {
        await leaveSharedRoom(code, uid, wasHost);
      }

      const backup = soloBackupRef.current;
      soloBackupRef.current = null;
      if (backup) {
        suppressNextCloudWriteRef.current = true;
        latestSaveRef.current = backup.save;
        setSave(backup.save);
        setQueue(backup.queue);
        setActivePatientId(backup.activePatientId);
      }

      setPcOpen(false);
      setDaySummaryOpen(false);
      setActiveDaySummary(null);
      setCurrentEvaluation(null);
      setCapturedPosture(null);
      setCapturedProjection(null);
      setCapturedSide(null);
      pendingCrEvalRef.current = null;
      setCrExposedPending(false);
      setCaseApproved(false);
      setCassetteState('RACK');
      setDoorClosed(false);
      setUsDoorOpen(false);
      setUsConsoleOpen(false);
      setTechLocation('ROOM');
      setCoopModalOpen(false);

      soundFx.playPurchase();
      showToast(
        reasonMsg ||
          (isArRef.current
            ? 'عدت إلى عيادتك الفردية بنجاح واستعدت جميع أموالك وتقدمك الطبيعي!'
            : 'Returned to your solo clinic with all personal cash and progress restored!')
      );
    },
    [showToast]
  );

  const enterSharedClinicSession = useCallback(
    (params: {
      code: string;
      isHost: boolean;
      soloSnapshot: ClinicSaveState;
      sharedSave: ClinicSaveState;
      sharedSession: SharedRoomSessionState | null;
      playersMap?: Record<string, RemotePlayerPresence>;
    }) => {
      if (cloudSyncTimerRef.current) {
        window.clearTimeout(cloudSyncTimerRef.current);
        cloudSyncTimerRef.current = null;
      }
      if (!soloBackupRef.current) {
        soloBackupRef.current = {
          save: params.soloSnapshot,
          queue,
          activePatientId,
        };
      } else {
        soloBackupRef.current = {
          ...soloBackupRef.current,
          save: params.soloSnapshot,
        };
      }

      inCoopRef.current = true;
      coopRoomCodeRef.current = params.code;
      coopIsHostRef.current = params.isHost;
      lastRemoteSaveUpdatedAtRef.current = params.sharedSave.updatedAt ?? 0;
      lastRemoteSessionUpdatedAtRef.current =
        params.sharedSession?.updatedAt ?? 0;
      applyingRemoteCoopRef.current = true;

      latestSaveRef.current = params.sharedSave;
      setSave(params.sharedSave);

      if (params.sharedSession) {
        applySharedSessionToLocal(params.sharedSession);
      } else {
        const freshQueue = buildDayInitialQueue(
          params.sharedSave.ownedUpgrades,
          params.sharedSave.dailyTargetPatients ?? 12,
          params.sharedSave.dailyPatientsHandled ?? 0,
          3
        );
        setQueue(freshQueue);
        setActivePatientId(freshQueue[0]?.id ?? null);
        setCurrentEvaluation(null);
        setCaseApproved(false);
        setCrExposedPending(false);
        setCassetteState('RACK');
        setDoorClosed(false);
        setUsDoorOpen(false);
        window.setTimeout(() => {
          applyingRemoteCoopRef.current = false;
        }, 90);
      }

      const myUid = latestUidRef.current;
      const others = Object.values(params.playersMap || {}).filter(
        (p) => p && p.uid && p.uid !== myUid && p.online
      );
      prevPartnerUidsRef.current = others.map((p) => p.uid);
      const existingShoveId =
        others.find((p) => p.lastShove?.targetUid === myUid)?.lastShove?.id ??
        '';
      lastHandledCoopShoveIdRef.current = existingShoveId;
      setIncomingCoopShove(null);
      setRemotePlayers(others);

      setPcOpen(false);
      setDaySummaryOpen(false);
      setActiveDaySummary(null);
      setChallengesModalOpen(false);
      setDailyRewardModalOpen(false);
      setTechLocation('ROOM');
      setCoopError(null);
      setCoopPermDenied(false);
      setCoopRoomCode(params.code);
      setCoopIsHost(params.isHost);
      setCoopModalOpen(false);
    },
    [activePatientId, applySharedSessionToLocal, queue]
  );

  const mapCoopErrorText = useCallback(
    (errorCode?: string): string => {
      switch (errorCode) {
        case 'INVALID_CODE':
          return isAr
            ? 'كود العيادة غير صالح — تأكد من كتابة الرمز المكون من 6 أحرف وأرقام.'
            : 'Invalid clinic code — enter the 6-character room code.';
        case 'NOT_FOUND':
          return isAr
            ? 'لم يتم العثور على عيادة بهذا الكود — تأكد من الكود من صديقك.'
            : 'No shared clinic found with that code — double-check with your friend.';
        case 'HOST_OFFLINE':
          return isAr
            ? 'صاحب العيادة غير فاتح للعيادة المشتركة حالياً — اطلب منه فتحها أولاً ثم حاول الدخول.'
            : 'The clinic owner is not currently inside their shared clinic — ask them to open it first.';
        case 'ROOM_FULL':
          return isAr
            ? 'العيادة المشتركة ممتلئة حالياً (الحد الأقصى لاعبان).'
            : 'This shared clinic is full right now (max 2 players).';
        case 'PERMISSION_DENIED':
          return isAr
            ? 'قواعد Firebase تمنع الوصول للغرف المشتركة (sharedRooms) حالياً — انسخ القواعد أسفله وأضفها في Firebase Realtime Database Rules.'
            : 'Firebase Realtime Database rules currently block sharedRooms — copy the rules below into Firebase Rules.';
        default:
          return isAr
            ? 'تعذر الاتصال بالخادم الآن — تحقق من الإنترنت وحاول مجدداً.'
            : 'Could not reach the multiplayer server — check your connection and retry.';
      }
    },
    [isAr]
  );

  const handleBuyPrivateClinic = useCallback(
    async (skin: PlayerSkinConfig) => {
      if (!techProfile || coopBusy) return;
      const cleanSkin = sanitizePlayerSkin(skin);
      const currentSolo =
        inCoopRef.current && soloBackupRef.current
          ? soloBackupRef.current.save
          : latestSaveRef.current;

      if (currentSolo.cash < SHARED_CLINIC_PRICE) {
        soundFx.playError();
        setCoopError(
          isAr
            ? `تحتاج إلى $${SHARED_CLINIC_PRICE.toLocaleString('en-US')} في رصيدك الفردي لشراء عيادة مشتركة خاصة.`
            : `You need $${SHARED_CLINIC_PRICE.toLocaleString('en-US')} in solo cash to buy a private shared clinic.`
        );
        return;
      }

      setCoopBusy(true);
      setCoopError(null);
      setCoopPermDenied(false);

      const newCode = currentSolo.ownedRoomCode || generateSharedRoomCode();
      const freshSave = buildFreshSharedSave();
      const freshQueue = buildDayInitialQueue(
        [],
        freshSave.dailyTargetPatients ?? 12,
        0,
        3
      );
      const freshSession = buildInitialSharedSession(
        freshQueue,
        techProfile.uid,
        techProfile.name
      );

      const res = await openHostSharedRoom({
        roomCode: newCode,
        hostUid: techProfile.uid,
        hostName: techProfile.name,
        skin: cleanSkin,
        initialSave: freshSave,
        initialSession: freshSession,
      });

      setCoopBusy(false);

      if (!res.ok) {
        soundFx.playError();
        setCoopPermDenied(res.errorCode === 'PERMISSION_DENIED');
        setCoopError(mapCoopErrorText(res.errorCode));
        return;
      }

      // Deduct $10,000 from SOLO cash & save permanent room code + skin directly to solo save
      const updatedSolo: ClinicSaveState = {
        ...currentSolo,
        cash: Math.max(0, currentSolo.cash - SHARED_CLINIC_PRICE),
        ownedRoomCode: newCode,
        playerSkin: cleanSkin,
        updatedAt: Date.now(),
      };
      setPlayerSkin(cleanSkin);
      setSkinConfirmed(true);
      writeStoredPlayerSkin(techProfile.uid, cleanSkin, true);
      saveClinicProgressLocal(techProfile.uid, updatedSolo);
      void saveClinicProgressToCloud(techProfile.uid, updatedSolo);

      enterSharedClinicSession({
        code: newCode,
        isHost: true,
        soloSnapshot: updatedSolo,
        sharedSave: freshSave,
        sharedSession: freshSession,
        playersMap: res.players,
      });

      soundFx.playCashEarned();
      showToast(
        isAr
          ? `مبروك! اشتريت عيادتك المشتركة — كود الغرفة: ${newCode} (أعطه لصديقك للدخول معك!)`
          : `Private clinic purchased! Share room code ${newCode} with your friend to join!`
      );
    },
    [
      buildFreshSharedSave,
      buildInitialSharedSession,
      coopBusy,
      enterSharedClinicSession,
      isAr,
      mapCoopErrorText,
      showToast,
      techProfile,
    ]
  );

  const handleOpenOwnedClinic = useCallback(
    async (skin: PlayerSkinConfig) => {
      if (!techProfile || coopBusy) return;
      const cleanSkin = sanitizePlayerSkin(skin);
      const currentSolo =
        inCoopRef.current && soloBackupRef.current
          ? soloBackupRef.current.save
          : latestSaveRef.current;
      const ownedCode = currentSolo.ownedRoomCode;
      if (!ownedCode) return;

      setCoopBusy(true);
      setCoopError(null);
      setCoopPermDenied(false);

      const updatedSolo: ClinicSaveState = {
        ...currentSolo,
        playerSkin: cleanSkin,
        updatedAt: Date.now(),
      };
      setPlayerSkin(cleanSkin);
      setSkinConfirmed(true);
      writeStoredPlayerSkin(techProfile.uid, cleanSkin, true);
      saveClinicProgressLocal(techProfile.uid, updatedSolo);
      void saveClinicProgressToCloud(techProfile.uid, updatedSolo);

      const freshSave = buildFreshSharedSave();
      const freshQueue = buildDayInitialQueue(
        [],
        freshSave.dailyTargetPatients ?? 12,
        0,
        3
      );
      const freshSession = buildInitialSharedSession(
        freshQueue,
        techProfile.uid,
        techProfile.name
      );

      const res = await openHostSharedRoom({
        roomCode: ownedCode,
        hostUid: techProfile.uid,
        hostName: techProfile.name,
        skin: cleanSkin,
        initialSave: freshSave,
        initialSession: freshSession,
      });

      setCoopBusy(false);

      if (!res.ok) {
        soundFx.playError();
        setCoopPermDenied(res.errorCode === 'PERMISSION_DENIED');
        setCoopError(mapCoopErrorText(res.errorCode));
        return;
      }

      enterSharedClinicSession({
        code: ownedCode,
        isHost: true,
        soloSnapshot: updatedSolo,
        sharedSave: freshSave,
        sharedSession: freshSession,
        playersMap: res.players,
      });

      soundFx.playPurchase();
      showToast(
        isAr
          ? `تم فتح عيادتك المشتركة (${ownedCode}) من الصفر! بانتظار انضمام صديقك...`
          : `Shared clinic ${ownedCode} opened from $0! Waiting for your friend to join...`
      );
    },
    [
      buildFreshSharedSave,
      buildInitialSharedSession,
      coopBusy,
      enterSharedClinicSession,
      isAr,
      mapCoopErrorText,
      showToast,
      techProfile,
    ]
  );

  const handleJoinFriendClinic = useCallback(
    async (rawCode: string, skin: PlayerSkinConfig) => {
      if (!techProfile || coopBusy) return;
      const code = normalizeRoomCode(rawCode);
      if (code.length < 4) {
        setCoopError(mapCoopErrorText('INVALID_CODE'));
        return;
      }

      const cleanSkin = sanitizePlayerSkin(skin);
      const currentSolo =
        inCoopRef.current && soloBackupRef.current
          ? soloBackupRef.current.save
          : latestSaveRef.current;

      setCoopBusy(true);
      setCoopError(null);
      setCoopPermDenied(false);

      const updatedSolo: ClinicSaveState = {
        ...currentSolo,
        playerSkin: cleanSkin,
        updatedAt: Date.now(),
      };
      setPlayerSkin(cleanSkin);
      setSkinConfirmed(true);
      writeStoredPlayerSkin(techProfile.uid, cleanSkin, true);
      saveClinicProgressLocal(techProfile.uid, updatedSolo);
      void saveClinicProgressToCloud(techProfile.uid, updatedSolo);

      const res = await joinFriendSharedRoom({
        roomCode: code,
        uid: techProfile.uid,
        name: techProfile.name,
        skin: cleanSkin,
      });

      setCoopBusy(false);

      if (!res.ok || !res.meta) {
        soundFx.playError();
        setCoopPermDenied(res.errorCode === 'PERMISSION_DENIED');
        setCoopError(mapCoopErrorText(res.errorCode));
        return;
      }

      const sharedSave = res.save
        ? sanitizeSaveState(res.save, null)
        : buildFreshSharedSave();

      enterSharedClinicSession({
        code: res.meta.code,
        isHost: res.meta.hostUid === techProfile.uid,
        soloSnapshot: updatedSolo,
        sharedSave,
        sharedSession: res.session ?? null,
        playersMap: res.players,
      });

      soundFx.playCashEarned();
      showToast(
        isAr
          ? `تم الدخول إلى عيادة ${res.meta.hostName} المشتركة (${res.meta.code}) — اعملوا معاً!`
          : `Joined ${res.meta.hostName}'s shared clinic (${res.meta.code}) — work together!`
      );
    },
    [
      buildFreshSharedSave,
      coopBusy,
      enterSharedClinicSession,
      isAr,
      mapCoopErrorText,
      showToast,
      techProfile,
    ]
  );

  const handleLocalTransformChange = useCallback(
    (
      x: number,
      y: number,
      z: number,
      yaw: number,
      pitch: number,
      moving: boolean
    ) => {
      localTransformRef.current = {x, y, z, yaw, pitch};
      const code = coopRoomCodeRef.current;
      const uid = latestUidRef.current;
      if (!code || !uid) return;
      pushSharedPlayerTransform(code, uid, {
        x,
        y,
        z,
        yaw,
        pitch,
        location: techLocationRef.current,
        moving,
      });
    },
    []
  );

  const handleShovePartner = useCallback(
    (targetUid: string, dx: number, dz: number, tooFar?: boolean) => {
      if (tooFar) {
        soundFx.playError();
        showToast(
          isAr
            ? 'اقترب قليلاً من صديقك لضربه!'
            : 'Move a bit closer to hit your partner!'
        );
        return;
      }
      const code = coopRoomCodeRef.current;
      const uid = latestUidRef.current;
      if (!code || !uid) return;
      const now = getServerNowMs();
      const shoveId = `${uid}_${now}_${Math.random().toString(36).slice(2, 6)}`;
      soundFx.playSlapPush();
      pushSharedPlayerShove(code, uid, {
        id: shoveId,
        targetUid,
        dx,
        dz,
        ts: now,
      });
      const partner = remotePlayers.find((p) => p.uid === targetUid);
      const partnerName = partner?.name || (isAr ? 'صديقك' : 'your partner');
      showToast(
        isAr
          ? `قمت بضرب ${partnerName} ودفعه مسافة قليلة!`
          : `You hit ${partnerName} and pushed them back slightly!`
      );
    },
    [isAr, remotePlayers, showToast]
  );

  // Real-time Firebase RTDB listener for active shared clinic room
  useEffect(() => {
    const uid = techProfile?.uid;
    if (!coopRoomCode || !uid) return;

    const unsub = subscribeToSharedRoom(coopRoomCode, {
      onMeta: (meta) => {
        if (!coopIsHostRef.current && (!meta || !meta.isOpen)) {
          void handleExitCoopClinic(
            isArRef.current
              ? 'أغلق صاحب العيادة الغرفة المشتركة — تمت إعادتك لعيادتك الفردية بأموالك الطبيعية.'
              : 'The host closed the shared clinic — you were returned to your solo clinic.'
          );
        }
      },
      onPlayers: (playersMap) => {
        const others = Object.values(playersMap || {}).filter(
          (p) => p && p.uid && p.uid !== uid && p.online
        );
        const nextIds = others.map((p) => p.uid);
        const prevIds = prevPartnerUidsRef.current;
        for (const p of others) {
          if (!prevIds.includes(p.uid)) {
            soundFx.playPurchase();
            showToastRef.current(
              isArRef.current
                ? `انضم ${p.name} إلى العيادة المشتركة!`
                : `${p.name} joined the shared clinic!`
            );
          }
          if (
            p.lastShove &&
            p.lastShove.targetUid === uid &&
            p.lastShove.id &&
            p.lastShove.id !== lastHandledCoopShoveIdRef.current &&
            Math.abs(getServerNowMs() - p.lastShove.ts) < 20_000
          ) {
            lastHandledCoopShoveIdRef.current = p.lastShove.id;
            setIncomingCoopShove({
              id: p.lastShove.id,
              dx: p.lastShove.dx,
              dz: p.lastShove.dz,
              attackerName: p.name,
            });
            soundFx.playSlapPush();
            showToastRef.current(
              isArRef.current
                ? `${p.name} قام بضربك ودفعك قليلاً!`
                : `${p.name} hit and pushed you back slightly!`
            );
          }
        }
        if (prevIds.length > 0 && nextIds.length === 0) {
          showToastRef.current(
            isArRef.current
              ? 'غادر صديقك العيادة المشتركة.'
              : 'Your partner left the shared clinic.'
          );
        }
        prevPartnerUidsRef.current = nextIds;
        setRemotePlayers(others);
      },
      onSave: (remoteSave) => {
        if (!remoteSave) return;
        const remoteStamp = remoteSave.updatedAt ?? 0;
        const localStamp = latestSaveRef.current.updatedAt ?? 0;
        if (
          remoteStamp <= lastRemoteSaveUpdatedAtRef.current ||
          remoteStamp <= localStamp
        ) {
          return;
        }
        lastRemoteSaveUpdatedAtRef.current = remoteStamp;
        applyingRemoteCoopRef.current = true;
        const cleanShared = sanitizeSaveState(remoteSave, null);
        cleanShared.soundEnabled = latestSaveRef.current.soundEnabled;
        latestSaveRef.current = cleanShared;
        setSave(cleanShared);
        if (
          cleanShared.dayCompletedAwaitingNext &&
          cleanShared.dayHistory?.length
        ) {
          setActiveDaySummary(cleanShared.dayHistory[0]);
          setDaySummaryOpen(true);
        } else if (!cleanShared.dayCompletedAwaitingNext) {
          setDaySummaryOpen(false);
        }
        window.setTimeout(() => {
          applyingRemoteCoopRef.current = false;
        }, 80);
      },
      onSession: (remoteSession) => {
        if (!remoteSession) return;
        if (remoteSession.updatedByUid === uid) return;
        const remoteStamp = remoteSession.updatedAt ?? 0;
        if (remoteStamp <= lastRemoteSessionUpdatedAtRef.current) return;
        lastRemoteSessionUpdatedAtRef.current = remoteStamp;
        applySharedSessionToLocal(remoteSession);
      },
    });

    // Periodic presence heartbeat so hostAlive never expires while standing still waiting for a friend
    const heartbeat = window.setInterval(() => {
      const t = localTransformRef.current;
      pushSharedPlayerTransform(coopRoomCode, uid, {
        x: t.x,
        y: t.y,
        z: t.z,
        yaw: t.yaw,
        pitch: t.pitch,
        location: techLocationRef.current,
        moving: false,
      });
    }, 15_000);

    return () => {
      unsub();
      window.clearInterval(heartbeat);
    };
  }, [
    applySharedSessionToLocal,
    coopRoomCode,
    handleExitCoopClinic,
    techProfile?.uid,
  ]);

  // Outgoing debounced sync of shared clinic clinical state (patients, positioning, doors, cassette, ultrasound, evaluation)
  useEffect(() => {
    const uid = techProfile?.uid;
    if (!coopRoomCode || !uid || applyingRemoteCoopRef.current) return;

    if (coopSessionPushTimerRef.current) {
      window.clearTimeout(coopSessionPushTimerRef.current);
    }
    coopSessionPushTimerRef.current = window.setTimeout(() => {
      if (applyingRemoteCoopRef.current || !coopRoomCodeRef.current) return;
      const now = Date.now();
      const snapshot: SharedRoomSessionState = {
        queue,
        activePatientId,
        selectedRegion,
        selectedSide,
        selectedPosture,
        selectedProjection,
        kvp,
        mas,
        shieldUsed,
        breathHeld,
        xrayCenterOffset,
        selectedSidCm,
        doorClosed,
        ctDoorOpen,
        mriDoorOpen,
        usDoorOpen,
        cassetteState,
        crExposedPending,
        usTargetRegion,
        usProbeType,
        usGelApplied,
        usProbePlaced,
        usProbePos,
        usFrequencyMhz,
        usDepthCm,
        caseApproved,
        currentEvaluation,
        capturedPosture,
        capturedProjection,
        capturedSide,
        updatedByUid: uid,
        updatedByName: techProfile.name,
        updatedAt: now,
      };
      void pushSharedRoomSession(coopRoomCodeRef.current, snapshot);
    }, 120);
  }, [
    coopRoomCode,
    techProfile?.uid,
    techProfile?.name,
    queue,
    activePatientId,
    selectedRegion,
    selectedSide,
    selectedPosture,
    selectedProjection,
    kvp,
    mas,
    shieldUsed,
    breathHeld,
    xrayCenterOffset,
    selectedSidCm,
    doorClosed,
    ctDoorOpen,
    mriDoorOpen,
    usDoorOpen,
    cassetteState,
    crExposedPending,
    usTargetRegion,
    usProbeType,
    usGelApplied,
    usProbePlaced,
    usProbePos,
    usFrequencyMhz,
    usDepthCm,
    caseApproved,
    currentEvaluation,
    capturedPosture,
    capturedProjection,
    capturedSide,
  ]);

  const handleSelectRegion = (region: BodyRegion, side?: BodySide) => {
    if (isDeveloping || isExposing || caseApproved || crExposedPending) return;
    if (techLocation !== 'ROOM') {
      showToast(
        isAr
          ? 'ادخل غرفة الفحص أولاً لتحديد موضع التصوير على المريض.'
          : 'Enter the exam room first to position the patient region.'
      );
      return;
    }
    const resolvedSide: BodySide = isBilateralRegion(region)
      ? side && side !== 'NONE'
        ? side
        : selectedSide !== 'NONE'
          ? selectedSide
          : 'RIGHT'
      : 'NONE';

    if (region !== selectedRegion || resolvedSide !== selectedSide) {
      registerPatientMovement();
    }
    if (region !== selectedRegion && requestedExam.modality === 'XRAY') {
      setXrayCenterOffset(
        getInitialXrayCenterOffset(
          `${activePatient?.id ?? 'pt'}-${region}-${resolvedSide}`
        )
      );
    }
    setSelectedRegion(region);
    setSelectedSide(resolvedSide);
    setSelectedProjection(
      deriveProjectionFromState(
        selectedPosture,
        region,
        requestedExam.modality
      )
    );
    soundFx.playPurchase();
    showToast(
      isAr
        ? `تم توجيه الأشعة نحو: ${formatRegionWithSide(region, resolvedSide, 'ar')}`
        : `Tube aligned to: ${formatRegionWithSide(region, resolvedSide, 'en')}`
    );
  };

  const handleSelectPosture = (posture: PatientPosture) => {
    if (isDeveloping || isExposing || caseApproved || crExposedPending) return;
    if (techLocation !== 'ROOM') {
      showToast(
        isAr
          ? 'ادخل غرفة الفحص أولاً لتغيير وضعية المريض.'
          : 'Enter the exam room first to reposition the patient.'
      );
      return;
    }
    if (posture !== selectedPosture) {
      registerPatientMovement();
    }
    if (
      posture.startsWith('ERECT_') !== selectedPosture.startsWith('ERECT_') &&
      requestedExam.modality === 'XRAY'
    ) {
      setXrayCenterOffset(
        getInitialXrayCenterOffset(
          `${activePatient?.id ?? 'pt'}-${selectedRegion}-${posture}`
        )
      );
    }
    setSelectedPosture(posture);

    if (
      !hasDR &&
      posture.startsWith('ERECT_') &&
      cassetteState === 'TABLE_BUCKY'
    ) {
      setCassetteState('IN_HAND');
      showToast(
        isAr
          ? 'تم إخراج الكاسيت بيدك — ضعه الآن في الحامل الواقف (البكي).'
          : 'Cassette returned to hand — insert it into the Wall Bucky.'
      );
    } else if (
      !hasDR &&
      !posture.startsWith('ERECT_') &&
      cassetteState === 'WALL_BUCKY'
    ) {
      setCassetteState('IN_HAND');
      showToast(
        isAr
          ? 'تم إخراج الكاسيت بيدك — ضعه الآن تحت الطاولة.'
          : 'Cassette returned to hand — insert it into the Table Bucky.'
      );
    }

    setSelectedProjection(
      deriveProjectionFromState(
        posture,
        selectedRegion,
        requestedExam.modality
      )
    );
  };

  const handleToggleDoorAndBooth = () => {
    if (isExposing || isDeveloping) return;
    if (techLocation === 'ROOM') {
      setTechLocation('BOOTH');
      setDoorClosed(true);
      setConsoleOpen(!crExposedPending && cassetteState !== 'EXPOSED_IN_HAND');
      soundFx.playPurchase();
      showToast(
        isAr
          ? cassetteState === 'EXPOSED_IN_HAND'
            ? 'عدت إلى غرفة التحكم — أدخل الكاسيت الآن في جهاز قارئ CR!'
            : 'خرجت إلى غرفة التحكم وأغلقت الباب الرصاصي خلفك.'
          : cassetteState === 'EXPOSED_IN_HAND'
            ? 'Back in Control Booth — insert cassette into the CR Reader!'
            : 'Entered Control Booth and closed the lead door.'
      );
    } else if (!doorClosed) {
      setDoorClosed(true);
      setConsoleOpen(!crExposedPending && cassetteState !== 'EXPOSED_IN_HAND');
      soundFx.playPurchase();
      showToast(
        isAr
          ? 'تم إغلاق الباب الرصاصي — يمكنك الآن إطلاق الجرعة.'
          : 'Lead door closed — ready for exposure.'
      );
    } else {
      setDoorClosed(false);
      setTechLocation('ROOM');
      soundFx.playPurchase();
      showToast(
        isAr
          ? crExposedPending
            ? 'دخلت غرفة الفحص — اسحب الكاسيت المصوّر من البكي.'
            : 'فتحت الباب ودخلت إلى غرفة الفحص.'
          : crExposedPending
            ? 'Entered Exam Room — retrieve the exposed cassette from the Bucky.'
            : 'Opened lead door and entered the Exam Room.'
      );
    }
  };

  const handleTechZoneChange = useCallback(
    (loc: TechLocation) => {
      techLocationRef.current = loc;
      setTechLocation(loc);
      const code = coopRoomCodeRef.current;
      const uid = latestUidRef.current;
      if (code && uid) {
        const t = localTransformRef.current;
        pushSharedPlayerTransform(code, uid, {
          x: t.x,
          y: t.y,
          z: t.z,
          yaw: t.yaw,
          pitch: t.pitch,
          location: loc,
          moving: true,
        });
      }
      if (loc === 'BOOTH') {
        setUsConsoleOpen(false);
        showToast(
          isAr
            ? 'دخلت غرفة التحكم — أغلق الباب الرصاصي قبل إطلاق الأشعة.'
            : 'Entered Control Booth — close the lead door before exposing.'
        );
      } else if (loc === 'ULTRASOUND_ROOM') {
        setUsConsoleOpen(true);
        showToast(
          isAr
            ? 'دخلت غرفة السونار المنفصلة — استخدم جهاز السونار لفحص الكلى أو البطن للحوامل.'
            : 'Entered the separate Ultrasound Suite — use the ultrasound console to scan.'
        );
      } else {
        setUsConsoleOpen(false);
        showToast(isAr ? 'دخلت إلى غرفة الأشعة.' : 'Entered the X-Ray Room.');
      }
    },
    [showToast, isAr]
  );

  const handleToggleUltrasoundRoom = () => {
    if (isExposing || isDeveloping) return;
    if (techLocation === 'ULTRASOUND_ROOM') {
      setTechLocation('ROOM');
      setUsConsoleOpen(false);
      soundFx.playPurchase();
      showToast(
        isAr
          ? 'عدت من غرفة السونار إلى غرفة الأشعة.'
          : 'Returned from Ultrasound Suite to X-Ray Room.'
      );
    } else {
      setDoorClosed(false);
      setUsDoorOpen(true);
      setTechLocation('ULTRASOUND_ROOM');
      setUsConsoleOpen(true);
      soundFx.playPurchase();
      showToast(
        isAr
          ? 'دخلت غرفة السونار — 1) أمسك علبة الجل وضعه على الدائرة المضيئة، 2) خذ البروب وحرّكه للمكان المناسب، 3) اضبط الإعدادات.'
          : 'Entered Ultrasound Suite — 1) Hold & apply gel, 2) Place & slide probe to target, 3) Set probe/MHz/depth.'
      );
    }
  };

  const activeUsGuidedRegion: UltrasoundTargetRegion =
    requestedExam.modality === 'ULTRASOUND'
      ? (requestedExam.region as UltrasoundTargetRegion)
      : usTargetRegion;

  const handlePickUpUltrasoundGel = () => {
    if (isExposing || isDeveloping || caseApproved) return;
    if (usGelApplied) {
      showToast(
        isAr
          ? 'تم وضع جل السونار بالفعل — خذ البروب الآن!'
          : 'Ultrasound gel already applied — pick up the probe next!'
      );
      return;
    }
    if (gelUsesRemaining <= 0) {
      soundFx.playError();
      showToast(
        isAr
          ? `نفد جل السونار! اشترِ علبة جل من المتجر ($${GEL_BOTTLE_COST} تكفي ${GEL_BOTTLE_USES} مرضى).`
          : `Out of ultrasound gel! Buy a bottle in the Shop ($${GEL_BOTTLE_COST} for ${GEL_BOTTLE_USES} patients).`
      );
      setPcTab('SHOP');
      setPcOpen(true);
      return;
    }
    setUsHandTool('GEL_BOTTLE');
    soundFx.playPurchase();
    const spot = ULTRASOUND_TARGET_SPOTS[activeUsGuidedRegion];
    showToast(
      isAr
        ? `أمسكت علبة الجل بيدك — ضع الجل على «${spot.zoneAr}» (الدائرة الزرقاء).`
        : `Holding gel bottle — apply gel on ${spot.zoneEn} (glowing blue circle).`
    );
  };

  const handleApplyUltrasoundGel = () => {
    if (isExposing || isDeveloping || caseApproved) return;
    if (usGelApplied) {
      showToast(
        isAr
          ? 'تم وضع جل السونار لهذا المريض بالفعل ✓'
          : 'Ultrasound gel is already applied for this patient ✓'
      );
      return;
    }
    if (gelUsesRemaining <= 0) {
      soundFx.playError();
      showToast(
        isAr
          ? `نفد جل السونار! اشترِ علبة جل من المتجر ($${GEL_BOTTLE_COST} تكفي ${GEL_BOTTLE_USES} مرضى).`
          : `Out of ultrasound gel! Buy a bottle in the Shop ($${GEL_BOTTLE_COST} for ${GEL_BOTTLE_USES} patients).`
      );
      setPcTab('SHOP');
      setPcOpen(true);
      return;
    }
    const nextRemaining = Math.max(0, gelUsesRemaining - 1);
    commitSaveUpdate((prev) => ({
      ...prev,
      gelUses: Math.max(0, (prev.gelUses ?? GEL_BOTTLE_USES) - 1),
    }));
    setUsGelApplied(true);
    setUsHandTool('NONE');
    soundFx.playPurchase();
    const spot = ULTRASOUND_TARGET_SPOTS[activeUsGuidedRegion];
    if (activePatient && isUltrasoundExam) {
      triggerPatientSpeech(
        'الجل بارد قليلاً لكنه مريح، تفضل ضع البروب الآن!',
        'The ultrasound gel is a bit cool, ready for the probe!'
      );
    }
    showToast(
      isAr
        ? `تم وضع الجل على ${spot.zoneAr} (المتبقي: ${nextRemaining}) — الآن خذ البروب بيدك.`
        : `Gel applied on ${spot.zoneEn} (${nextRemaining} left) — now pick up the probe.`
    );
  };

  const handlePickUpUltrasoundProbe = () => {
    if (isExposing || isDeveloping || caseApproved) return;
    if (!usGelApplied) {
      soundFx.playError();
      showToast(
        isAr
          ? 'أمسك علبة الجل وضع الجل على جسم المريض أولاً قبل أخذ البروب!'
          : 'Hold the gel bottle and apply gel on the patient first!'
      );
      return;
    }
    setUsHandTool('PROBE');
    soundFx.playPurchase();
    const spot = ULTRASOUND_TARGET_SPOTS[activeUsGuidedRegion];
    showToast(
      isAr
        ? `أخذت البروب بيدك — ضعه على جسم المريض وحرّكه نحو «${spot.zoneAr}».`
        : `Holding probe — place it on the patient and move to ${spot.zoneEn}.`
    );
  };

  const handlePlaceUltrasoundProbe = (initialPos?: UltrasoundBodyPos) => {
    if (isExposing || isDeveloping || caseApproved) return;
    if (!usGelApplied) {
      soundFx.playError();
      showToast(
        isAr
          ? 'ضع جل السونار على جسم المريض أولاً!'
          : 'Apply ultrasound gel on the patient first!'
      );
      return;
    }
    const spot = ULTRASOUND_TARGET_SPOTS[activeUsGuidedRegion];
    // Start slightly offset when placed via button so the player slides it onto the glowing target circle
    const startPos: UltrasoundBodyPos = initialPos ?? {
      x: spot.x >= 0 ? Math.max(-0.55, spot.x - 0.48) : Math.min(0.55, spot.x + 0.48),
      y: spot.y >= 0 ? Math.max(-0.65, spot.y - 0.42) : Math.min(0.45, spot.y + 0.42),
    };
    setUsHandTool('PROBE');
    setUsProbePlaced(true);
    setUsProbePos(startPos);
    soundFx.playPurchase();
    const alignedNow = isUltrasoundProbeAligned(startPos, activeUsGuidedRegion);
    showToast(
      alignedNow
        ? isAr
          ? `تم وضع البروب في المكان المناسب (${spot.zoneAr}) ✓ — اختر الإعدادات المتبقية وابدأ الفحص.`
          : `Probe placed on target (${spot.zoneEn}) ✓ — adjust settings and scan.`
        : isAr
          ? `تم وضع البروب على جسم المريض — اسحبه على اللوحة نحو الدائرة المضيئة (${spot.zoneAr}).`
          : `Probe placed on patient — drag it onto the glowing target circle (${spot.zoneEn}).`
    );
  };

  const handleMoveUltrasoundProbe = (pos: UltrasoundBodyPos) => {
    const prevAligned =
      usProbePlaced && isUltrasoundProbeAligned(usProbePos, activeUsGuidedRegion);
    const nextAligned = isUltrasoundProbeAligned(pos, activeUsGuidedRegion);
    if (!prevAligned && nextAligned) {
      soundFx.playPurchase();
    }
    setUsProbePos(pos);
  };

  const handleUsProbeTouchMove = (
    pos: UltrasoundBodyPos,
    placeIfNeeded: boolean
  ) => {
    if (isExposing || isDeveloping || caseApproved || !usGelApplied) return;
    if (placeIfNeeded && !usProbePlaced) {
      handlePlaceUltrasoundProbe(pos);
      return;
    }
    handleMoveUltrasoundProbe(pos);
  };

  const handleAutoCalibrateUltrasound = () => {
    if (!hasProtocolAssist || !activePatient || !isUltrasoundExam) return;
    const validTargets: UltrasoundTargetRegion[] = [
      'kidney',
      'pregnancy_abdomen',
      'liver_gallbladder',
      'cardiac_echo',
      'pelvis_bladder',
    ];
    const target: UltrasoundTargetRegion = validTargets.includes(
      requestedExam.region as UltrasoundTargetRegion
    )
      ? (requestedExam.region as UltrasoundTargetRegion)
      : 'kidney';
    const proto = getEffectiveUltrasoundProtocol(
      requestedExam,
      activePatient.age
    );
    const [minF, maxF] = proto.frequencyRangeMhz;
    const [minD, maxD] = proto.depthRangeCm;
    const spot = ULTRASOUND_TARGET_SPOTS[target];
    setUsTargetRegion(target);
    setUsProbeType(proto.requiredProbe);
    setUsFrequencyMhz(Math.round(((minF + maxF) / 2) * 2) / 2);
    setUsDepthCm(Math.round((minD + maxD) / 2));
    if (!usGelApplied) {
      if (gelUsesRemaining > 0) {
        commitSaveUpdate((prev) => ({
          ...prev,
          gelUses: Math.max(0, (prev.gelUses ?? GEL_BOTTLE_USES) - 1),
        }));
        setUsGelApplied(true);
      } else {
        soundFx.playError();
        showToast(
          isAr
            ? `تم ضبط إعدادات السونار، لكن نفد الجل! اشترِ علبة من المتجر ($${GEL_BOTTLE_COST}).`
            : `Tuned Ultrasound settings, but out of gel! Buy a bottle from the Shop ($${GEL_BOTTLE_COST}).`
        );
        return;
      }
    }
    setUsHandTool('PROBE');
    setUsProbePlaced(true);
    setUsProbePos({x: spot.x, y: spot.y});
    soundFx.playPurchase();
    showToast(
      isAr
        ? `تم وضع الجل والبروب وضبط إعدادات السونار (${requestedExam.titleAr}) تلقائياً.`
        : `Auto-applied gel, aligned probe & tuned (${requestedExam.titleEn}).`
    );
  };

  const handlePerformUltrasoundScan = () => {
    if (!activePatient || isDeveloping || isExposing || caseApproved) return;

    if (!isUltrasoundExam) {
      soundFx.playError();
      showToast(
        isAr
          ? 'هذا المريض يطلب فحص أشعة سينية وليس سونار! عد إلى غرفة الأشعة.'
          : 'This patient needs an X-Ray exam, not Ultrasound! Return to the X-Ray Room.'
      );
      return;
    }

    if (techLocation !== 'ULTRASOUND_ROOM') {
      soundFx.playError();
      showToast(
        isAr
          ? 'ادخل إلى غرفة السونار المنفصلة أولاً لتشغيل جهاز السونار.'
          : 'Enter the separate Ultrasound Suite first.'
      );
      return;
    }

    const probeMetrics = getUltrasoundProbeMetrics(
      usProbePos,
      activeUsGuidedRegion
    );
    const probeAligned = usProbePlaced && probeMetrics.aligned;

    soundFx.playExpose();
    setIsExposing(true);
    setCapturedPosture('SUPINE');
    setCapturedProjection('SONOGRAM');
    setCapturedSide('NONE');

    const evaluation = evaluateUltrasoundScan({
      exam: requestedExam,
      selectedTarget: usTargetRegion,
      probeType: usProbeType,
      frequencyMhz: usFrequencyMhz,
      depthCm: usDepthCm,
      gelApplied: usGelApplied,
      probePlaced: usProbePlaced,
      probeAligned,
      probeAccuracyPct: probeMetrics.accuracyPct,
      patientAge: activePatient.age,
      isUrgent: Boolean(activePatient.isUrgent),
      ownedUpgrades: save.ownedUpgrades,
    });

    if (!evaluation.success) {
      commitSaveUpdate((prev) => ({
        ...prev,
        retakesCount: prev.retakesCount + 1,
        dailyRetakes: (prev.dailyRetakes ?? 0) + 1,
      }));
    }

    if (exposeTimerRef.current) window.clearTimeout(exposeTimerRef.current);
    exposeTimerRef.current = window.setTimeout(() => {
      setIsExposing(false);
      setCurrentEvaluation(evaluation);
      setPcTab('IMAGE');
      setPcOpen(true);
      if (evaluation.success) {
        triggerPatientSpeech(
          requestedExam.id === 'us_ob_abdomen'
            ? 'يا للروعة! رؤية الجنين وسماع نبضه بالسونار مطمئن جداً، شكراً لك!'
            : 'فحص سونار دقيق ومريح جداً وبدون ألم، شكراً لك!',
          requestedExam.id === 'us_ob_abdomen'
            ? 'Seeing the baby and heartbeat on the ultrasound is so reassuring, thank you!'
            : 'That detailed ultrasound scan was so comfortable, thank you!'
        );
      } else {
        soundFx.playError();
        triggerPatientSpeech(
          !usGelApplied
            ? 'يبدو أنك نسيت وضع جل السونار على جسمي!'
            : !usProbePlaced || !probeAligned
              ? 'حرّك البروب قليلاً إلى مكان الفحص الصحيح!'
              : 'الصورة غير واضحة على شاشة السونار، هل يمكنك مراجعة البروب والتردد والعمق؟',
          !usGelApplied
            ? 'Looks like you forgot to apply the ultrasound gel!'
            : !usProbePlaced || !probeAligned
              ? 'Move the probe slightly onto the right exam area!'
              : 'The sonogram looks unclear, could you recheck the probe, frequency, and depth?'
        );
      }
    }, 560);
  };

  const handlePickUpCassette = () => {
    if (hasDR) {
      showToast(
        isAr
          ? 'النظام الرقمي DR مفعّل — لا حاجة للكاسيت أو قارئ CR!'
          : 'Digital DR is active — no cassette needed!'
      );
      return;
    }
    if (techLocation !== 'ROOM') {
      showToast(
        isAr
          ? 'ادخل غرفة الفحص أولاً لأخذ الكاسيت.'
          : 'Enter the exam room first to pick up the cassette.'
      );
      return;
    }
    if (cassetteState === 'IN_HAND' || cassetteState === 'EXPOSED_IN_HAND') {
      showToast(
        cassetteState === 'EXPOSED_IN_HAND'
          ? isAr
            ? 'الكاسيت المصوّر في يدك — عد لغرفة التحكم وأدخله في قارئ CR.'
            : 'Exposed cassette in hand — return to booth and insert into CR Reader.'
          : isErect
            ? isAr
              ? 'الكاسيت في يدك — انقر على الحامل الواقف (البكي) لإدخاله.'
              : 'Cassette in hand — click Wall Bucky to insert.'
            : isAr
              ? 'الكاسيت في يدك — انقر على درج الطاولة لإدخال الكاسيت.'
              : 'Cassette in hand — click Table Bucky to insert.'
      );
      return;
    }
    setCassetteState('IN_HAND');
    soundFx.playPurchase();
    showToast(
      isErect
        ? isAr
          ? 'أخذت الكاسيت بيدك — ضعه الآن داخل الحامل الواقف (البكي).'
          : 'Picked up cassette — insert it into the Wall Bucky.'
        : isAr
          ? 'أخذت الكاسيت بيدك — ضعه الآن داخل الدرج تحت الطاولة.'
          : 'Picked up cassette — insert it into the under-table Bucky.'
    );
  };

  const handleRetrieveExposedCassette = () => {
    if (techLocation !== 'ROOM') {
      showToast(
        isAr
          ? 'ادخل غرفة الفحص أولاً لسحب الكاسيت المصوّر.'
          : 'Enter the exam room first to retrieve the exposed cassette.'
      );
      return;
    }
    setCassetteState('EXPOSED_IN_HAND');
    soundFx.playPurchase();
    showToast(
      isAr
        ? 'أخذت الكاسيت المصوّر! عد إلى غرفة التحكم وأدخله في جهاز قارئ الكاسيت (CR).'
        : 'Retrieved exposed cassette! Go to the control booth and insert it into the CR Reader.'
    );
  };

  const handleInsertTableBucky = () => {
    if (crExposedPending && cassetteState === 'TABLE_BUCKY') {
      handleRetrieveExposedCassette();
      return;
    }
    if (techLocation !== 'ROOM') {
      showToast(
        isAr
          ? 'ادخل غرفة الفحص لوضع الكاسيت تحت الطاولة.'
          : 'Enter the exam room to insert the cassette under the table.'
      );
      return;
    }
    if (cassetteState === 'RACK') {
      showToast(
        isAr
          ? 'خذ الكاسيت من الحامل الجانبي أولاً.'
          : 'Pick up the cassette from the side rack first.'
      );
      return;
    }
    if (cassetteState === 'EXPOSED_IN_HAND') {
      showToast(
        isAr
          ? 'هذا الكاسيت مصوّر! اذهب لغرفة التحكم وأدخله في قارئ CR.'
          : 'This cassette is already exposed — take it to the CR Reader!'
      );
      return;
    }
    if (isErect) {
      soundFx.playError();
      showToast(
        isAr
          ? 'المريض واقف! ضع الكاسيت في الحامل الواقف (البكي) وليس تحت الطاولة.'
          : 'Patient is standing! Insert cassette into the Wall Bucky.'
      );
      return;
    }
    setCassetteState('TABLE_BUCKY');
    soundFx.playPurchase();
    showToast(
      isAr
        ? 'تم إدخال الكاسيت تحت الطاولة بنجاح.'
        : 'Cassette inserted into Table Bucky.'
    );
  };

  const handleInsertWallBucky = () => {
    if (crExposedPending && cassetteState === 'WALL_BUCKY') {
      handleRetrieveExposedCassette();
      return;
    }
    if (techLocation !== 'ROOM') {
      showToast(
        isAr
          ? 'ادخل غرفة الفحص لوضع الكاسيت في الحامل الواقف.'
          : 'Enter the exam room to place the cassette in the Wall Bucky.'
      );
      return;
    }
    if (cassetteState === 'RACK') {
      showToast(
        isAr
          ? 'خذ الكاسيت من الحامل الجانبي أولاً.'
          : 'Pick up the cassette from the side rack first.'
      );
      return;
    }
    if (cassetteState === 'EXPOSED_IN_HAND') {
      showToast(
        isAr
          ? 'هذا الكاسيت مصوّر! اذهب لغرفة التحكم وأدخله في قارئ CR.'
          : 'This cassette is already exposed — take it to the CR Reader!'
      );
      return;
    }
    if (!isErect) {
      soundFx.playError();
      showToast(
        isAr
          ? 'المريض مستلقٍ على الطاولة! أدخل الكاسيت تحت الطاولة.'
          : 'Patient is on the table! Insert cassette into the Table Bucky.'
      );
      return;
    }
    setCassetteState('WALL_BUCKY');
    soundFx.playPurchase();
    showToast(
      isAr
        ? 'تم تثبيت الكاسيت داخل الحامل الواقف (البكي) بنجاح.'
        : 'Cassette locked into Wall Bucky.'
    );
  };

  const handleInsertCrReader = () => {
    if (isDeveloping || isExposing) return;
    if (hasDR) {
      showToast(
        isAr
          ? 'لديك نظام DR رقمي — الصور تنتقل مباشرة للكمبيوتر دون قارئ CR!'
          : 'Digital DR active — radiographs transfer straight to PC!'
      );
      return;
    }
    if (!crExposedPending || !pendingCrEvalRef.current) {
      soundFx.playError();
      showToast(
        isAr
          ? 'لا يوجد كاسيت مصوّر حالياً لقراءته. صوّر المريض أولاً ثم اسحب الكاسيت.'
          : 'No exposed cassette to scan yet. Expose the patient and retrieve the cassette first.'
      );
      return;
    }
    if (cassetteState !== 'EXPOSED_IN_HAND') {
      soundFx.playError();
      showToast(
        isAr
          ? 'اذهب لغرفة الفحص واسحب الكاسيت المصوّر من البكي بيدك أولاً!'
          : 'Go to the exam room and pick up the exposed cassette from the Bucky first!'
      );
      return;
    }

    if (techLocation !== 'BOOTH') {
      setTechLocation('BOOTH');
    }

    const evalRes = pendingCrEvalRef.current;
    setCassetteState('IN_CR_READER');
    setCrExposedPending(false);
    setIsDeveloping(true);
    setConsoleOpen(false);
    soundFx.playPurchase();
    showToast(
      isAr
        ? 'جاري مسح الكاسيت داخل قارئ CR وتحويل الصورة للحاسوب...'
        : 'Scanning CR cassette & transferring image to Clinic PC...'
    );

    const baseDelay = hasAutoProc ? 720 : 1450;
    const scanDelay = hasTubeCooler ? Math.round(baseDelay * 0.65) : baseDelay;

    if (developTimerRef.current) window.clearTimeout(developTimerRef.current);
    developTimerRef.current = window.setTimeout(() => {
      pendingCrEvalRef.current = null;
      setIsDeveloping(false);
      setCassetteState('RACK');
      setCurrentEvaluation(evalRes);
      setPcTab('IMAGE');
      setPcOpen(true);
      triggerEvaluationSpeech(evalRes);
      if (!evalRes.success) {
        soundFx.playError();
      }
    }, scanDelay);
  };

  const handleSceneInteract = (action: SceneTargetAction) => {
    switch (action.type) {
      case 'REGION':
        if (isUltrasoundExam) {
          if (techLocation === 'ULTRASOUND_ROOM') {
            setUsConsoleOpen(true);
            soundFx.playPurchase();
          } else {
            showToast(
              isAr
                ? 'المريض في غرفة السونار المنفصلة — ادخل غرفة السونار لبدء الفحص.'
                : 'Patient is in the separate Ultrasound Suite — enter to scan.'
            );
          }
          return;
        }
        handleSelectRegion(action.region, action.side);
        break;
      case 'PATIENT_POSTURES':
        if (isUltrasoundExam) {
          if (techLocation === 'ULTRASOUND_ROOM') {
            setUsConsoleOpen(true);
            soundFx.playPurchase();
          } else {
            showToast(
              isAr
                ? 'ادخل غرفة السونار المنفصلة لفحص المريض بجهاز السونار.'
                : 'Enter the separate Ultrasound Suite to scan this patient.'
            );
          }
          return;
        }
        if (techLocation !== 'ROOM') {
          showToast(
            isAr
              ? 'ادخل غرفة الفحص أولاً لتغيير وضعية المريض.'
              : 'Enter the exam room first to position the patient.'
          );
          return;
        }
        if (
          !isDeveloping &&
          !isExposing &&
          !caseApproved &&
          !crExposedPending &&
          !allDayPatientsDone
        ) {
          soundFx.playPurchase();
          setPatientMenuOpen(true);
        }
        break;
      case 'PATIENT_BODY':
        if (isUltrasoundExam) {
          if (techLocation === 'ULTRASOUND_ROOM') {
            if (usHandTool === 'GEL_BOTTLE' && !usGelApplied) {
              handleApplyUltrasoundGel();
            } else if (usGelApplied && usHandTool !== 'PROBE' && !usProbePlaced) {
              setUsConsoleOpen(true);
              soundFx.playPurchase();
              showToast(
                isAr
                  ? 'تم وضع الجل ✓ — أمسك البروب بيدك من جانب الجهاز ثم وجّهه على جسم المريض!'
                  : 'Gel applied ✓ — Pick up the probe from the machine and guide it on the patient!'
              );
            } else if (usHandTool === 'PROBE' && !usProbePlaced) {
              handlePlaceUltrasoundProbe();
              setUsConsoleOpen(true);
            } else {
              setUsConsoleOpen(true);
              soundFx.playPurchase();
              showToast(
                isAr
                  ? 'اسحب البروب بيدك فوق المريض أو من اللوحة لتحديد المنطقة بدقة.'
                  : 'Drag the probe by hand on the patient or pad to target accurately.'
              );
            }
          } else {
            showToast(
              isAr
                ? 'المريض مستلقٍ في غرفة السونار المنفصلة — ادخل عبر باب السونار.'
                : 'Patient is on the bed in the separate Ultrasound Suite.'
            );
          }
          return;
        }
        if (techLocation !== 'ROOM') {
          showToast(
            isAr
              ? 'ادخل غرفة الفحص أولاً لتحديد المنطقة ووضعية المريض.'
              : 'Enter the exam room first to position the patient.'
          );
          return;
        }
        showToast(
          isAr
            ? 'اضغط ضغطاً مطولاً على المريض لفتح قائمة الوضعيات، أو اضغط على العضو لتحديد المنطقة.'
            : 'Long-press patient to open postures, or tap an anatomical area to select the region.'
        );
        break;
      case 'PATIENT_REQUISITION':
        if (!activePatient) return;
        soundFx.playPurchase();
        setRequisitionOpen(true);
        break;
      case 'CASSETTE_RACK':
        handlePickUpCassette();
        break;
      case 'TABLE_BUCKY':
        handleInsertTableBucky();
        break;
      case 'WALL_BUCKY':
        handleInsertWallBucky();
        break;
      case 'CR_READER':
        handleInsertCrReader();
        break;
      case 'DOOR':
        setDoorClosed((prev) => {
          const next = !prev;
          soundFx.playPurchase();
          showToast(
            next
              ? isAr
                ? 'تم إغلاق الباب الرصاصي.'
                : 'Lead door closed.'
              : isAr
                ? 'تم فتح الباب الرصاصي — يمكنك المرور الآن.'
                : 'Lead door opened — you may pass.'
          );
          return next;
        });
        break;
      case 'WAITING_DOOR': {
        soundFx.playPurchase();
        const waitingList = queue.filter((p) => p.id !== activePatient?.id);
        const nextPatient = waitingList[0];
        showToast(
          nextPatient
            ? isAr
              ? `صالة الانتظار: المريض القادم ${nextPatient.nameAr} (عدد المنتظرين: ${waitingList.length})`
              : `Waiting Room: Next patient ${nextPatient.nameAr} (${waitingList.length} waiting)`
            : isAr
              ? 'صالة الانتظار فارغة حالياً.'
              : 'Waiting Room is currently empty.'
        );
        break;
      }
      case 'CT_DOOR':
        if (!hasCT) {
          soundFx.playError();
          showToast(
            isAr
              ? 'غرفة السيتي (المفراس CT) مغلقة 🔒 — جهاز السيتي غير متوفر للشراء حالياً وسيتوفر قريباً.'
              : 'CT Scanner Suite locked 🔒 — currently unavailable (Coming Soon).'
          );
          return;
        }
        setCtDoorOpen((prev) => {
          const next = !prev;
          soundFx.playPurchase();
          showToast(
            next
              ? isAr
                ? 'تم فتح باب غرفة السيتي (المفراس CT).'
                : 'CT Suite door opened.'
              : isAr
                ? 'تم إغلاق باب غرفة السيتي.'
                : 'CT Suite door closed.'
          );
          return next;
        });
        break;
      case 'MRI_DOOR':
        if (!hasMRI) {
          soundFx.playError();
          showToast(
            isAr
              ? 'غرفة الرنين المغناطيسي (MRI) مغلقة 🔒 — جهاز الرنين غير متوفر للشراء حالياً وسيتوفر قريباً.'
              : 'MRI Suite locked 🔒 — currently unavailable (Coming Soon).'
          );
          return;
        }
        setMriDoorOpen((prev) => {
          const next = !prev;
          soundFx.playPurchase();
          showToast(
            next
              ? isAr
                ? 'تم فتح باب غرفة الرنين المغناطيسي (MRI).'
                : 'MRI Suite door opened.'
              : isAr
                ? 'تم إغلاق باب غرفة الرنين المغناطيسي.'
                : 'MRI Suite door closed.'
          );
          return next;
        });
        break;
      case 'ULTRASOUND_DOOR':
        setUsDoorOpen((prev) => {
          const next = !prev;
          soundFx.playPurchase();
          showToast(
            next
              ? isAr
                ? 'تم فتح باب غرفة السونار المنفصلة — يمكنك الدخول الآن.'
                : 'Ultrasound Suite door opened — you may enter.'
              : isAr
                ? 'تم إغلاق باب غرفة السونار.'
                : 'Ultrasound Suite door closed.'
          );
          return next;
        });
        break;
      case 'ULTRASOUND_MACHINE':
        setUsDoorOpen(true);
        if (techLocation !== 'ULTRASOUND_ROOM') {
          setTechLocation('ULTRASOUND_ROOM');
        }
        setUsConsoleOpen(true);
        soundFx.playPurchase();
        showToast(
          isAr
            ? 'لوحة جهاز السونار جاهزة — 1) أمسك الجل، 2) ضع وحرّك البروب، 3) اضبط الإعدادات.'
            : 'Ultrasound Console ready — 1) Hold gel, 2) Place & slide probe, 3) Tune settings.'
        );
        break;
      case 'US_GEL_BOTTLE':
        if (techLocation !== 'ULTRASOUND_ROOM') {
          setUsDoorOpen(true);
          setTechLocation('ULTRASOUND_ROOM');
        }
        handlePickUpUltrasoundGel();
        break;
      case 'US_PROBE_HOLSTER':
        if (techLocation !== 'ULTRASOUND_ROOM') {
          setUsDoorOpen(true);
          setTechLocation('ULTRASOUND_ROOM');
        }
        handlePickUpUltrasoundProbe();
        break;
      case 'US_TARGET_SPOT': {
        if (techLocation !== 'ULTRASOUND_ROOM') {
          setUsDoorOpen(true);
          setTechLocation('ULTRASOUND_ROOM');
        }
        if (usHandTool === 'GEL_BOTTLE' && !usGelApplied) {
          handleApplyUltrasoundGel();
        } else if (!usGelApplied) {
          const spot = ULTRASOUND_TARGET_SPOTS[activeUsGuidedRegion];
          showToast(
            isAr
              ? `منطقة الفحص: ${spot.zoneAr} — أمسك علبة الجل من جانب الجهاز أولاً!`
              : `Exam spot: ${spot.zoneEn} — Pick up the gel bottle first!`
          );
          setUsConsoleOpen(true);
        } else if (usHandTool === 'PROBE' && !usProbePlaced) {
          handlePlaceUltrasoundProbe();
          setUsConsoleOpen(true);
        } else if (usProbePlaced) {
          setUsConsoleOpen(true);
        } else {
          showToast(
            isAr
              ? 'تم وضع الجل هنا ✓ — الآن أمسك البروب بيدك من جانب الجهاز ثم وجّهه على الجسم!'
              : 'Gel applied here ✓ — Pick up the probe in hand and guide it over the body!'
          );
          setUsConsoleOpen(true);
        }
        break;
      }
      case 'CONSOLE':
        if (techLocation !== 'BOOTH') {
          setTechLocation('BOOTH');
          setDoorClosed(true);
        }
        setConsoleOpen(true);
        soundFx.playPurchase();
        break;
      case 'PC':
        setPcTab(currentEvaluation ? 'IMAGE' : 'LOG');
        setPcOpen(true);
        soundFx.playPurchase();
        break;
    }
  };

  const handleRequestBreathHold = () => {
    if (!activePatient || breathHeld || !isChestExam) return;
    setBreathHeld(true);
    soundFx.playPurchase();
    triggerPatientSpeech(
      'تم... سأكتم نفسي الآن حتى تنتهي.',
      'Okay... holding my breath steady now.'
    );
    showToast(
      isAr
        ? 'عبر الميكروفون: "خذ نفساً عميقاً واحبسه الآن..." (+$2 جودة)'
        : 'Intercom: "Take a deep breath and hold it..." (+$2 quality)'
    );
  };

  const handleAutoCalibrate = () => {
    if (!hasProtocolAssist || !activePatient) return;
    const autoSide: BodySide = isBilateralRegion(requestedExam.region)
      ? activePatient.requestedSide && activePatient.requestedSide !== 'NONE'
        ? activePatient.requestedSide
        : 'RIGHT'
      : 'NONE';
    setSelectedRegion(requestedExam.region);
    setSelectedSide(autoSide);
    setSelectedPosture(requestedExam.recommendedPosture);
    setSelectedProjection(requestedExam.recommendedProjection);
    setXrayCenterOffset({long: 0, trans: 0});
    setSelectedSidCm(
      getRecommendedSidCm(requestedExam, requestedExam.recommendedPosture)
    );
    setKvp(
      Math.round(
        (effectiveRanges.kvpRange[0] + effectiveRanges.kvpRange[1]) / 2
      )
    );
    setMas(
      Math.round(
        ((effectiveRanges.masRange[0] + effectiveRanges.masRange[1]) / 2) * 2
      ) / 2
    );
    if (hasLeadShield) setShieldUsed(true);
    setBreathHeld(requestedExam.region === 'chest');
    if (!isBoreScan && !hasDR) {
      setCassetteState(
        requestedExam.recommendedPosture.startsWith('ERECT_')
          ? 'WALL_BUCKY'
          : 'TABLE_BUCKY'
      );
    }
    showToast(
      isAr
        ? `تم ضبط بروتوكول ${requestedExam.titleEn} تلقائياً${isChildPatient ? ' (جرعة أطفال)' : ''}`
        : `Auto-calibrated ${requestedExam.titleEn}${isChildPatient ? ' (Pediatric)' : ''}`
    );
  };

  const handleExpose = () => {
    if (
      !activePatient ||
      isDeveloping ||
      isExposing ||
      caseApproved ||
      crExposedPending
    ) {
      return;
    }

    if (isUltrasoundExam) {
      soundFx.playError();
      showToast(
        isAr
          ? 'هذا المريض يطلب فحص سونار وليس أشعة سينية! اذهب إلى غرفة السونار المنفصلة.'
          : 'This patient needs an Ultrasound scan, not X-Ray! Go to the separate Ultrasound Suite.'
      );
      return;
    }

    if (techLocation !== 'BOOTH' || !doorClosed) {
      soundFx.playError();
      showToast(
        isAr
          ? 'سلامة إشعاعية: يجب الخروج لغرفة التحكم وإغلاق الباب الرصاصي قبل إطلاق الجرعة!'
          : 'Radiation Safety: Return to the Control Booth and close the lead door first!'
      );
      return;
    }

    if (coopRoomCode && remotePlayers.length > 0) {
      const partner = remotePlayers[0];
      const partnerSafeInBooth =
        partner.location === 'BOOTH' &&
        partner.z >= 2.15 &&
        partner.x <= -0.52;
      if (!partnerSafeInBooth) {
        soundFx.playError();
        showToast(
          isAr
            ? `سلامة إشعاعية: لا يمكن إطلاق الجرعة! صديقك (${partner.name}) ما زال في غرفة المريض — يجب أن يعود إلى غرفة التحكم معك أولاً.`
            : `Radiation Safety: Cannot expose! Your partner (${partner.name}) is still in the exam room — they must return to the Control Booth with you first.`
        );
        return;
      }
    }

    if (!cassetteReady) {
      soundFx.playError();
      showToast(
        isErect
          ? isAr
            ? 'تأكد من وضع الكاسيت داخل الحامل الواقف (البكي) قبل التصوير!'
            : 'Insert the CR cassette into the Wall Bucky before exposing!'
          : isAr
            ? 'تأكد من إدخال الكاسيت داخل درج الطاولة قبل التصوير!'
            : 'Insert the CR cassette into the Table Bucky before exposing!'
      );
      return;
    }

    const needsPhysicalFilm = requestedExam.modality === 'XRAY' && !hasDR;
    if (needsPhysicalFilm && save.films <= 0) {
      soundFx.playError();
      showToast(
        isAr
          ? 'نفدت أفلام الأشعة! افتح الحاسوب لشراء كرتون أفلام.'
          : 'Out of X-Ray films! Open Clinic PC to buy a film carton.'
      );
      setPcTab('SHOP');
      setPcOpen(true);
      return;
    }

    const effectiveProjection = deriveProjectionFromState(
      selectedPosture,
      selectedRegion,
      requestedExam.modality
    );
    soundFx.playExpose();
    setIsExposing(true);
    setSelectedProjection(effectiveProjection);
    setCapturedPosture(selectedPosture);
    setCapturedProjection(effectiveProjection);
    setCapturedSide(selectedSide);

    const evaluation = evaluateExposure({
      exam: requestedExam,
      selectedRegion,
      selectedSide,
      requestedSide: activePatient.requestedSide ?? 'NONE',
      patientAge: activePatient.age,
      selectedProjection: effectiveProjection,
      selectedPosture,
      xrayCenterOffset:
        requestedExam.modality === 'XRAY' ? xrayCenterOffset : undefined,
      xraySidCm: requestedExam.modality === 'XRAY' ? selectedSidCm : undefined,
      kvp,
      mas,
      shieldUsed: hasLeadShield && shieldUsed,
      patientPrepped: effectiveBreathHeld,
      isUrgent: Boolean(activePatient.isUrgent),
      ownedUpgrades: save.ownedUpgrades,
    });

    if (evaluation.filmConsumed > 0 || !evaluation.success) {
      commitSaveUpdate((prev) => ({
        ...prev,
        films: Math.max(0, prev.films - evaluation.filmConsumed),
        retakesCount: evaluation.success
          ? prev.retakesCount
          : prev.retakesCount + 1,
        dailyFilmsUsed:
          (prev.dailyFilmsUsed ?? 0) + evaluation.filmConsumed,
        dailyRetakes: evaluation.success
          ? (prev.dailyRetakes ?? 0)
          : (prev.dailyRetakes ?? 0) + 1,
      }));
    }

    if (exposeTimerRef.current) window.clearTimeout(exposeTimerRef.current);
    if (developTimerRef.current) window.clearTimeout(developTimerRef.current);

    const exposeMs = hasTubeCooler ? 460 : 720;
    exposeTimerRef.current = window.setTimeout(() => {
      setIsExposing(false);

      // Digital DR (or Bore scan): transfers instantaneously straight to Clinic PC!
      if (hasDR || isBoreScan) {
        const baseDelay = hasDR ? 240 : 480;
        const developDelay = hasTubeCooler
          ? Math.round(baseDelay * 0.65)
          : baseDelay;
        setIsDeveloping(true);
        setPcTab('IMAGE');
        setPcOpen(true);

        developTimerRef.current = window.setTimeout(() => {
          setIsDeveloping(false);
          setCurrentEvaluation(evaluation);
          triggerEvaluationSpeech(evaluation);
          if (!evaluation.success) {
            soundFx.playError();
          }
        }, developDelay);
      } else {
        // Initial CR Cassette Workflow: go retrieve cassette from Bucky -> CR Reader in Booth!
        pendingCrEvalRef.current = evaluation;
        setCrExposedPending(true);
        setConsoleOpen(false);
        showToast(
          isAr
            ? 'تم التصوير على كاسيت CR! افتح الباب، اذهب لأخذ الكاسيت من غرفة الفحص ثم أدخله في قارئ CR هنا.'
            : 'CR Cassette Exposed! Enter exam room to retrieve cassette, then insert it into the CR Reader here.'
        );
      }
    }, exposeMs);
  };

  const handleApproveAndCollect = () => {
    if (
      !currentEvaluation ||
      !currentEvaluation.success ||
      !activePatient ||
      caseApproved
    ) {
      return;
    }

    soundFx.playCashEarned();

    const gross = currentEvaluation.totalEarned;
    const debtRepayment = Math.min(save.filmDebt, gross);
    const netToCash = gross - debtRepayment;

    const resolvedExamImg = getRadiographImage({
      region: requestedExam.region,
      modality: requestedExam.modality,
      projection: capturedProjection ?? selectedProjection,
      posture: capturedPosture ?? selectedPosture,
      side: capturedSide ?? selectedSide,
      hasFracture: Boolean(activePatient.hasFracture),
    }).src;

    const record: CompletedCase = {
      id: `case-${Date.now()}`,
      patientNameAr: activePatient.nameAr,
      patientAvatarPath: activePatient.avatarPath,
      patientAge: activePatient.age,
      examTitleAr: requestedExam.titleEn,
      examImagePath: resolvedExamImg || requestedExam.imagePath,
      modality: requestedExam.modality,
      sideUsed: isUltrasoundExam ? 'NONE' : capturedSide ?? selectedSide,
      hasFracture: activePatient.hasFracture,
      findingAr: activePatient.findingAr,
      earned: gross,
      kvpUsed: isUltrasoundExam ? 0 : kvp,
      masUsed: isUltrasoundExam ? 0 : mas,
      frequencyMhzUsed: isUltrasoundExam ? usFrequencyMhz : undefined,
      depthCmUsed: isUltrasoundExam ? usDepthCm : undefined,
      shieldUsed: isUltrasoundExam ? false : hasLeadShield && shieldUsed,
      postureUsed: isUltrasoundExam ? 'SUPINE' : selectedPosture,
      timestamp: Date.now(),
    };

    const nextServedCount = save.patientsServed + 1;
    const now = Date.now();
    const activeChallenge = save.challenge100 ?? DEFAULT_CHALLENGE_100;
    const challengeStillActive =
      activeChallenge.status === 'ACTIVE' &&
      Boolean(activeChallenge.expiresAt) &&
      now < (activeChallenge.expiresAt ?? 0);
    const challengeJustCompleted =
      challengeStillActive &&
      activeChallenge.patientsCompleted + 1 >= CHALLENGE_100_TARGET;
    const challengeBonus = challengeJustCompleted ? CHALLENGE_100_REWARD : 0;

    commitSaveUpdate((prev) => {
      const prevCh = prev.challenge100 ?? DEFAULT_CHALLENGE_100;
      let nextCh = prevCh;
      if (prevCh.status === 'ACTIVE' && prevCh.expiresAt) {
        if (now >= prevCh.expiresAt) {
          nextCh = {...prevCh, status: 'EXPIRED', rewardClaimed: false};
        } else {
          const updatedCount = Math.min(
            CHALLENGE_100_TARGET,
            prevCh.patientsCompleted + 1
          );
          if (updatedCount >= CHALLENGE_100_TARGET) {
            nextCh = {
              ...prevCh,
              status: 'COMPLETED',
              patientsCompleted: CHALLENGE_100_TARGET,
              rewardClaimed: true,
              completedAt: now,
            };
          } else {
            nextCh = {
              ...prevCh,
              patientsCompleted: updatedCount,
            };
          }
        }
      }
      return {
        ...prev,
        cash: prev.cash + netToCash + challengeBonus,
        totalRevenue: prev.totalRevenue + gross + challengeBonus,
        filmDebt: prev.filmDebt - debtRepayment,
        patientsServed: prev.patientsServed + 1,
        dailyEarned: (prev.dailyEarned ?? 0) + gross + challengeBonus,
        dailySpentExpenses: (prev.dailySpentExpenses ?? 0) + debtRepayment,
        completedCases: [record, ...prev.completedCases].slice(0, 60),
        challenge100: nextCh,
      };
    });

    setCaseApproved(true);
    setPcOpen(false);
    setCashPopAnim(true);
    if (cashPopTimerRef.current) {
      window.clearTimeout(cashPopTimerRef.current);
    }
    cashPopTimerRef.current = window.setTimeout(() => {
      setCashPopAnim(false);
    }, 1800);
    if (nextServedCount > 0 && nextServedCount % 10 === 0) {
      setDesignerMilestoneCount(nextServedCount);
      setDesignerPopupOpen(true);
    }
    const isLastToday = dailyPatientsHandled + 1 >= dailyTargetPatients;
    if (challengeJustCompleted) {
      showToast(
        isAr
          ? `تهانينا! أكملت تحدي 100 مريض خلال 24 ساعة وحصلت على مكافأة +$${CHALLENGE_100_REWARD}!`
          : `Congratulations! 100-patient 24h challenge completed — +$${CHALLENGE_100_REWARD} awarded!`
      );
    } else {
      showToast(
        debtRepayment > 0
          ? isAr
            ? `تم اعتماد الصورة وتحصيل $${gross} (سُدّد $${debtRepayment} من الآجل). ${isLastToday ? 'اضغط "انتهاء الفحص" ثم "إنهاء اليوم".' : 'اضغط "انتهاء الفحص" لاستقبال المريض التالي.'}`
            : `Approved: +$${gross} ($${debtRepayment} credit repaid). Press Finish Exam.`
          : isAr
            ? `تم اعتماد الصورة واستلام $${gross}. ${isLastToday ? 'اضغط "انتهاء الفحص" ثم "إنهاء اليوم".' : 'اضغط "انتهاء الفحص" لاستقبال المريض التالي.'}`
            : `Approved: +$${gross}. Press Finish Exam.`
      );
    }
  };

  const handleClaimDailyReward = useCallback(
    (amount: number) => {
      if (inCoopRef.current) return;
      const uid = latestUidRef.current;
      const now = getServerNowMs();
      const existingClaim = Math.max(
        latestSaveRef.current.dailyLastClaimTimestamp || 0,
        readAccountDailyClaim(uid)
      );
      if (existingClaim > 0 && now - existingClaim < DAILY_COOLDOWN_MS) {
        const remainingMs = Math.min(
          DAILY_COOLDOWN_MS,
          DAILY_COOLDOWN_MS - (now - existingClaim)
        );
        if ((latestSaveRef.current.dailyLastClaimTimestamp || 0) < existingClaim) {
          commitSaveUpdate((prev) => ({
            ...prev,
            dailyLastClaimTimestamp: existingClaim,
          }));
        }
        soundFx.playError();
        showToast(
          isAr
            ? `تم استلام المكافأة اليومية بالفعل! المتبقي: ${formatCountdownHMS(remainingMs)}`
            : `Daily reward already claimed! Remaining: ${formatCountdownHMS(remainingMs)}`
        );
        return;
      }

      writeAccountDailyClaim(uid, now);
      const nextSave: ClinicSaveState = {
        ...latestSaveRef.current,
        cash: latestSaveRef.current.cash + amount,
        totalRevenue: latestSaveRef.current.totalRevenue + amount,
        dailyEarned: (latestSaveRef.current.dailyEarned ?? 0) + amount,
        dailyLastClaimTimestamp: now,
        updatedAt: now,
      };

      commitSaveUpdate((prev) => ({
        ...prev,
        cash: prev.cash + amount,
        totalRevenue: prev.totalRevenue + amount,
        dailyEarned: (prev.dailyEarned ?? 0) + amount,
        dailyLastClaimTimestamp: now,
      }));

      // Flush synchronously to localStorage and immediately to Firebase RTDB so
      // refreshing, closing, or logging out immediately cannot bypass the 24h cooldown.
      if (uid && hydratedUidRef.current === uid) {
        if (cloudSyncTimerRef.current) {
          window.clearTimeout(cloudSyncTimerRef.current);
          cloudSyncTimerRef.current = null;
        }
        saveClinicProgressLocal(uid, nextSave);
        void saveClinicProgressToCloud(uid, nextSave).then((res) => {
          if (res.synced && (latestSaveRef.current.updatedAt ?? 0) === now) {
            dirtyCloudSyncRef.current = false;
          }
        });
      }

      soundFx.playCashEarned();
      setCashPopAnim(true);
      if (cashPopTimerRef.current) {
        window.clearTimeout(cashPopTimerRef.current);
      }
      cashPopTimerRef.current = window.setTimeout(() => {
        setCashPopAnim(false);
      }, 1800);

      showToast(
        isAr
          ? `تهانينا! تم استلام المكافأة اليومية +$${amount} وبدء عداد الـ 24 ساعة بنجاح!`
          : `Congratulations! Daily reward +$${amount} claimed, 24h timer started!`
      );
    },
    [commitSaveUpdate, isAr, showToast]
  );

  const handleFinishExamAndNextPatient = () => {
    if (!activePatient || isExposing || isDeveloping) return;

    const departingId = activePatient.id;
    const completedPatientName = activePatient.nameAr;
    const wasApproved = caseApproved;
    const willFinishAllToday =
      dailyPatientsHandled + 1 >= dailyTargetPatients && queue.length <= 1;

    setQueue((prev) => prev.filter((p) => p.id !== departingId));
    commitSaveUpdate((prev) => ({
      ...prev,
      dailyPatientsHandled: (prev.dailyPatientsHandled ?? 0) + 1,
    }));

    setActivePatientId(null);
    setCurrentEvaluation(null);
    setCapturedPosture(null);
    setCapturedProjection(null);
    setCapturedSide(null);
    pendingCrEvalRef.current = null;
    setCrExposedPending(false);
    setCaseApproved(false);
    setBreathHeld(false);
    setSelectedSidCm(100);
    setUsHandTool('NONE');
    setUsGelApplied(false);
    setUsProbePlaced(false);
    setUsProbePos({x: 0.0, y: -0.15});
    setUsProbeType('LINEAR');
    setUsFrequencyMhz(5.5);
    setUsDepthCm(10);
    setUsConsoleOpen(false);
    setUsDoorOpen(false);
    setCassetteState('RACK');
    setDoorClosed(false);
    setTechLocation('ROOM');
    moveCountRef.current = 0;
    setPatientSpeech(null);
    setRequisitionOpen(false);
    soundFx.playPurchase();
    showToast(
      willFinishAllToday
        ? isAr
          ? 'تم إتمام جميع مراجعي اليوم! اضغط على زر "إنهاء اليوم" لعرض الإحصائيات.'
          : 'All daily patients completed! Press "End Day" to view the daily report.'
        : isAr
          ? 'غادر المريض غرفة الفحص ودخل المريض التالي.'
          : 'Patient departed — next patient entered the room.'
    );
  };

  const handleEndDay = () => {
    if (!allDayPatientsDone || isExposing || isDeveloping) return;

    if (save.dayCompletedAwaitingNext && save.dayHistory?.length) {
      setActiveDaySummary(save.dayHistory[0]);
      setDaySummaryOpen(true);
      return;
    }

    const earned = save.dailyEarned ?? 0;
    const spentPurchases = save.dailySpentPurchases ?? 0;
    const spentExpenses = save.dailySpentExpenses ?? 0;
    const profitBeforeDoctor = earned - spentPurchases - spentExpenses;
    const doctorDeduction =
      profitBeforeDoctor > 0 ? Math.round(profitBeforeDoctor * 0.1) : 0;
    const netProfit = profitBeforeDoctor - doctorDeduction;

    const record: DaySummaryRecord = {
      dayNumber: currentDay,
      patientsTarget: dailyTargetPatients,
      patientsCompleted: dailyPatientsHandled,
      earned,
      spentPurchases,
      spentExpenses,
      doctorDeduction,
      netProfit,
      retakes: save.dailyRetakes ?? 0,
      filmsUsed: save.dailyFilmsUsed ?? 0,
      endedAt: Date.now(),
    };

    soundFx.playCashEarned();
    commitSaveUpdate((prev) => ({
      ...prev,
      cash: Math.max(0, prev.cash - doctorDeduction),
      dayCompletedAwaitingNext: true,
      dayHistory: [record, ...(prev.dayHistory ?? [])].slice(0, 30),
    }));

    setActiveDaySummary(record);
    setDaySummaryOpen(true);
  };

  const handleStartNewDay = () => {
    const nextDay = currentDay + 1;
    const nextTarget = rollDailyTargetPatients(save.ownedUpgrades);

    commitSaveUpdate((prev) => ({
      ...prev,
      currentDay: nextDay,
      dailyTargetPatients: nextTarget,
      dailyPatientsHandled: 0,
      dailyEarned: 0,
      dailySpentPurchases: 0,
      dailySpentExpenses: 0,
      dailyRetakes: 0,
      dailyFilmsUsed: 0,
      dayCompletedAwaitingNext: false,
    }));

    setQueue(buildDayInitialQueue(save.ownedUpgrades, nextTarget, 0, maxQueueSize));
    setActivePatientId(null);
    setCurrentEvaluation(null);
    setCapturedPosture(null);
    setCapturedProjection(null);
    setCapturedSide(null);
    pendingCrEvalRef.current = null;
    setCrExposedPending(false);
    setCaseApproved(false);
    setBreathHeld(false);
    setSelectedSidCm(100);
    setUsHandTool('NONE');
    setUsGelApplied(false);
    setUsProbePlaced(false);
    setUsProbePos({x: 0.0, y: -0.15});
    setUsProbeType('LINEAR');
    setUsFrequencyMhz(5.5);
    setUsDepthCm(10);
    setUsConsoleOpen(false);
    setUsDoorOpen(false);
    setCassetteState('RACK');
    setDoorClosed(false);
    setTechLocation('ROOM');
    moveCountRef.current = 0;
    setPatientSpeech(null);
    setRequisitionOpen(false);
    setDaySummaryOpen(false);
    setActiveDaySummary(null);
    soundFx.playPurchase();
    showToast(
      isAr
        ? `بدأ اليوم #${nextDay} — وصل اليوم ${nextTarget} مراجعاً للعيادة!`
        : `Day #${nextDay} started — ${nextTarget} patients arriving today!`
    );
  };

  const handleBuyCarton = (count: 0.5 | 1 | 5 | 10) => {
    const cost =
      count === 0.5
        ? MINI_PACK_COST
        : count === 1
          ? FILM_CARTON_COST
          : count === 5
            ? BULK_CARTON_COST
            : MEGA_CRATE_COST;
    const filmsToAdd =
      count === 0.5
        ? MINI_PACK_SIZE
        : count === 1
          ? FILM_CARTON_SIZE
          : count === 5
            ? BULK_CARTON_SIZE
            : MEGA_CRATE_SIZE;

    if (save.cash < cost) {
      soundFx.playError();
      showToast(
        isAr ? 'الرصيد الحالي لا يكفي لشراء هذا العرض.' : 'Insufficient cash.'
      );
      return;
    }

    soundFx.playPurchase();
    commitSaveUpdate((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      films: prev.films + filmsToAdd,
      cartonsBought: prev.cartonsBought + (count === 0.5 ? 1 : count),
      dailySpentExpenses: (prev.dailySpentExpenses ?? 0) + cost,
    }));
    showToast(
      isAr
        ? `تمت إضافة ${filmsToAdd} فيلم أشعة إلى مخزون العيادة`
        : `Added ${filmsToAdd} X-ray films to inventory`
    );
  };

  const handleTakeEmergencyLoan = () => {
    soundFx.playPurchase();
    commitSaveUpdate((prev) => ({
      ...prev,
      films: prev.films + 10,
      filmDebt: prev.filmDebt + EMERGENCY_LOAN_DEBT,
    }));
    showToast(
      isAr
        ? `تم استلام 10 أفلام طوارئ (آجل $${EMERGENCY_LOAN_DEBT})`
        : `Received 10 emergency films ($${EMERGENCY_LOAN_DEBT} credit)`
    );
  };

  const handleBuyGelBottle = () => {
    if (save.cash < GEL_BOTTLE_COST) {
      soundFx.playError();
      showToast(
        isAr
          ? `الرصيد لا يكفي لشراء علبة جل السونار ($${GEL_BOTTLE_COST}).`
          : `Insufficient cash for ultrasound gel bottle ($${GEL_BOTTLE_COST}).`
      );
      return;
    }
    soundFx.playPurchase();
    commitSaveUpdate((prev) => ({
      ...prev,
      cash: prev.cash - GEL_BOTTLE_COST,
      gelUses: (prev.gelUses ?? GEL_BOTTLE_USES) + GEL_BOTTLE_USES,
      dailySpentExpenses: (prev.dailySpentExpenses ?? 0) + GEL_BOTTLE_COST,
    }));
    showToast(
      isAr
        ? `تم شراء علبة جل سونار (+${GEL_BOTTLE_USES} مرضى) بسعر $${GEL_BOTTLE_COST}`
        : `Bought Ultrasound Gel Bottle (+${GEL_BOTTLE_USES} patients) for $${GEL_BOTTLE_COST}`
    );
  };

  const handleTakeEmergencyGel = () => {
    soundFx.playPurchase();
    commitSaveUpdate((prev) => ({
      ...prev,
      gelUses: (prev.gelUses ?? 0) + GEL_BOTTLE_USES,
      filmDebt: prev.filmDebt + GEL_BOTTLE_COST,
    }));
    showToast(
      isAr
        ? `تم استلام علبة جل سونار طوارئ (+${GEL_BOTTLE_USES} مرضى — آجل $${GEL_BOTTLE_COST})`
        : `Received emergency gel bottle (+${GEL_BOTTLE_USES} patients — $${GEL_BOTTLE_COST} credit)`
    );
  };

  const handleBuyUpgrade = (id: UpgradeId) => {
    if (save.ownedUpgrades.includes(id)) return;
    const upgrade = UPGRADES.find((u) => u.id === id);
    if (!upgrade) return;
    const upTitle = isAr ? upgrade.titleAr : UPGRADE_EN[id].title;
    if (upgrade.comingSoon) {
      soundFx.playError();
      showToast(
        isAr
          ? `${upTitle} غير متوفر للشراء حالياً — سيتوفر قريباً.`
          : `${upTitle} is currently unavailable — Coming Soon.`
      );
      return;
    }
    if (
      upgrade.requiredPatientsServed &&
      save.patientsServed < upgrade.requiredPatientsServed
    ) {
      soundFx.playError();
      showToast(
        isAr
          ? `هذا الخيار مقفل حالياً — يُفتح بعد فحص ${upgrade.requiredPatientsServed} مريض (${save.patientsServed}/${upgrade.requiredPatientsServed}).`
          : `Locked — unlocks after ${upgrade.requiredPatientsServed} patients (${save.patientsServed}/${upgrade.requiredPatientsServed}).`
      );
      return;
    }
    if (save.cash < upgrade.cost) {
      soundFx.playError();
      return;
    }

    const installReward = upgrade.installReward ?? 0;
    soundFx.playCashEarned();
    commitSaveUpdate((prev) => {
      const nextUpgrades = [...prev.ownedUpgrades, id];
      let nextDailyTarget = prev.dailyTargetPatients ?? 12;
      if (
        id === 'waiting_room' &&
        !prev.dayCompletedAwaitingNext &&
        nextDailyTarget < 20
      ) {
        nextDailyTarget = rollDailyTargetPatients(nextUpgrades);
      }
      return {
        ...prev,
        cash: prev.cash - upgrade.cost + installReward,
        totalRevenue: prev.totalRevenue + installReward,
        dailyEarned: (prev.dailyEarned ?? 0) + installReward,
        ownedUpgrades: nextUpgrades,
        dailySpentPurchases: (prev.dailySpentPurchases ?? 0) + upgrade.cost,
        dailyTargetPatients: nextDailyTarget,
      };
    });

    const rewardTagAr =
      installReward > 0
        ? ` · وحصلت على مكافأة تركيب فورية +$${installReward.toLocaleString('en-US')}!`
        : '!';
    const rewardTagEn =
      installReward > 0
        ? ` · +$${installReward.toLocaleString('en-US')} instant install reward!`
        : '!';

    if (id === 'lead_shield') setShieldUsed(true);
    if (id === 'digital_dr') {
      setCrExposedPending(false);
      pendingCrEvalRef.current = null;
      setCassetteState('RACK');
    }
    if (id === 'ct_scanner') {
      setCtDoorOpen(true);
      showToast(
        isAr
          ? `تم تركيب جهاز المفراس (CT) وفتح غرفة السيتي${rewardTagAr}`
          : `CT Scanner installed & suite unlocked${rewardTagEn}`
      );
    } else if (id === 'mri_suite') {
      setMriDoorOpen(true);
      showToast(
        isAr
          ? `تم تركيب جهاز الرنين المغناطيسي وفتح غرفة الـ MRI${rewardTagAr}`
          : `1.5T MRI Suite installed & unlocked${rewardTagEn}`
      );
    } else if (id === 'waiting_room') {
      showToast(
        isAr
          ? `تمت توسعة صالة الاستقبال (20–25 مريضاً يومياً)${rewardTagAr}`
          : `Waiting Room expanded (20–25 daily patients)${rewardTagEn}`
      );
    } else {
      showToast(
        isAr
          ? `تم تركيب ${upTitle} بنجاح${rewardTagAr}`
          : `Installed ${upTitle} successfully${rewardTagEn}`
      );
    }
  };

  const mandatoryUpdateOverlay = (
    <UpdateNotificationBanner
      visible={appUpdate.isBannerVisible}
      currentVersion={appUpdate.currentVersion}
      remoteVersion={appUpdate.remoteVersion}
      autoUpdating={appUpdate.autoUpdating}
      autoUpdateBlocked={appUpdate.autoUpdateBlocked}
      onUpdateNow={handleApplyAppUpdate}
    />
  );

  // =========================================================================
  // RENDER: AUTH LOADING CHECK (AND MANDATORY INITIAL VERSION GATE)
  // =========================================================================
  if (authChecking || !appUpdate.startupCheckDone) {
    return (
      <div className="app-landscape-stage">
        <div className="auth-check-screen min-h-[var(--stage-h,100vh)] bg-[#09111C] text-slate-100 flex flex-col items-center justify-center gap-4">
          <div className="w-10 h-10 rounded-full border-2 border-cyan-500/30 border-t-cyan-400 animate-spin" />
          <p className="text-sm text-slate-300">
            {!appUpdate.startupCheckDone
              ? isAr
                ? 'جاري التحقق من توفر آخر تحديث للعبة...'
                : 'Checking for the latest game update...'
              : isAr
                ? 'جاري استرجاع حساب تقني الأشعة وتجهيز الغرفة...'
                : 'Restoring radiographer account & preparing 3D suite...'}
          </p>
        </div>
        {mandatoryUpdateOverlay}
      </div>
    );
  }

  // =========================================================================
  // RENDER: AUTH SCREEN (LOGIN / REGISTER)
  // =========================================================================
  if (screenMode === 'AUTH' || !techProfile) {
    return (
      <div className="app-landscape-stage">
        <AuthScreen
          initialSave={INITIAL_SAVE}
          onAuthenticated={handleAuthenticated}
        />
        {mandatoryUpdateOverlay}
      </div>
    );
  }

  // =========================================================================
  // RENDER: ADMIN CONSOLE (@admin.com ONLY)
  // =========================================================================
  if (screenMode === 'ADMIN' && techProfile.isAdmin) {
    return (
      <div className="app-landscape-stage">
        <AdminDashboard
          adminName={techProfile.name}
          adminEmail={techProfile.email}
          onEnterGamePreview={() => {
            const previewSave: ClinicSaveState = {
              ...INITIAL_SAVE,
              dailyTargetPatients: rollDailyTargetPatients([]),
              challenge100: {...DEFAULT_CHALLENGE_100},
            };
            latestSaveRef.current = previewSave;
            setSave(previewSave);
            setQueue(
              buildDayInitialQueue(
                previewSave.ownedUpgrades,
                previewSave.dailyTargetPatients ?? 12,
                0,
                3
              )
            );
            setScreenMode('PLAYING');
          }}
          onLogout={() => void handleLogout()}
        />
        {mandatoryUpdateOverlay}
      </div>
    );
  }

  // =========================================================================
  // RENDER: FULL-VIEWPORT FIRST-PERSON 3D CLINIC SIMULATION
  // =========================================================================
  const lowFilmsWarning = !hasDR && save.films <= 5;
  const cassetteStepLabel = isBoreScan
    ? isAr
      ? 'جهاز مقطعي/رنين جاهز'
      : 'CT/MRI Gantry Ready'
    : hasDR
      ? isAr
        ? 'لوح رقمي DR جاهز'
        : 'Digital DR Panel Ready'
      : cassetteState === 'EXPOSED_IN_HAND'
        ? isAr
          ? 'كاسيت مصوّر بيدك (أدخله في CR)'
          : 'Exposed Cassette (Insert in CR)'
        : cassetteState === 'IN_CR_READER'
          ? isAr
            ? 'جاري قراءة الكاسيت في CR...'
            : 'Reading in CR Digitizer...'
          : cassetteState === 'RACK'
            ? isAr
              ? 'الكاسيت على الحامل'
              : 'Cassette on Rack'
            : cassetteState === 'IN_HAND'
              ? isAr
                ? 'الكاسيت في يدك'
                : 'Cassette in Hand'
              : cassetteState === 'TABLE_BUCKY'
                ? crExposedPending
                  ? isAr
                    ? 'اسحب الكاسيت المصوّر من الطاولة'
                    : 'Retrieve exposed cassette from Table'
                  : isAr
                    ? 'الكاسيت تحت الطاولة'
                    : 'Cassette in Table Bucky'
                : crExposedPending
                  ? isAr
                    ? 'اسحب الكاسيت المصوّر من البكي الواقف'
                    : 'Retrieve exposed cassette from Wall Bucky'
                  : isAr
                    ? 'الكاسيت في البكي الواقف'
                    : 'Cassette in Wall Bucky';

  const activeCoopPartner =
    coopRoomCode && remotePlayers.length > 0 ? remotePlayers[0] : null;
  const coopPartnerInBooth =
    !activeCoopPartner ||
    (activeCoopPartner.location === 'BOOTH' &&
      activeCoopPartner.z >= 2.15 &&
      activeCoopPartner.x <= -0.52);

  return (
    <div className="app-landscape-stage">
      <div className="hud-play-root relative w-full h-[var(--stage-h,100vh)] overflow-hidden bg-[#09111C] text-slate-100 select-none">
        {/* FULL-SCREEN 3D RADIOLOGY CLINIC */}
        <RadiologyRoom3D
          key={coopRoomCode ? 'coop-expanded-room' : 'solo-room'}
          isExpandedCoopRoom={Boolean(coopRoomCode)}
          patient={activePatient}
          waitingPatients={queue
            .filter((p) => p.id !== activePatient?.id)
            .slice(0, 4)}
          requestedExam={requestedExam}
          selectedRegion={selectedRegion}
          selectedSide={selectedSide}
          selectedPosture={selectedPosture}
          xrayCenterOffset={
            requestedExam.modality === 'XRAY'
              ? xrayCenterOffset
              : {long: 0, trans: 0}
          }
          xraySidCm={selectedSidCm}
          kvp={kvp}
          mas={mas}
          techLocation={techLocation}
          doorClosed={doorClosed}
          ctDoorOpen={ctDoorOpen}
          mriDoorOpen={mriDoorOpen}
          usDoorOpen={usDoorOpen}
          usGelApplied={usGelApplied}
          usHandTool={usHandTool}
          usProbePlaced={usProbePlaced}
          usProbePos={usProbePos}
          usTargetRegion={activeUsGuidedRegion}
          cassetteState={cassetteState}
          crExposedPending={crExposedPending}
          isDeveloping={isDeveloping}
          hasDR={hasDR}
          shieldUsed={hasLeadShield && shieldUsed}
          patientPrepped={effectiveBreathHeld}
          isExposing={isExposing}
          patientSpeech={patientSpeech}
          language={lang}
          brightness={brightness}
          graphicsQuality={graphicsQuality}
          paused={
            pcOpen ||
            designerPopupOpen ||
            controlsModalOpen ||
            challengesModalOpen ||
            challengePromoOpen ||
            coopModalOpen ||
            daySummaryOpen ||
            appUpdate.updateAvailable ||
            dailyRewardModalOpen
          }
          ownedUpgrades={save.ownedUpgrades}
          joystickRef={joystickRef}
          remotePlayers={coopRoomCode ? remotePlayers : undefined}
          incomingShove={coopRoomCode ? incomingCoopShove : null}
          onShovePartner={coopRoomCode ? handleShovePartner : undefined}
          onLocalTransformChange={
            coopRoomCode ? handleLocalTransformChange : undefined
          }
          onTechZoneChange={handleTechZoneChange}
          onSceneInteract={handleSceneInteract}
          onUsProbeTouchMove={handleUsProbeTouchMove}
          onXrayCenterMove={setXrayCenterOffset}
        />

      {/* TOP BAR HUD */}
      <header className="hud-header-bar pointer-events-none fixed top-0 inset-x-0 z-20 p-1.5 sm:p-4 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-start justify-between gap-1.5 sm:gap-3">
        {/* Telemetry & Account Bar */}
        <div className="hud-telemetry-card pointer-events-auto flex flex-wrap items-center justify-between sm:justify-start gap-1.5 sm:gap-2.5 rounded-xl border border-slate-800 bg-[#08101C]/95 px-2.5 sm:px-3.5 py-1.5 sm:py-2 shadow-xl no-scrollbar">
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div
              className={`flex items-center gap-1 font-mono-num font-bold text-[11px] sm:text-sm whitespace-nowrap shrink-0 transition-all duration-300 ${
                cashPopAnim
                  ? 'scale-110 text-emerald-200 bg-emerald-500/20 ring-1 ring-emerald-400/80 px-1.5 py-0.5 rounded-lg shadow-[0_0_16px_rgba(16,185,129,0.45)]'
                  : 'text-emerald-400'
              }`}
            >
              <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>${save.cash.toLocaleString('en-US')}</span>
            </div>

            <span className="text-slate-700">|</span>

            <div
              className={`flex items-center gap-1 font-mono-num font-bold text-[11px] sm:text-xs ${
                hasDR
                  ? 'text-cyan-300'
                  : lowFilmsWarning
                    ? 'text-amber-300'
                    : 'text-slate-200'
              }`}
            >
              <Film className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>
                {hasDR
                  ? isAr
                    ? 'رقمي DR'
                    : 'DR Digital'
                  : isAr
                    ? `${save.films} فيلم`
                    : `${save.films} films`}
              </span>
            </div>

            <span className="text-slate-700">|</span>

            <button
              type="button"
              onClick={() => {
                setPcTab('SHOP');
                setPcOpen(true);
              }}
              className={`flex items-center gap-1 font-mono-num font-bold text-[11px] sm:text-xs cursor-pointer transition-colors ${
                gelUsesRemaining <= 2
                  ? 'text-amber-300 hover:text-amber-200'
                  : 'text-teal-300 hover:text-teal-200'
              }`}
              title={
                isAr
                  ? `مخزون جل السونار (علبة $${GEL_BOTTLE_COST} تكفي ${GEL_BOTTLE_USES} مرضى)`
                  : `Ultrasound Gel Stock ($${GEL_BOTTLE_COST} bottle = ${GEL_BOTTLE_USES} patients)`
              }
            >
              <Droplets className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>
                {isAr
                  ? `${gelUsesRemaining} جل`
                  : `${gelUsesRemaining} gel`}
              </span>
            </button>

            <span className="text-slate-700">|</span>

            <div
              className={`flex items-center gap-1 text-[11px] sm:text-xs font-mono-num font-semibold ${
                allDayPatientsDone ? 'text-emerald-300' : 'text-cyan-200'
              }`}
              title={isAr ? 'مراجعو اليوم' : 'Daily Patients'}
            >
              <UserCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>
                {isAr
                  ? `اليوم ${currentDay}: ${dailyPatientsHandled}/${dailyTargetPatients}`
                  : `Day ${currentDay}: ${dailyPatientsHandled}/${dailyTargetPatients}`}
              </span>
            </div>
          </div>

          <span className="hidden lg:inline text-slate-700">|</span>

          <span className="hidden lg:inline text-xs text-slate-300 font-medium whitespace-nowrap">
            {techProfile.name} ·{' '}
            <span className="text-cyan-300">{rankTitle}</span>
          </span>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-cyan-300 text-[11px] font-bold cursor-pointer transition-colors"
              title={isAr ? 'Switch to English' : 'التبديل إلى العربية'}
            >
              <Languages className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'EN' : 'عربي'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                commitSaveUpdate((prev) => ({
                  ...prev,
                  soundEnabled: !prev.soundEnabled,
                }))
              }
              title={
                save.soundEnabled
                  ? isAr
                    ? 'كتم الصوت'
                    : 'Mute Sound'
                  : isAr
                    ? 'تفعيل الصوت'
                    : 'Enable Sound'
              }
              className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 cursor-pointer transition-colors"
            >
              {save.soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setBrightnessOpen((v) => !v)}
              title={isAr ? 'التحكم بالسطوع' : 'Brightness Control'}
              className={`flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg border text-[10.5px] sm:text-xs font-semibold cursor-pointer transition-colors ${
                brightnessOpen
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-800/90 hover:bg-slate-700 border-slate-700 hover:border-amber-400/50 text-slate-200'
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="hud-compact-label hidden sm:inline">
                {isAr ? 'السطوع' : 'Brightness'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setControlsModalOpen(true)}
              title={
                isAr
                  ? 'إعدادات اللعبة والدقة والتحكم'
                  : 'Game, Quality & Controls'
              }
              className="relative flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 hover:border-cyan-500/50 text-slate-200 text-[10.5px] sm:text-xs font-semibold cursor-pointer transition-colors"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{isAr ? 'الإعدادات' : 'Settings'}</span>
              {appUpdate.updateAvailable && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              )}
            </button>

            <PWAInstallButton compact />

            <button
              type="button"
              onClick={() => {
                setCoopError(null);
                setCoopModalOpen(true);
              }}
              className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-semibold cursor-pointer transition-colors ${
                coopRoomCode
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/60 text-emerald-200'
                  : 'bg-indigo-500/15 hover:bg-indigo-500/25 border-indigo-400/45 text-indigo-200'
              }`}
              title={
                isAr
                  ? 'اللعب الأونلاين والعيادة المشتركة وتخصيص السكن'
                  : 'Online Shared Clinic & Character Skin'
              }
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>
                {coopRoomCode
                  ? isAr
                    ? `مشتركة (${coopRoomCode})`
                    : `Co-op (${coopRoomCode})`
                  : isAr
                    ? 'أونلاين'
                    : 'Online'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPcTab(currentEvaluation ? 'IMAGE' : 'LOG');
                setPcOpen(true);
              }}
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-[11px] sm:text-xs font-semibold cursor-pointer transition-colors"
            >
              <Monitor className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'الحاسوب' : 'PC'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleLandscapeFullscreen()}
              title={
                isFullscreen
                  ? isAr
                    ? 'إنهاء ملء الشاشة'
                    : 'Exit Fullscreen'
                  : isAr
                    ? 'ملء الشاشة بالعرض'
                    : 'Landscape Fullscreen'
              }
              className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-cyan-300 cursor-pointer transition-colors"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 text-cyan-400" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>

            {techProfile.isAdmin && (
              <button
                type="button"
                onClick={() => setScreenMode('ADMIN')}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-[11px] sm:text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
              >
                <span>{isAr ? 'لوحة الإدارة' : 'Admin Console'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleLogout()}
              title={isAr ? 'تسجيل الخروج' : 'Logout'}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] sm:text-xs cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hud-compact-label hidden sm:inline">
                {isAr ? 'خروج' : 'Exit'}
              </span>
            </button>
          </div>
        </div>

        {/* Opposite Side Column: Active Patient Card + Challenges Box Directly Underneath */}
        <div className="hud-patient-column pointer-events-none flex flex-col items-end gap-1 sm:gap-1.5 w-full sm:w-auto shrink-0">
        {activePatient ? (
          <div className="hud-patient-card pointer-events-auto rounded-xl border border-slate-800 bg-[#08101C]/95 p-1.5 sm:p-2.5 shadow-xl sm:max-w-md w-full sm:w-auto flex items-center gap-2 sm:gap-2.5">
            <img
              src={resolveAssetUrl(
                activePatient.avatarPath,
                PATIENT_AVATARS.manYoung
              )}
              alt={activePatient.nameAr}
              decoding="async"
              onError={(e) => {
                if (e.currentTarget.src !== PATIENT_AVATARS.manYoung) {
                  e.currentTarget.src = PATIENT_AVATARS.manYoung;
                }
              }}
              className="hud-patient-avatar w-9 h-9 sm:w-11 sm:h-11 rounded-lg object-cover border border-slate-700 shrink-0"
            />
            <div className="hud-patient-meta min-w-0 flex-1 space-y-0.5 text-[10px] sm:text-xs leading-snug">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  <span className="font-bold text-white break-words">
                    {activePatient.nameAr} ({activePatient.age}{' '}
                    {isAr ? 'سنة' : 'y'})
                  </span>
                  {isChildPatient && (
                    <span className="px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[9px] font-bold shrink-0">
                      {isAr ? 'طفل' : 'Pediatric'}
                    </span>
                  )}
                  {isUltrasoundExam && (
                    <span className="px-1.5 py-0.2 rounded bg-teal-500/20 border border-teal-400/60 text-teal-200 text-[9px] font-bold shrink-0">
                      {isAr ? 'غرفة السونار' : 'Ultrasound Suite'}
                    </span>
                  )}
                  {activePatient.isPregnant && (
                    <span className="px-1.5 py-0.2 rounded bg-pink-500/20 border border-pink-400/50 text-pink-200 text-[9px] font-bold shrink-0">
                      {isAr ? 'حامل' : 'Pregnant'}
                    </span>
                  )}
                </div>
                <span className="font-mono-num font-bold text-emerald-400 shrink-0">
                  $
                  {requestedExam.modality === 'XRAY' && hasDR
                    ? requestedExam.baseFee + 2
                    : requestedExam.baseFee}
                </span>
              </div>
              <div className="text-cyan-300 font-semibold break-words flex items-center gap-1.5 flex-wrap">
                <span>
                  {isAr ? 'المطلوب: ' : 'Order: '}
                  <span dir="ltr">{requestedExam.titleEn}</span>
                </span>
                {isBilateralRegion(requestedExam.region) &&
                  activePatient.requestedSide &&
                  activePatient.requestedSide !== 'NONE' && (
                    <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 text-[9.5px] font-bold shrink-0">
                      {SIDE_SHORT_I18N[lang][activePatient.requestedSide]}
                    </span>
                  )}
              </div>
              <div className="text-slate-400 break-words">
                {POSTURE_SHORT_I18N[lang][requestedExam.recommendedPosture]} ·{' '}
                <span className="font-mono-num text-slate-300">
                  {requestedExam.modality === 'MRI'
                    ? '1.5T · 63.9 MHz RF'
                    : requestedExam.modality === 'ULTRASOUND'
                      ? (() => {
                          const usP = getEffectiveUltrasoundProtocol(
                            requestedExam,
                            activePatient.age
                          );
                          return `${usP.frequencyRangeMhz[0]}–${usP.frequencyRangeMhz[1]} MHz / ${usP.depthRangeCm[0]}–${usP.depthRangeCm[1]} cm`;
                        })()
                      : `${effectiveRanges.kvpRange[0]}–${effectiveRanges.kvpRange[1]} kVp / ${effectiveRanges.masRange[0]}–${effectiveRanges.masRange[1]} mAs`}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="hud-patient-card pointer-events-auto rounded-xl border border-emerald-500/70 bg-[#081C18]/95 px-3 py-2 sm:p-3 shadow-xl sm:max-w-sm w-full sm:w-auto flex items-center justify-between gap-3">
            <div className="space-y-0.5 text-[11px] sm:text-xs">
              <div className="font-bold text-emerald-300">
                {isAr
                  ? `اكتمل جميع مرضى اليوم #${currentDay} (${dailyPatientsHandled}/${dailyTargetPatients})`
                  : `All Day #${currentDay} Patients Served (${dailyPatientsHandled}/${dailyTargetPatients})`}
              </div>
              <div className="text-slate-300">
                {isAr
                  ? 'اضغط "إنهاء اليوم" لعرض التقرير المالي وبدء يوم جديد.'
                  : 'Press "End Day" to view stats and start a new day.'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleEndDay}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {isAr ? 'إنهاء اليوم' : 'End Day'}
            </button>
          </div>
        )}

          {/* Active Online Shared Clinic Status Bar (Code + Partner + Exit to Solo) */}
          {coopRoomCode && (
            <div className="pointer-events-auto rounded-xl border border-emerald-500/60 bg-[#071A18]/95 px-2.5 py-1.5 shadow-xl flex flex-wrap items-center gap-2 text-[11px] sm:text-xs">
              <div className="flex items-center gap-1.5 text-emerald-300 font-bold">
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'عيادة مشتركة' : 'Shared Clinic'}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(coopRoomCode).catch(() => {});
                  setCoopCodeCopied(true);
                  window.setTimeout(() => setCoopCodeCopied(false), 1800);
                  showToast(
                    isAr
                      ? `تم نسخ كود العيادة: ${coopRoomCode}`
                      : `Copied clinic code: ${coopRoomCode}`
                  );
                }}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900/90 border border-emerald-500/40 text-emerald-200 font-mono-num font-bold tracking-wider cursor-pointer hover:bg-slate-800 transition-colors"
                title={isAr ? 'نسخ كود الغرفة' : 'Copy room code'}
              >
                <span dir="ltr">{coopRoomCode}</span>
                {coopCodeCopied ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3 text-emerald-300" />
                )}
              </button>
              <span className="text-slate-300 flex items-center gap-1.5">
                {activeCoopPartner ? (
                  <>
                    <span>
                      {isAr
                        ? `الشريك: ${activeCoopPartner.name}`
                        : `Partner: ${activeCoopPartner.name}`}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                        coopPartnerInBooth
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                          : 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                      }`}
                    >
                      {coopPartnerInBooth
                        ? isAr
                          ? 'في التحكم ✓'
                          : 'In Booth ✓'
                        : isAr
                          ? 'في غرفة المريض'
                          : 'In Exam Room'}
                    </span>
                  </>
                ) : isAr ? (
                  'بانتظار دخول صديقك...'
                ) : (
                  'Waiting for friend...'
                )}
              </span>
              <button
                type="button"
                onClick={() => void handleExitCoopClinic()}
                className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 font-bold cursor-pointer transition-colors"
              >
                {isAr ? 'خروج للفردي' : 'Exit Solo'}
              </button>
            </div>
          )}

          {/* Challenges Box & Daily Reward (Solo Clinic Only) */}
          {!coopRoomCode && (
            <>
              <ChallengeHudWidget
                challenge={challenge100}
                nowMs={challengeNowMs}
                onOpen={() => setChallengesModalOpen(true)}
              />

              <DailyRewardSideButton
                uid={techProfile.uid}
                lastClaimTimestamp={save.dailyLastClaimTimestamp ?? 0}
                nowMs={challengeNowMs}
                onOpen={() => setDailyRewardModalOpen(true)}
              />
            </>
          )}
        </div>
      </header>

      {/* LOW FILMS QUICK WARNING STRIP */}
      {lowFilmsWarning && (
        <div className="hud-low-films pointer-events-auto fixed top-[116px] sm:top-20 right-2.5 sm:right-4 z-20 rounded-xl border border-amber-600/70 bg-[#1B1308]/95 px-2.5 py-1 sm:px-3.5 sm:py-2 flex items-center gap-2 text-[11px] sm:text-xs text-amber-200 shadow-lg">
          <Package className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            {save.films === 0
              ? isAr
                ? 'نفدت الأفلام!'
                : 'Out of films!'
              : isAr
                ? `تبقّى ${save.films} أفلام`
                : `${save.films} films left`}
          </span>
          <button
            type="button"
            onClick={() => {
              setPcTab('SHOP');
              setPcOpen(true);
            }}
            className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
          >
            {isAr ? 'المتجر' : 'Shop'}
          </button>
        </div>
      )}

      {/* LIVE FLOATING BRIGHTNESS BAR (PURE EXPOSURE ONLY, DOES NOT PAUSE SCENE) */}
      {brightnessOpen && !pcOpen && !controlsModalOpen && (
        <div className="hud-brightness-bar pointer-events-auto fixed top-[52px] sm:top-[68px] left-1/2 -translate-x-1/2 z-30 rounded-xl border border-amber-500/60 bg-[#08101C]/95 px-3 py-2 shadow-2xl flex items-center gap-2 w-[min(92vw,340px)]">
          <Sun className="w-4 h-4 text-amber-300 shrink-0" />
          <span className="text-[11px] font-bold text-slate-200 whitespace-nowrap">
            {isAr ? 'السطوع' : 'Bright'}
          </span>
          <div className="flex items-center gap-1.5 flex-1" dir="ltr">
            <button
              type="button"
              onClick={() => updateBrightness(brightness - 0.1)}
              aria-label={isAr ? 'خفض السطوع' : 'Decrease Brightness'}
              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={50}
              max={200}
              step={5}
              value={Math.round(brightness * 100)}
              onChange={(e) =>
                updateBrightness(Number(e.target.value) / 100)
              }
              className="radiology-slider flex-1"
            />
            <button
              type="button"
              onClick={() => updateBrightness(brightness + 0.1)}
              aria-label={isAr ? 'رفع السطوع' : 'Increase Brightness'}
              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <span className="font-mono-num text-[11px] font-bold text-amber-200 w-9 text-center shrink-0">
            {Math.round(brightness * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setBrightnessOpen(false)}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TOAST FEEDBACK */}
      {toastMsg && (
        <div className="hud-toast pointer-events-none fixed top-[116px] sm:top-20 left-1/2 -translate-x-1/2 z-30 rounded-xl border border-cyan-600/70 bg-[#081523]/95 px-3.5 py-2 text-[11px] sm:text-sm font-semibold text-cyan-100 flex items-center gap-2 shadow-2xl max-w-[92vw]">
          <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* CONTROL BOOTH HARDWARE X-RAY GENERATOR CONSOLE */}
      {techLocation === 'BOOTH' && consoleOpen && !pcOpen && (
        <ExposureConsolePanel
          modality={requestedExam.modality}
          kvp={kvp}
          mas={mas}
          onChangeKvp={setKvp}
          onChangeMas={setMas}
          selectedRegion={selectedRegion}
          selectedSide={selectedSide}
          patientAge={activePatient?.age}
          doorClosed={doorClosed}
          cassetteReady={cassetteReady}
          cassetteStepLabel={cassetteStepLabel}
          crPendingScan={crExposedPending}
          hasDR={hasDR}
          isChestExam={isChestExam}
          breathHeld={effectiveBreathHeld}
          onRequestBreathHold={handleRequestBreathHold}
          hasProtocolAssist={hasProtocolAssist}
          hasDosimeter={hasDosimeter}
          kvpRange={effectiveRanges.kvpRange}
          masRange={effectiveRanges.masRange}
          onAutoCalibrate={handleAutoCalibrate}
          onExpose={handleExpose}
          isExposing={isExposing}
          isDeveloping={isDeveloping}
          caseApproved={caseApproved}
          xrayCenterAligned={xrayCenterMetrics.aligned}
          xrayCenterAccuracyPct={xrayCenterMetrics.accuracyPct}
          xraySidCm={selectedSidCm}
          recommendedSidCm={recommendedSidCm}
          coopPartnerPresent={Boolean(activeCoopPartner)}
          coopPartnerInBooth={coopPartnerInBooth}
          coopPartnerName={activeCoopPartner?.name}
          onClose={() => setConsoleOpen(false)}
        />
      )}

      {/* IN-ROOM X-RAY CR CENTERING & SID ALIGNMENT PANEL */}
      {techLocation === 'ROOM' &&
        requestedExam.modality === 'XRAY' &&
        !crExposedPending &&
        !caseApproved &&
        !pcOpen &&
        !patientMenuOpen &&
        !regionMenuOpen &&
        !requisitionOpen &&
        !allDayPatientsDone &&
        !daySummaryOpen &&
        !controlsModalOpen &&
        !challengesModalOpen &&
        !coopModalOpen &&
        !designerPopupOpen && (
          <XrayCenteringPanel
            requestedExam={requestedExam}
            selectedRegion={selectedRegion}
            selectedSide={selectedSide}
            selectedPosture={selectedPosture}
            centerOffset={xrayCenterOffset}
            onChangeCenter={setXrayCenterOffset}
            sidCm={selectedSidCm}
            onChangeSid={setSelectedSidCm}
            hasLaserCollimator={hasLaserCollimator}
            hasProtocolAssist={hasProtocolAssist}
            onAutoCalibrate={handleAutoCalibrate}
            locked={isExposing || isDeveloping}
            joystickPreset={joystickConfig.preset}
          />
        )}

      {/* SEPARATE ULTRASOUND SUITE CONTROL CONSOLE */}
      {techLocation === 'ULTRASOUND_ROOM' && usConsoleOpen && !pcOpen && (
        <UltrasoundConsolePanel
          selectedTarget={usTargetRegion}
          onSelectTarget={setUsTargetRegion}
          probeType={usProbeType}
          onSelectProbe={setUsProbeType}
          handTool={usHandTool}
          onPickUpGel={handlePickUpUltrasoundGel}
          onApplyGel={handleApplyUltrasoundGel}
          onPickUpProbe={handlePickUpUltrasoundProbe}
          onPlaceProbe={handlePlaceUltrasoundProbe}
          onMoveProbe={handleMoveUltrasoundProbe}
          gelApplied={usGelApplied}
          gelUsesRemaining={gelUsesRemaining}
          probePlaced={usProbePlaced}
          probePos={usProbePos}
          onOpenShop={() => {
            setPcTab('SHOP');
            setPcOpen(true);
          }}
          frequencyMhz={usFrequencyMhz}
          onChangeFrequency={setUsFrequencyMhz}
          depthCm={usDepthCm}
          onChangeDepth={setUsDepthCm}
          patientAge={activePatient?.age}
          requestedExam={requestedExam}
          hasProtocolAssist={hasProtocolAssist}
          onAutoCalibrate={handleAutoCalibrateUltrasound}
          onScan={handlePerformUltrasoundScan}
          isScanning={isExposing}
          caseApproved={caseApproved}
          joystickPreset={joystickConfig.preset}
          onClose={() => setUsConsoleOpen(false)}
        />
      )}

      {/* VIRTUAL JOYSTICK CIRCLE (CUSTOMIZABLE POSITION & SIZE) */}
      {!pcOpen && !isRepositioningJoystick && (
        <div
          style={
            joystickConfig.preset === 'custom'
              ? {
                  left: `${Math.round(joystickConfig.customX * 100)}%`,
                  top: `${Math.round(joystickConfig.customY * 100)}%`,
                  transform: 'translate(-50%, -50%)',
                }
              : undefined
          }
          className={`hud-joystick-wrap pointer-events-auto fixed z-20 ${
            joystickConfig.preset === 'custom'
              ? ''
              : joystickConfig.preset === 'top-left'
                ? 'left-[max(0.75rem,env(safe-area-inset-left))] top-[74px] sm:top-[90px]'
                : joystickConfig.preset === 'top-right'
                  ? 'right-[max(0.75rem,env(safe-area-inset-right))] top-[74px] sm:top-[90px]'
                  : joystickConfig.preset === 'bottom-right'
                    ? 'hud-joystick-bottom right-[max(0.75rem,env(safe-area-inset-right))] sm:bottom-6 bottom-2 min-[640px]:bottom-16 min-[900px]:bottom-6'
                    : 'hud-joystick-bottom left-[max(0.75rem,env(safe-area-inset-left))] sm:bottom-6 bottom-2 min-[640px]:bottom-16 min-[900px]:bottom-6'
          }`}
        >
          <VirtualJoystick
            joystickRef={joystickRef}
            size={joystickConfig.size}
            label={
              techLocation === 'BOOTH'
                ? isAr
                  ? 'تحريك التقني (التحكم)'
                  : 'Move (Control)'
                : techLocation === 'ULTRASOUND_ROOM'
                  ? isAr
                    ? 'تحريك التقني (السونار)'
                    : 'Move (Ultrasound)'
                  : isAr
                    ? 'تحريك التقني'
                    : 'Move Tech'
            }
          />
        </div>
      )}

      {/* LIVE FREE-DRAG JOYSTICK REPOSITIONING OVERLAY */}
      {isRepositioningJoystick && (
        <div
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            const pt = toStagePoint(e.clientX, e.clientY);
            const dim = getStageDimensions();
            const nx = Math.min(
              0.92,
              Math.max(0.08, pt.x / (dim.width || 1))
            );
            const ny = Math.min(
              0.88,
              Math.max(0.16, pt.y / (dim.height || 1))
            );
            setDraftJoystickCoords({x: nx, y: ny});
          }}
          onPointerMove={(e) => {
            if (e.buttons === 0 && e.pointerType === 'mouse') return;
            if ((e.target as HTMLElement).closest('button')) return;
            const pt = toStagePoint(e.clientX, e.clientY);
            const dim = getStageDimensions();
            const nx = Math.min(
              0.92,
              Math.max(0.08, pt.x / (dim.width || 1))
            );
            const ny = Math.min(
              0.88,
              Math.max(0.16, pt.y / (dim.height || 1))
            );
            setDraftJoystickCoords({x: nx, y: ny});
          }}
          className="fixed inset-0 z-[72] bg-slate-950/65 touch-none select-none"
        >
          {/* Guide Grid & Action Toolbar */}
          <div className="pointer-events-auto fixed top-3 left-1/2 -translate-x-1/2 z-[75] rounded-2xl border border-amber-500/70 bg-[#0B1422] px-4 py-2.5 shadow-2xl flex flex-wrap items-center justify-center gap-2.5 max-w-[94vw]">
            <span className="text-xs font-bold text-amber-200 whitespace-nowrap">
              {isAr
                ? 'اضغط أو اسحب إلى الموقع المطلوب لزر تحريك التقني'
                : 'Tap or drag anywhere to place Technician Move button'}
            </span>
            <button
              type="button"
              onClick={() => {
                updateJoystickConfig({
                  ...joystickConfig,
                  preset: 'custom',
                  customX: draftJoystickCoords.x,
                  customY: draftJoystickCoords.y,
                });
                setIsRepositioningJoystick(false);
                showToast(
                  isAr
                    ? 'تم حفظ موقع زر تحريك التقني بنجاح!'
                    : 'Joystick position saved!'
                );
              }}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer transition-colors"
            >
              {isAr ? 'حفظ الموقع' : 'Save Position'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRepositioningJoystick(false);
                setControlsModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs cursor-pointer transition-colors"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
          </div>

          <div
            style={{
              left: `${Math.round(draftJoystickCoords.x * 100)}%`,
              top: `${Math.round(draftJoystickCoords.y * 100)}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="pointer-events-none fixed"
          >
            <VirtualJoystick
              joystickRef={joystickRef}
              size={joystickConfig.size}
              disabled
              label={isAr ? 'اسحب لتحديد المكان' : 'Drag to Place'}
            />
          </div>
        </div>
      )}

      {/* BOTTOM FIRST-PERSON WORKFLOW DOCK */}
      <footer
        className={`hud-bottom-dock pointer-events-none fixed bottom-0 inset-x-0 z-20 px-2 pt-1 pb-[max(0.45rem,env(safe-area-inset-bottom))] sm:p-4 flex flex-col items-center gap-1 sm:gap-2 ${
          joystickConfig.preset === 'bottom-left'
            ? 'hud-dock-avoid-left'
            : joystickConfig.preset === 'bottom-right'
              ? 'hud-dock-avoid-right'
              : ''
        }`}
      >
        {/* Primary Clinical Step Action Bar */}
        <div className="hud-action-bar pointer-events-auto max-w-full rounded-2xl border border-slate-700/80 bg-[#08101C]/95 px-2.5 sm:px-4 py-1.5 sm:py-2 shadow-2xl flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
          {allDayPatientsDone ? (
            <>
              <button
                type="button"
                onClick={handleEndDay}
                className="flex items-center gap-2 px-5 sm:px-7 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-400 hover:from-emerald-400 hover:to-cyan-300 text-slate-950 font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition-all shadow-lg"
              >
                <CalendarCheck2 className="w-4 h-4 shrink-0" />
                <span>
                  {isAr
                    ? `إنهاء اليوم #${currentDay} وعرض الإحصائيات`
                    : `End Day #${currentDay} & View Stats`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPcTab('SHOP');
                  setPcOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Monitor className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'المتجر والحاسوب' : 'Clinic PC / Shop'}</span>
              </button>
            </>
          ) : caseApproved ? (
            <button
              type="button"
              onClick={handleFinishExamAndNextPatient}
              className="flex items-center gap-2 px-5 sm:px-6 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <UserCheck className="w-4 h-4 shrink-0" />
              <span>
                {dailyPatientsHandled + 1 >= dailyTargetPatients &&
                queue.length <= 1
                  ? isAr
                    ? 'انتهاء الفحص — تجهيز إنهاء اليوم'
                    : 'Finish Exam — Complete Day'
                  : isAr
                    ? 'انتهاء الفحص — استقبال المريض التالي'
                    : 'Finish Exam — Next Patient'}
              </span>
            </button>
          ) : techLocation === 'ULTRASOUND_ROOM' ? (
            <>
              <button
                type="button"
                onClick={() => setUsConsoleOpen((v) => !v)}
                className="flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-[11px] sm:text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Waves className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>
                  {usConsoleOpen
                    ? isAr
                      ? 'إخفاء السونار'
                      : 'Hide Console'
                    : isAr
                      ? 'لوحة السونار'
                      : 'US Console'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!usGelApplied) {
                    if (usHandTool === 'GEL_BOTTLE') {
                      handleApplyUltrasoundGel();
                    } else {
                      handlePickUpUltrasoundGel();
                    }
                  } else if (!usProbePlaced) {
                    if (usHandTool === 'PROBE') {
                      handlePlaceUltrasoundProbe();
                      setUsConsoleOpen(true);
                    } else {
                      handlePickUpUltrasoundProbe();
                    }
                  } else {
                    setUsConsoleOpen(true);
                  }
                }}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl font-bold text-[11px] sm:text-xs whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  usProbePlaced &&
                  isUltrasoundProbeAligned(usProbePos, activeUsGuidedRegion)
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : !usGelApplied && gelUsesRemaining <= 0
                      ? 'bg-amber-500/20 border-amber-400/70 text-amber-200 hover:bg-amber-500/30'
                      : usGelApplied
                        ? 'bg-amber-500/20 border-amber-400/60 text-amber-100 hover:bg-amber-500/30'
                        : 'bg-sky-500/20 border-sky-400/60 text-sky-100 hover:bg-sky-500/30'
                }`}
              >
                {!usGelApplied ? (
                  <Droplets className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                ) : (
                  <Hand className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                )}
                <span>
                  {!usGelApplied
                    ? gelUsesRemaining <= 0
                      ? isAr
                        ? `شراء جل ($${GEL_BOTTLE_COST})`
                        : `Buy Gel ($${GEL_BOTTLE_COST})`
                      : usHandTool === 'GEL_BOTTLE'
                        ? isAr
                          ? 'ضع الجل الآن'
                          : 'Apply Gel'
                        : isAr
                          ? `مسك الجل (${gelUsesRemaining})`
                          : `Hold Gel (${gelUsesRemaining})`
                    : !usProbePlaced
                      ? usHandTool === 'PROBE'
                        ? isAr
                          ? 'ضع البروب'
                          : 'Place Probe'
                        : isAr
                          ? 'أخذ البروب'
                          : 'Pick Up Probe'
                      : isUltrasoundProbeAligned(
                            usProbePos,
                            activeUsGuidedRegion
                          )
                        ? isAr
                          ? 'البروب جاهز ✓'
                          : 'Probe Ready ✓'
                        : isAr
                          ? 'حرّك البروب'
                          : 'Move Probe'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPcTab(currentEvaluation ? 'IMAGE' : 'LOG');
                  setPcOpen(true);
                }}
                className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/45 text-cyan-200 font-bold text-[11px] sm:text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Monitor className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>{isAr ? 'الحاسوب' : 'Clinic PC'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleUltrasoundRoom}
                className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-[11px] sm:text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <DoorOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>{isAr ? 'غرفة الأشعة' : 'X-Ray Room'}</span>
              </button>

              {currentEvaluation && !currentEvaluation.success && (
                <button
                  type="button"
                  onClick={handleFinishExamAndNextPatient}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'المريض التالي' : 'Next Patient'}</span>
                </button>
              )}
            </>
          ) : techLocation === 'ROOM' ? (
            isUltrasoundExam ? (
              <>
                <button
                  type="button"
                  onClick={handleToggleUltrasoundRoom}
                  className="flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition-all shadow-lg"
                >
                  <Waves className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? 'الدخول إلى غرفة السونار المنفصلة ($15)'
                      : 'Enter Separate Ultrasound Suite ($15)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPcTab(currentEvaluation ? 'IMAGE' : 'LOG');
                    setPcOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Monitor className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'الحاسوب' : 'Clinic PC'}</span>
                </button>
              </>
            ) : (
            <>
              {!crExposedPending && (
                <>
                  <button
                    type="button"
                    onClick={() => setRegionMenuOpen(true)}
                    className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-slate-800/95 hover:bg-slate-700 border border-cyan-500/45 text-cyan-200 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <Crosshair className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>
                      {formatRegionWithSide(
                        selectedRegion,
                        selectedSide,
                        lang,
                        true
                      )}
                    </span>
                    <ChevronUp className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  </button>

                  {isBilateralRegion(selectedRegion) && (
                    <div className="flex items-center gap-1 rounded-xl bg-slate-900/95 border border-slate-700 p-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleSelectRegion(selectedRegion, 'RIGHT')
                        }
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                          selectedSide === 'RIGHT'
                            ? 'bg-cyan-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {isAr ? 'يمين R' : 'R'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleSelectRegion(selectedRegion, 'LEFT')
                        }
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                          selectedSide === 'LEFT'
                            ? 'bg-cyan-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {isAr ? 'يسار L' : 'L'}
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setPatientMenuOpen(true)}
                    className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-slate-800/95 hover:bg-slate-700 border border-slate-700 text-slate-100 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>{POSTURE_SHORT_I18N[lang][selectedPosture]}</span>
                    <ChevronUp className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  </button>
                </>
              )}

              {!crExposedPending && hasLeadShield && (
                <button
                  type="button"
                  onClick={() => setShieldUsed((v) => !v)}
                  className={`flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    shieldUsed
                      ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {shieldUsed
                      ? isAr
                        ? 'الدرع ✓'
                        : 'Shield ✓'
                      : isAr
                        ? 'الدرع'
                        : 'Shield'}
                  </span>
                </button>
              )}

              {!hasDR &&
                !isBoreScan &&
                crExposedPending &&
                (cassetteState === 'TABLE_BUCKY' ||
                  cassetteState === 'WALL_BUCKY') && (
                  <button
                    type="button"
                    onClick={handleRetrieveExposedCassette}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <Hand className="w-4 h-4 shrink-0" />
                    <span>
                      {isAr
                        ? 'سحب الكاسيت المصوّر لقارئ CR'
                        : 'Pick Up Exposed Cassette'}
                    </span>
                  </button>
                )}

              {!hasDR && !isBoreScan && cassetteState === 'RACK' && (
                <button
                  type="button"
                  onClick={handlePickUpCassette}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Hand className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr ? 'أخذ الكاسيت بيدك' : 'Pick Up Cassette'}
                  </span>
                </button>
              )}

              {!hasDR && !isBoreScan && cassetteState === 'IN_HAND' && (
                <button
                  type="button"
                  onClick={
                    isErect ? handleInsertWallBucky : handleInsertTableBucky
                  }
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Hand className="w-4 h-4 shrink-0" />
                  <span>
                    {isErect
                      ? isAr
                        ? 'وضع الكاسيت في البكي الواقف'
                        : 'Insert in Wall Bucky'
                      : isAr
                        ? 'إدخال الكاسيت تحت الطاولة'
                        : 'Insert in Table Bucky'}
                  </span>
                </button>
              )}

              {cassetteReady && !crExposedPending && (
                <span className="text-[11px] sm:text-xs font-semibold text-emerald-300 px-1.5 whitespace-nowrap shrink-0">
                  ✓ {cassetteStepLabel}
                </span>
              )}

              <button
                type="button"
                onClick={handleToggleUltrasoundRoom}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-950/75 hover:bg-teal-900/80 border border-teal-500/45 text-teal-200 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Waves className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'غرفة السونار' : 'Ultrasound Room'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleDoorAndBooth}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  cassetteState === 'EXPOSED_IN_HAND'
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    : cassetteReady && !crExposedPending
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                }`}
              >
                <DoorClosed className="w-4 h-4 shrink-0" />
                <span>
                  {cassetteState === 'EXPOSED_IN_HAND'
                    ? isAr
                      ? 'العودة لقارئ CR بالتحكم'
                      : 'Return to CR Reader'
                    : isAr
                      ? 'الخروج وإغلاق الباب'
                      : 'Exit & Close Door'}
                </span>
              </button>
            </>
            )
          ) : (
            <>
              {!hasDR && cassetteState === 'EXPOSED_IN_HAND' && (
                <button
                  type="button"
                  onClick={handleInsertCrReader}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <ScanLine className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? 'إدخال الكاسيت في قارئ CR'
                      : 'Insert into CR Reader'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleDoorAndBooth}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  crExposedPending && cassetteState !== 'EXPOSED_IN_HAND'
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold'
                    : !doorClosed
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                {doorClosed ? (
                  <DoorOpen className="w-4 h-4 shrink-0" />
                ) : (
                  <DoorClosed className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {crExposedPending && cassetteState !== 'EXPOSED_IN_HAND'
                    ? isAr
                      ? 'اذهب لأخذ الكاسيت من الغرفة'
                      : 'Get Exposed Cassette'
                    : doorClosed
                      ? isAr
                        ? 'العودة لغرفة الفحص'
                        : 'Return to Room'
                      : isAr
                        ? 'إغلاق الباب الرصاصي'
                        : 'Close Lead Door'}
                </span>
              </button>

              {!crExposedPending && cassetteState !== 'EXPOSED_IN_HAND' && (
                <button
                  type="button"
                  onClick={() => setConsoleOpen((v) => !v)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-600/40 text-cyan-200 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Sliders className="w-4 h-4 shrink-0" />
                  <span>
                    {consoleOpen
                      ? isAr
                        ? 'إخفاء اللوحة'
                        : 'Hide Console'
                      : isAr
                        ? 'لوحة التعريض'
                        : 'Show Console'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setPcTab(currentEvaluation ? 'IMAGE' : 'LOG');
                  setPcOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Monitor className="w-4 h-4 shrink-0" />
                <span>
                  {isAr ? 'الحاسوب (View & Mask)' : 'Clinic PC'}
                </span>
              </button>

              {currentEvaluation && !currentEvaluation.success && (
                <button
                  type="button"
                  onClick={handleFinishExamAndNextPatient}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'المريض التالي' : 'Next Patient'}</span>
                </button>
              )}
            </>
          )}
        </div>
      </footer>

      {/* CLINIC COMPUTER WORKSTATION MODAL */}
      <ClinicPCModal
        isOpen={pcOpen}
        activeTab={pcTab}
        onChangeTab={setPcTab}
        onClose={() => setPcOpen(false)}
        activePatient={activePatient}
        requestedExam={requestedExam}
        evaluation={currentEvaluation}
        actualPosture={capturedPosture ?? selectedPosture}
        actualProjection={capturedProjection ?? selectedProjection}
        actualSide={capturedSide ?? selectedSide}
        isDeveloping={isDeveloping}
        hasDR={hasDR}
        hasAutoProc={hasAutoProc}
        kvp={kvp}
        mas={mas}
        usFrequencyMhz={usFrequencyMhz}
        usDepthCm={usDepthCm}
        filmsRemaining={save.films}
        gelUses={gelUsesRemaining}
        onApproveAndCollect={handleApproveAndCollect}
        onRetake={() => {
          setCurrentEvaluation(null);
          setCapturedPosture(null);
          setCapturedProjection(null);
          setCapturedSide(null);
          pendingCrEvalRef.current = null;
          setCrExposedPending(false);
          if (isUltrasoundExam) {
            setUsConsoleOpen(true);
          } else {
            setConsoleOpen(true);
          }
        }}
        cash={save.cash}
        filmDebt={save.filmDebt}
        patientsServed={save.patientsServed}
        ownedUpgrades={save.ownedUpgrades}
        onBuyCarton={handleBuyCarton}
        onTakeEmergencyLoan={handleTakeEmergencyLoan}
        onBuyGelBottle={handleBuyGelBottle}
        onTakeEmergencyGel={handleTakeEmergencyGel}
        onBuyUpgrade={handleBuyUpgrade}
        completedCases={save.completedCases}
        totalRevenue={save.totalRevenue}
        retakesCount={save.retakesCount}
      />

      {/* PATIENT ILLUSTRATED SCROLLABLE POSTURE MENU */}
      <PatientPostureMenu
        isOpen={patientMenuOpen}
        selectedPosture={selectedPosture}
        selectedRegion={selectedRegion}
        hasLeadShield={hasLeadShield}
        shieldUsed={shieldUsed}
        onSelectPosture={handleSelectPosture}
        onToggleShield={() => setShieldUsed((v) => !v)}
        onClose={() => setPatientMenuOpen(false)}
      />

      {/* PATIENT ANATOMICAL REGION & RIGHT/LEFT SIDE MENU */}
      <PatientRegionMenu
        isOpen={regionMenuOpen}
        selectedRegion={selectedRegion}
        selectedSide={selectedSide}
        onSelectRegionAndSide={(region, side) =>
          handleSelectRegion(region, side)
        }
        onClose={() => setRegionMenuOpen(false)}
      />

      {/* CLICKABLE PATIENT HAND REQUISITION FORM MODAL */}
      <PatientRequisitionModal
        isOpen={requisitionOpen}
        patient={activePatient}
        requestedExam={requestedExam}
        onClose={() => setRequisitionOpen(false)}
      />

      {/* ONE-TIME 24-HOUR CHALLENGES MODAL */}
      <ChallengesModal
        isOpen={challengesModalOpen}
        onClose={() => setChallengesModalOpen(false)}
        challenge={challenge100}
        nowMs={challengeNowMs}
        onStartChallenge={handleStartChallenge100}
      />

      {/* PERIODIC CENTER-SCREEN CHALLENGE ANNOUNCEMENT */}
      <ChallengeCenterAnnouncement
        isOpen={challengePromoOpen && challenge100.status === 'AVAILABLE'}
        onStart={handleStartChallenge100}
        onDismiss={() => setChallengePromoOpen(false)}
      />

      {/* CONTROL SETTINGS, GRAPHICS QUALITY & JOYSTICK POSITION MODAL */}
      <ControlSettingsModal
        isOpen={controlsModalOpen}
        onClose={() => setControlsModalOpen(false)}
        graphicsQuality={graphicsQuality}
        onChangeGraphicsQuality={updateGraphicsQuality}
        joystickConfig={joystickConfig}
        onChangeJoystickConfig={updateJoystickConfig}
        onResetJoystickConfig={() => {
          const def = getDefaultJoystickConfig();
          updateJoystickConfig(def);
          showToast(
            isAr
              ? 'تم إرجاع زر تحريك التقني للموقع الافتراضي.'
              : 'Joystick position reset to default.'
          );
        }}
        onStartFreeDrag={() => {
          const startCoords =
            joystickConfig.preset === 'custom'
              ? {x: joystickConfig.customX, y: joystickConfig.customY}
              : joystickConfig.preset === 'top-left'
                ? {x: 0.12, y: 0.28}
                : joystickConfig.preset === 'top-right'
                  ? {x: 0.88, y: 0.28}
                  : joystickConfig.preset === 'bottom-right'
                    ? {x: 0.88, y: 0.74}
                    : {x: 0.12, y: 0.74};
          setDraftJoystickCoords(startCoords);
          setControlsModalOpen(false);
          setIsRepositioningJoystick(true);
        }}
        brightness={brightness}
        onChangeBrightness={updateBrightness}
        onResetBrightness={() => {
          updateBrightness(DEFAULT_BRIGHTNESS);
          showToast(
            isAr
              ? 'تم إرجاع السطوع إلى الوضع الافتراضي.'
              : 'Brightness reset to default.'
          );
        }}
        appVersion={appUpdate.currentVersion}
        updateAvailable={appUpdate.updateAvailable}
        checkingUpdate={appUpdate.checking}
        updateOutcome={appUpdate.lastOutcome}
        onCheckForUpdates={() => {
          void appUpdate.checkForUpdates(true).then((outcome) => {
            if (outcome === 'update') {
              showToast(
                isAr
                  ? 'يتوفر تحديث جديد للعبة! اضغط "تحديث الآن".'
                  : 'New update found! Tap Update Now.'
              );
            } else if (outcome === 'up-to-date') {
              showToast(
                isAr
                  ? 'أنت تستخدم أحدث إصدار من اللعبة ✓'
                  : 'You are on the latest game version ✓'
              );
            } else {
              showToast(
                isAr
                  ? 'تعذر التحقق من التحديثات الآن، حاول مجدداً.'
                  : 'Could not check for updates right now.'
              );
            }
          });
        }}
        onApplyUpdate={() => {
          void handleApplyAppUpdate();
        }}
      />

      {/* MANDATORY GAME UPDATE MODAL (NON-DISMISSIBLE) */}
      {mandatoryUpdateOverlay}

      {/* END OF DAY FINANCIAL REPORT & NEW DAY MODAL */}
      <DaySummaryModal
        isOpen={daySummaryOpen}
        summary={activeDaySummary}
        currentCash={save.cash}
        hasWaitingRoom={hasWaitingRoom}
        dayHistory={save.dayHistory ?? []}
        onStartNewDay={handleStartNewDay}
      />

      {/* DAILY REWARD MODAL (IN-GAME LINK + CODE VERIFICATION + 24H COOLDOWN) */}
      <DailyRewardModal
        isOpen={dailyRewardModalOpen}
        uid={techProfile.uid}
        lastClaimTimestamp={save.dailyLastClaimTimestamp ?? 0}
        cash={save.cash}
        onRewardGranted={handleClaimDailyReward}
        onClose={() => setDailyRewardModalOpen(false)}
      />

      {/* ONLINE CO-OP SHARED CLINIC & 3D CHARACTER SKIN MODAL */}
      <OnlineCoopModal
        open={coopModalOpen}
        onClose={() => setCoopModalOpen(false)}
        soloCash={
          coopRoomCode && soloBackupRef.current
            ? soloBackupRef.current.save.cash
            : save.cash
        }
        ownedRoomCode={
          coopRoomCode && soloBackupRef.current
            ? soloBackupRef.current.save.ownedRoomCode
            : save.ownedRoomCode
        }
        initialSkin={playerSkin}
        skinConfirmed={skinConfirmed}
        inCoopMode={coopRoomCode !== null}
        activeRoomCode={coopRoomCode}
        activePartnerName={remotePlayers[0]?.name ?? null}
        busy={coopBusy}
        errorMsg={coopError}
        permissionDenied={coopPermDenied}
        onSaveSkin={handleSavePlayerSkin}
        onBuyPrivateClinic={handleBuyPrivateClinic}
        onOpenOwnedClinic={handleOpenOwnedClinic}
        onJoinFriendClinic={handleJoinFriendClinic}
        onExitCoopClinic={() => handleExitCoopClinic()}
      />

      {/* DESIGNER CREDIT MILESTONE POPUP (EVERY 10 COMPLETED PATIENTS) */}
      <DesignerCredit
        variant="milestone"
        open={designerPopupOpen}
        patientsMilestone={designerMilestoneCount}
        onClose={() => setDesignerPopupOpen(false)}
      />
      </div>
    </div>
  );
}
