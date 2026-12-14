export type BodyRegion =
  | 'head'
  | 'facial_bones'
  | 'nasal_bones'
  | 'soft_tissue_neck'
  | 'cervical'
  | 'thoracic'
  | 'lumbar'
  | 'chest'
  | 'ribs'
  | 'abdomen'
  | 'kidney'
  | 'pregnancy_abdomen'
  | 'liver_gallbladder'
  | 'cardiac_echo'
  | 'pelvis_bladder'
  | 'shoulder'
  | 'clavicle'
  | 'humerus'
  | 'elbow'
  | 'forearm'
  | 'wrist'
  | 'hand'
  | 'pelvis'
  | 'hip'
  | 'femur'
  | 'knee'
  | 'tibia_fibula'
  | 'ankle'
  | 'foot'
  | 'toes'
  | 'sacrum_coccyx';

export type BodySide = 'LEFT' | 'RIGHT' | 'NONE';

export type Modality = 'XRAY' | 'CT' | 'MRI' | 'ULTRASOUND';

export type ProjectionType =
  | 'PA'
  | 'AP'
  | 'LATERAL'
  | 'OBLIQUE'
  | 'AXIAL'
  | 'SAGITTAL'
  | 'SONOGRAM';

export type UltrasoundProbeType = 'CONVEX' | 'LINEAR' | 'PHASED';
export type UltrasoundScanPlane = 'LONGITUDINAL' | 'TRANSVERSE' | 'OBLIQUE';
export type UltrasoundMode = 'B_MODE' | 'COLOR_DOPPLER' | 'M_MODE';
export type UltrasoundTargetRegion =
  | 'kidney'
  | 'pregnancy_abdomen'
  | 'liver_gallbladder'
  | 'cardiac_echo'
  | 'pelvis_bladder';
export type UltrasoundHandTool = 'NONE' | 'GEL_BOTTLE' | 'PROBE';
export interface UltrasoundBodyPos {
  x: number;
  y: number;
}
export interface XrayCenterOffset {
  /** Longitudinal offset in meters (+ = Superior/Head, - = Inferior/Feet) */
  long: number;
  /** Transverse offset in meters (+ = +Z table/wall axis, - = -Z table/wall axis) */
  trans: number;
}
export type XraySidCm = 100 | 180;

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type ChallengeStatus = 'AVAILABLE' | 'ACTIVE' | 'COMPLETED' | 'EXPIRED';

export interface Challenge100State {
  status: ChallengeStatus;
  startedAt?: number;
  expiresAt?: number;
  patientsCompleted: number;
  rewardClaimed?: boolean;
  completedAt?: number;
}

export type PatientPosture =
  | 'SUPINE'
  | 'PRONE'
  | 'TABLE_LEFT_LAT'
  | 'TABLE_RIGHT_LAT'
  | 'TABLE_RPO'
  | 'TABLE_LPO'
  | 'ERECT_PA'
  | 'ERECT_AP'
  | 'ERECT_LEFT_LAT'
  | 'ERECT_RIGHT_LAT'
  | 'ERECT_RAO'
  | 'ERECT_LAO';

export interface TechProfile {
  uid: string;
  name: string;
  email: string;
}

export interface ExamProtocol {
  id: string;
  titleAr: string;
  titleEn: string;
  region: BodyRegion;
  regionLabelAr: string;
  sideRequired?: boolean;
  modality: Modality;
  modalityLabelAr: string;
  recommendedProjection: ProjectionType;
  projectionLabelAr: string;
  recommendedPosture: PatientPosture;
  postureLabelAr: string;
  kvpRange: [number, number];
  masRange: [number, number];
  frequencyRangeMhz?: [number, number];
  depthRangeCm?: [number, number];
  probeType?: string;
  rfFrequencyMhz?: number;
  magneticFieldTesla?: number;
  rfSequence?: string;
  baseFee: number;
  imagePath: string;
  clinicalTipAr: string;
}

export interface PatientCase {
  id: string;
  nameAr: string;
  age: number;
  isPediatric?: boolean;
  isPregnant?: boolean;
  gender: 'M' | 'F';
  characterId?: string;
  avatarPath: string;
  complaintAr: string;
  examId: string;
  requestedSide: BodySide;
  hasFracture?: boolean;
  findingAr: string;
  isUrgent: boolean;
  arrivedAt: number;
}

