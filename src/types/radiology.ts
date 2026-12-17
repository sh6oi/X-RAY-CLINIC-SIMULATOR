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
  isAdmin?: boolean;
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
  | 'rolling_lead_barrier'
  | 'pediatric_gonadal_set'
  | 'door_interlock_beacon'
  | 'barium_wall_lining'
  | 'digital_dap_meter'
  | 'wireless_scatter_pod'
  | 'ceiling_acrylic_shield'
  | 'dose_audit_logger'
  | 'negative_pressure_lock'
  | 'rad_decon_station'
  | 'hospital_faraday_vault'
  | 'auto_processor'
  | 'immobilization_kit'
  | 'bucky_grid'
  | 'collimator_laser'
  | 'protocol_assist'
  | 'aec_sensor'
  | 'waiting_room'
  | 'ergonomic_table_pad'
  | 'tube_cooler'
  | 'dry_laser_printer'
  | 'ai_pacs'
  | 'wireless_footswitch'
  | 'digital_angle_caliper'
  | 'heated_gel_warmer'
  | 'carbon_floating_table'
  | 'dual_track_suspension'
  | 'panel_battery_dock'
  | 'cassette_barcode_hub'
  | 'motorized_wall_bucky'
  | 'hf_inverter_generator'
  | 'ergonomic_dual_console'
  | 'acoustic_room_panels'
  | 'qa_calibration_phantom'
  | 'dicom_fiber_archive'
  | 'robotic_tube_stand'
  | 'teleradiology_link'
  | 'digital_dr'
  | 'vip_lounge'
  | 'probe_sanitizer_uv'
  | 'cardiac_phased_probe'
  | 'portable_ward_xray'
  | 'mammography_addon'
  | 'c_arm_fluoroscopy'
  | 'dexa_bone_scanner'
  | 'dental_opg_ceph'
  | 'color_doppler_4d'
  | 'oled_diagnostic_bank'
  | 'cbct_orthopedic_3d'
  | 'angio_workstation'
  | 'pacs_cloud_cluster'
  | 'contrast_power_pump'
  | 'trauma_resus_bay'
  | 'hepa_sterilizer'
  | 'triage_coordinator'
  | 'infection_ctrl_nurse'
  | 'biomed_calib_eng'
  | 'pediatric_comfort_aid'
  | 'consultant_radiologist'
  | 'night_shift_support'
  | 'qa_accreditation_dir'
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

export type ScreenMode = 'AUTH' | 'PLAYING' | 'ADMIN';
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
  appliedGrants?: string[];
  ownedRoomCode?: string;
  playerSkin?: PlayerSkinConfig;
}

export type PlayerGender = 'M' | 'F';
export type PlayerBodyShape = 'slim' | 'average' | 'athletic' | 'broad';
export type PlayerFaceShape = 'oval' | 'round' | 'angular' | 'narrow';
export type PlayerFacialHair =
  | 'none'
  | 'stubble'
  | 'mustache'
  | 'beard'
  | 'full_beard';
export type PlayerGlassesStyle = 'none' | 'rect' | 'round';
export type PlayerOutfitPreset =
  | 'scrubs_classic'
  | 'lab_coat'
  | 'oxford_clinic'
  | 'polo_uniform'
  | 'knit_sweater'
  | 'modest_tunic'
  | 'cardigan_blouse';

export interface PlayerSkinConfig {
  gender: PlayerGender;
  bodyShape: PlayerBodyShape;
  faceShape: PlayerFaceShape;
  skinTone: number; // 0..5
  eyeColor: number; // 0..6
  hairStyle: number; // 0..7
  hairColor: number; // 0..7
  hijabColor: number; // 0..7
  facialHair: PlayerFacialHair;
  glasses: PlayerGlassesStyle;
  earrings: boolean;
  outfitStyle: PlayerOutfitPreset;
  longSleeves: boolean;
  topColor: number; // 0..9
  pantsColor: number; // 0..5
  shoeColor: number; // 0..4
}

export interface CoopPlayerShoveEvent {
  id: string;
  targetUid: string;
  dx: number;
  dz: number;
  ts: number;
}

export interface RemotePlayerPresence {
  uid: string;
  name: string;
  skin: PlayerSkinConfig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  location: TechLocation;
  moving: boolean;
  online: boolean;
  lastSeen: number;
  isHost?: boolean;
  lastShove?: CoopPlayerShoveEvent;
}

export interface SharedRoomMeta {
  code: string;
  hostUid: string;
  hostName: string;
  createdAt: number;
  isOpen: boolean;
  sessionVersion: number;
}

export interface SharedRoomSessionState {
  queue: PatientCase[];
  activePatientId: string | null;
  selectedRegion: BodyRegion;
  selectedSide: BodySide;
  selectedPosture: PatientPosture;
  selectedProjection: ProjectionType;
  kvp: number;
  mas: number;
  shieldUsed: boolean;
  breathHeld: boolean;
  xrayCenterOffset: XrayCenterOffset;
  selectedSidCm: XraySidCm;
  doorClosed: boolean;
  ctDoorOpen: boolean;
  mriDoorOpen: boolean;
  usDoorOpen: boolean;
  cassetteState: CassetteState;
  crExposedPending: boolean;
  usTargetRegion: UltrasoundTargetRegion;
  usProbeType: UltrasoundProbeType;
  usGelApplied: boolean;
  usProbePlaced: boolean;
  usProbePos: UltrasoundBodyPos;
  usFrequencyMhz: number;
  usDepthCm: number;
  caseApproved: boolean;
  currentEvaluation?: ScanEvaluation | null;
  capturedPosture?: PatientPosture | null;
  capturedProjection?: ProjectionType | null;
  capturedSide?: BodySide | null;
  updatedByUid: string;
  updatedByName?: string;
  updatedAt: number;
}