export interface ScanEvaluation {
  success: boolean;
  reasonCode:
    | 'OPTIMAL'
    | 'WRONG_REGION'
    | 'WRONG_SIDE'
    | 'WRONG_PROJECTION'
    | 'WRONG_POSTURE'
    | 'WRONG_CENTERING'
    | 'WRONG_SID'
    | 'UNDEREXPOSED'
    | 'OVEREXPOSED';
  titleAr: string;
  feedbackAr: string;
  targetRegionScanned: BodyRegion;
  targetSideScanned?: BodySide;
  exposureDelta: number; // < 0 underexposed, > 0 overexposed, 0 optimal
  baseEarned: number;
  safetyBonus: number;
  qualityBonus: number;
  totalEarned: number;
  xrEarned?: number;
  filmConsumed: number;
}

export interface CompletedCase {
  id: string;
  patientNameAr: string;
  patientAvatarPath?: string;
  patientAge?: number;
  examTitleAr: string;
  examImagePath?: string;
  modality: Modality;
  sideUsed?: BodySide;
  hasFracture?: boolean;
  findingAr: string;
  earned: number;
  xrEarned?: number;
  kvpUsed: number;
  masUsed: number;
  frequencyMhzUsed?: number;
  depthCmUsed?: number;
  shieldUsed: boolean;
  postureUsed?: PatientPosture;
  timestamp: number;
}

export type UpgradeId =
  | 'lead_shield'
  | 'area_radiation_monitor'
  | 'dosimeter_badge'
  | 'thyroid_collar'
  | 'lead_glass_barrier'
  | 'auto_processor'
  | 'immobilization_kit'
  | 'bucky_grid'
  | 'collimator_laser'
  | 'protocol_assist'
  | 'aec_sensor'
  | 'waiting_room'
  | 'ergonomic_table_pad'
  | 'tube_cooler'
  | 'hepa_sterilizer'
  | 'dry_laser_printer'
  | 'ai_pacs'
  | 'teleradiology_link'
  | 'digital_dr'
  | 'vip_lounge'
  | 'assistant_tech'
  | 'ct_scanner'
  | 'mri_suite';

export interface UpgradeItem {
  id: UpgradeId;
  titleAr: string;
  subtitleAr: string;
  descriptionAr: string;
  cost: number;
  installReward?: number;
  category: 'safety' | 'efficiency' | 'modality' | 'staff';
  benefitSummaryAr: string;
  imagePath: string;
  requiredPatientsServed?: number;
  comingSoon?: boolean;
}

export interface ClinicRank {
  id: string;
  titleAr: string;
  minRevenue: number;
  subtitleAr: string;
}

export type Language = 'ar' | 'en';

export type JoystickPreset =
  | 'bottom-left'
  | 'bottom-right'
  | 'top-left'
  | 'top-right'
  | 'custom';

export type JoystickSize = 'sm' | 'md' | 'lg';

export interface JoystickConfig {
  preset: JoystickPreset;
  size: JoystickSize;
  customX: number;
  customY: number;
}

export type TechLocation = 'ROOM' | 'BOOTH' | 'ULTRASOUND_ROOM';
export type CassetteState =
  | 'RACK'
  | 'IN_HAND'
  | 'TABLE_BUCKY'
  | 'WALL_BUCKY'
  | 'EXPOSED_IN_HAND'
  | 'IN_CR_READER';

export type ScreenMode = 'AUTH' | 'PLAYING';
export type WorkspaceTab = 'IMAGE' | 'LOG' | 'SHOP' | 'PROTOCOLS';

export interface DaySummaryRecord {
  dayNumber: number;
  patientsTarget: number;
  patientsCompleted: number;
  earned: number;
  xrEarned?: number;
  spentPurchases: number;
  spentExpenses: number;
  doctorDeduction: number;
  netProfit: number;
  retakes: number;
  filmsUsed: number;
  endedAt: number;
}

export interface ClinicSaveState {
  cash: number;
  totalRevenue: number;
  xrPoints?: number;
  totalXrEarned?: number;
  films: number;
  gelUses?: number;
  cartonsBought: number;
  patientsServed: number;
  retakesCount: number;
  filmDebt: number;
  ownedUpgrades: UpgradeId[];
  completedCases: CompletedCase[];
  soundEnabled: boolean;
  updatedAt?: number;
  currentDay?: number;
  dailyTargetPatients?: number;
  dailyPatientsHandled?: number;
  dailyEarned?: number;
  dailyXrEarned?: number;
  dailySpentPurchases?: number;
  dailySpentExpenses?: number;
  dailyRetakes?: number;
  dailyFilmsUsed?: number;
  dayCompletedAwaitingNext?: boolean;
  dayHistory?: DaySummaryRecord[];
  challenge100?: Challenge100State;
  dailyLastClaimTimestamp?: number;
}
