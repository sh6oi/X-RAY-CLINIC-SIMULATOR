import React, {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  BodyRegion,
  BodySide,
  CassetteState,
  ExamProtocol,
  GraphicsQuality,
  Language,
  PatientCase,
  PatientPosture,
  TechLocation,
  UltrasoundBodyPos,
  UltrasoundHandTool,
  UltrasoundTargetRegion,
  UpgradeId,
  XrayCenterOffset,
  XraySidCm,
} from '../types/radiology';
import {
  CLINIC_ROOM_IMAGE,
  ULTRASOUND_TARGET_SPOTS,
  XRAY_CENTER_MAX_OFFSET_M,
  getUltrasoundProbeMetrics,
  getXrayCenterMetrics,
  getXrayCollimatorFieldSize,
  isUltrasoundProbeAligned,
} from '../data/radiologyData';
import {
  POSTURE_SHORT_I18N,
  formatRegionWithSide,
  isBilateralRegion,
} from '../i18n/translations';
import {getElementStageRect, toStagePoint} from '../utils/stageViewport';
import {
  getRealisticPatientTextures,
  getSharedAnatomyMaps,
  resolvePatientVisualProfile,
} from '../utils/realisticPatientTextures';

export type SceneTargetAction =
  | {type: 'REGION'; region: BodyRegion; side?: BodySide}
  | {type: 'PATIENT_BODY'}
  | {type: 'PATIENT_POSTURES'}
  | {type: 'PATIENT_REQUISITION'}
  | {type: 'CASSETTE_RACK'}
  | {type: 'TABLE_BUCKY'}
  | {type: 'WALL_BUCKY'}
  | {type: 'CR_READER'}
  | {type: 'DOOR'}
  | {type: 'WAITING_DOOR'}
  | {type: 'CT_DOOR'}
  | {type: 'MRI_DOOR'}
  | {type: 'ULTRASOUND_DOOR'}
  | {type: 'ULTRASOUND_MACHINE'}
  | {type: 'US_GEL_BOTTLE'}
  | {type: 'US_PROBE_HOLSTER'}
  | {type: 'US_TARGET_SPOT'}
  | {type: 'CONSOLE'}
  | {type: 'PC'};

interface RadiologyRoom3DProps {
  patient: PatientCase | null;
  waitingPatients?: PatientCase[];
  requestedExam: ExamProtocol;
  selectedRegion: BodyRegion;
  selectedSide: BodySide;
  selectedPosture: PatientPosture;
  techLocation: TechLocation;
  doorClosed: boolean;
  ctDoorOpen: boolean;
  mriDoorOpen: boolean;
  usDoorOpen: boolean;
  usGelApplied?: boolean;
  usHandTool?: UltrasoundHandTool;
  usProbePlaced?: boolean;
  usProbePos?: UltrasoundBodyPos;
  usTargetRegion?: UltrasoundTargetRegion;
  cassetteState: CassetteState;
  crExposedPending: boolean;
  isDeveloping: boolean;
  hasDR: boolean;
  shieldUsed: boolean;
  patientPrepped: boolean;
  isExposing: boolean;
  patientSpeech: string | null;
  language: Language;
  brightness?: number;
  graphicsQuality?: GraphicsQuality;
  paused?: boolean;
  ownedUpgrades: UpgradeId[];
  joystickRef: React.MutableRefObject<{x: number; y: number}>;
  xrayCenterOffset?: XrayCenterOffset;
  xraySidCm?: XraySidCm;
  kvp?: number;
  mas?: number;
  onTechZoneChange?: (loc: TechLocation) => void;
  onSceneInteract: (action: SceneTargetAction) => void;
  onUsProbeTouchMove?: (pos: UltrasoundBodyPos, placeIfNeeded: boolean) => void;
  onXrayCenterMove?: (offset: XrayCenterOffset) => void;
}

interface HotspotLocalMeta {
  id: BodyRegion;
  erectWorldY: number;
  tableWorldX: number;
  lateralOffset: number;
}

const ANATOMY_SPOTS: HotspotLocalMeta[] = [
  {id: 'head', erectWorldY: 1.72, tableWorldX: -0.78, lateralOffset: 0},
  {id: 'facial_bones', erectWorldY: 1.66, tableWorldX: -0.73, lateralOffset: 0},
  {id: 'nasal_bones', erectWorldY: 1.68, tableWorldX: -0.75, lateralOffset: 0},
  {id: 'soft_tissue_neck', erectWorldY: 1.54, tableWorldX: -0.57, lateralOffset: 0},
  {id: 'cervical', erectWorldY: 1.52, tableWorldX: -0.56, lateralOffset: 0},
  {id: 'clavicle', erectWorldY: 1.44, tableWorldX: -0.45, lateralOffset: 0.14},
  {id: 'shoulder', erectWorldY: 1.4, tableWorldX: -0.44, lateralOffset: 0.24},
  {id: 'chest', erectWorldY: 1.28, tableWorldX: -0.32, lateralOffset: 0},
  {id: 'ribs', erectWorldY: 1.28, tableWorldX: -0.32, lateralOffset: 0.16},
  {id: 'thoracic', erectWorldY: 1.28, tableWorldX: -0.32, lateralOffset: 0},
  {id: 'humerus', erectWorldY: 1.24, tableWorldX: -0.26, lateralOffset: 0.26},
  {id: 'elbow', erectWorldY: 1.12, tableWorldX: -0.14, lateralOffset: 0.28},
  {id: 'lumbar', erectWorldY: 1.04, tableWorldX: -0.08, lateralOffset: 0},
  {id: 'abdomen', erectWorldY: 1.04, tableWorldX: -0.08, lateralOffset: 0},
  {id: 'kidney', erectWorldY: 1.04, tableWorldX: -0.08, lateralOffset: 0},
  {id: 'pregnancy_abdomen', erectWorldY: 0.98, tableWorldX: -0.02, lateralOffset: 0},
  {id: 'liver_gallbladder', erectWorldY: 1.12, tableWorldX: -0.16, lateralOffset: 0.08},
  {id: 'cardiac_echo', erectWorldY: 1.26, tableWorldX: -0.3, lateralOffset: -0.06},
  {id: 'pelvis_bladder', erectWorldY: 0.88, tableWorldX: 0.08, lateralOffset: 0},
  {id: 'forearm', erectWorldY: 1.0, tableWorldX: -0.02, lateralOffset: 0.3},
  {id: 'wrist', erectWorldY: 0.9, tableWorldX: 0.12, lateralOffset: 0.32},
  {id: 'hand', erectWorldY: 0.84, tableWorldX: 0.18, lateralOffset: 0.34},
  {id: 'pelvis', erectWorldY: 0.86, tableWorldX: 0.1, lateralOffset: 0},
  {id: 'sacrum_coccyx', erectWorldY: 0.86, tableWorldX: 0.1, lateralOffset: 0},
  {id: 'hip', erectWorldY: 0.84, tableWorldX: 0.14, lateralOffset: 0.14},
  {id: 'femur', erectWorldY: 0.66, tableWorldX: 0.34, lateralOffset: 0.13},
  {id: 'knee', erectWorldY: 0.5, tableWorldX: 0.54, lateralOffset: 0.12},
  {id: 'tibia_fibula', erectWorldY: 0.3, tableWorldX: 0.74, lateralOffset: 0.12},
  {id: 'ankle', erectWorldY: 0.12, tableWorldX: 0.92, lateralOffset: 0.12},
  {id: 'foot', erectWorldY: 0.08, tableWorldX: 0.96, lateralOffset: 0.12},
  {id: 'toes', erectWorldY: 0.06, tableWorldX: 1.0, lateralOffset: 0.12},
];

const ERECT_STAND_X = 2.65;
const ERECT_PATIENT_X = 2.32;
const ERECT_Z = -0.35;
const US_BED_X = 5.1;
const US_BED_Z = -7.45;

// Reusable math helpers outside animation loop (zero GC)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _headWorldPos = new THREE.Vector3();
const _headProj = new THREE.Vector3();
const _usLocalHit = new THREE.Vector3();
const _xrayDragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.03);
const _xrayDragHitPt = new THREE.Vector3();
const _xrayPlaneNormal = new THREE.Vector3();
const _xrayDragRaycaster = new THREE.Raycaster();

function canStandAt(
  x: number,
  z: number,
  doorClosed: boolean,
  canEnterCt: boolean,
  canEnterMri: boolean,
  canEnterWaiting: boolean,
  canEnterUs: boolean
): boolean {
  // North Wing Rooms (z < -5.0): Waiting Room (west) & Separate Ultrasound Suite (east)
  if (z < -5.0) {
    // Separate Ultrasound Suite (x: +1.50 .. +7.10, z: -8.90 .. -5.00)
    if (x >= 1.25) {
      if (x < 1.5 || x > 7.1 || z < -8.9) return false;
      // Avoid Ultrasound Examination Bed (centered at 5.10, -7.45)
      if (x >= 3.9 && x <= 6.3 && z >= -8.02 && z <= -6.86) return false;
      // Avoid Ultrasound Machine Cart (centered at 3.45, -7.12)
      if (x >= 2.95 && x <= 3.95 && z >= -7.62 && z <= -6.62) return false;
      return true;
    }

    // Patient Waiting Room (north of waiting glass wall, x < 1.25)
    if (!canEnterWaiting) return false;
    if (x < -4.95 || x > 0.9 || z < -8.42) return false;
    // Avoid waiting room bench & reception desk
    if (z <= -6.82 && x >= -4.05 && x <= -0.15) return false;
    if (x < -4.15 && z < -5.85) return false;
    return true;
  }

  // North Wall Door Thresholds (z = -5.0 .. -4.60): Waiting Room Door | Ultrasound Suite Door
  if (z >= -5.0 && z < -4.6) {
    if (x >= -2.72 && x <= -1.52) {
      return canEnterWaiting;
    }
    if (x >= 1.78 && x <= 2.84) {
      return canEnterUs;
    }
    return false;
  }

  // Enlarged Main X-Ray Exam Room interior (-4.60 <= z <= 1.86, -5.05 <= x <= 7.05)
  if (z <= 1.86) {
    if (x < -5.05 || x > 7.05 || z < -4.6) return false;
    // Avoid walking inside solid X-ray table core
    if (Math.abs(x) < 1.48 && Math.abs(z) < 0.56) return false;
    // Avoid cassette storage rack at (-3.20, -1.55)
    if (x >= -3.72 && x <= -2.68 && z >= -1.94 && z <= -1.16) return false;
    return true;
  }

  // South Partition threshold (z = 1.86..2.24): Booth Door | CT Suite Door | MRI Suite Door
  if (z > 1.86 && z < 2.24) {
    if (x >= -1.46 && x <= -0.56) {
      return !doorClosed;
    }
    if (x >= -0.14 && x <= 0.94) {
      return canEnterCt;
    }
    if (x >= 3.62 && x <= 4.7) {
      return canEnterMri;
    }
    return false;
  }

  // South wing rooms (z >= 2.24)
  if (z >= 2.24) {
    // 1. Expanded Control Booth (x: -6.88 .. -0.64, z: 2.24 .. 7.38)
    if (x <= -0.64) {
      if (x < -6.88 || z > 7.38) return false;
      // Main workstation desk bay
      if (x >= -5.65 && x <= -1.66 && z < 3.14) return false;
      // West L-wing desk return
      if (x >= -6.22 && x <= -5.22 && z >= 2.4 && z <= 5.05) return false;
      // PACS server rack (SW corner)
      if (x <= -5.78 && z >= 6.45) return false;
      // Rear clinical storage credenza
      if (x >= -4.2 && x <= -1.45 && z >= 6.72) return false;
      return true;
    }

    // 2. Monumental CT Scanner Suite (x: -0.34 .. 3.24, z: 2.24 .. 7.42)
    if (x >= -0.34 && x <= 3.24) {
      if (!canEnterCt || z > 7.42) return false;
      // Avoid walking into colossal CT gantry & patient couch core
      if (x >= 0.14 && x <= 2.82 && z >= 3.3 && z <= 6.15) return false;
      return true;
    }

    // 3. Monumental MRI Suite (x: 3.64 .. 7.12, z: 2.24 .. 7.42)
    if (x >= 3.64 && x <= 7.12) {
      if (!canEnterMri || z > 7.42) return false;
      // Avoid walking into colossal MRI cryogenic bore & couch core
      if (x >= 4.08 && x <= 6.74 && z >= 3.2 && z <= 6.45) return false;
      return true;
    }
  }

  return false;
}

function isErectPosture(posture: PatientPosture): boolean {
  return posture.startsWith('ERECT_');
}

function getTargetBodyYaw(posture: PatientPosture): number {
  switch (posture) {
    case 'SUPINE':
    case 'ERECT_PA':
      return Math.PI / 2;
    case 'PRONE':
    case 'ERECT_AP':
      return -Math.PI / 2;
    case 'TABLE_RIGHT_LAT':
    case 'ERECT_LEFT_LAT':
      return 0;
    case 'TABLE_LEFT_LAT':
    case 'ERECT_RIGHT_LAT':
      return Math.PI;
    case 'ERECT_RAO':
      return (3 * Math.PI) / 4;
    case 'TABLE_RPO':
      return Math.PI / 4;
    case 'ERECT_LAO':
      return Math.PI / 4;
    case 'TABLE_LPO':
      return (3 * Math.PI) / 4;
  }
}

function dampAngle(
  current: number,
  target: number,
  lambda: number,
  delta: number
): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * delta));
}

function createTileFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);
  // Calm architectural clinical terrazzo-vinyl floor (clean light slate-stone)
  ctx.fillStyle = '#536475';
  ctx.fillRect(0, 0, 1024, 1024);

  const tiles = 4;
  const step = 1024 / tiles;
  for (let gx = 0; gx < tiles; gx++) {
    for (let gy = 0; gy < tiles; gy++) {
      const tx = gx * step;
      const ty = gy * step;
      const toneShift = (gx + gy) % 2 === 0;
      const tileGrad = ctx.createLinearGradient(tx, ty, tx + step, ty + step);
      tileGrad.addColorStop(
        0,
        toneShift ? '#7c8d9e' : '#718293'
      );
      tileGrad.addColorStop(
        1,
        toneShift ? '#708192' : '#667788'
      );
      ctx.fillStyle = tileGrad;
      ctx.fillRect(tx + 3, ty + 3, step - 6, step - 6);

      // Subtle architectural bevel highlight on tile edge
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx + 4, ty + 4, step - 8, step - 8);
    }
  }

  // Fine medical terrazzo mineral flecks for tactile floor realism
  for (let i = 0; i < 240; i++) {
    const fx = (i * 197 + (i % 7) * 31) % 1024;
    const fy = (i * 283 + (i % 11) * 23) % 1024;
    const sz = i % 3 === 0 ? 3 : 2;
    ctx.fillStyle =
      i % 4 === 0
        ? 'rgba(241, 245, 249, 0.14)'
        : i % 4 === 1
          ? 'rgba(51, 65, 85, 0.16)'
          : 'rgba(148, 163, 184, 0.12)';
    ctx.fillRect(fx, fy, sz, sz);
  }

  // Subtle translucent mineral veining across vinyl slabs
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.08)';
  ctx.lineWidth = 2;
  for (let v = 0; v < 14; v++) {
    const startX = (v * 181) % 1024;
    const startY = (v * 257) % 1024;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.bezierCurveTo(
      startX + 42,
      startY + 20,
      startX + 86,
      startY - 14,
      startX + 132,
      startY + 28
    );
    ctx.stroke();
  }

  // Clean hairline satin weld seams
  ctx.strokeStyle = '#475768';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 1024; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWallChartTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0F2233';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#2DD4BF';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 488, 360);
  ctx.fillStyle = '#153147';
  ctx.fillRect(24, 24, 464, 52);
  ctx.fillStyle = '#ECFEFF';
  ctx.font = 'bold 23px sans-serif';
  ctx.fillText('CLINICAL RADIOGRAPHY GUIDE', 42, 58);

  // Stylized spine & thorax schematic on chart
  ctx.strokeStyle = '#5EEAD4';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 96, 190, 248);
  ctx.beginPath();
  ctx.ellipse(131, 168, 54, 42, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let v = 0; v < 7; v++) {
    ctx.strokeRect(119, 218 + v * 16, 24, 10);
  }

  // Right protocol readout blocks
  const cards = [
    ['CHEST PA', '110-125 kVp · ERECT'],
    ['C-SPINE LAT', '70-80 kVp · ERECT'],
    ['LUMBAR AP', '78-88 kVp · SUPINE'],
  ];
  cards.forEach(([title, sub], idx) => {
    const y = 96 + idx * 86;
    ctx.fillStyle = '#16344B';
    ctx.fillRect(246, y, 232, 72);
    ctx.strokeStyle = '#14B8A6';
    ctx.lineWidth = 2;
    ctx.strokeRect(246, y, 232, 72);
    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 19px monospace';
    ctx.fillText(title, 264, y + 30);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '15px monospace';
    ctx.fillText(sub, 264, y + 55);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSuiteHeaderTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0F2233';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#2DD4BF';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 88);
  ctx.fillStyle = '#99F6E4';
  ctx.font = 'bold 27px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RADIOLOGY SUITE 01 · DIGITAL X-RAY', 256, 46);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('SHIELDED CONTROL & DIAGNOSTIC IMAGING', 256, 74);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
  grad.addColorStop(0, 'rgba(3, 7, 14, 0.72)');
  grad.addColorStop(0.58, 'rgba(3, 7, 14, 0.28)');
  grad.addColorStop(1, 'rgba(3, 7, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLightboxTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#071422';
  ctx.fillRect(0, 0, 512, 256);
  [28, 184, 340].forEach((fx, idx) => {
    const grad = ctx.createRadialGradient(fx + 72, 128, 10, fx + 72, 128, 82);
    grad.addColorStop(0, 'rgba(186, 230, 253, 0.92)');
    grad.addColorStop(1, 'rgba(14, 116, 144, 0.32)');
    ctx.fillStyle = grad;
    ctx.fillRect(fx, 28, 144, 200);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.strokeRect(fx, 28, 144, 200);
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.88)';
    ctx.lineWidth = 3;
    if (idx === 0) {
      ctx.beginPath();
      ctx.moveTo(fx + 72, 52);
      ctx.lineTo(fx + 72, 195);
      ctx.stroke();
      for (let r = 0; r < 5; r++) {
        ctx.beginPath();
        ctx.ellipse(fx + 72, 72 + r * 20, 42 - r * 2, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (idx === 1) {
      for (let v = 0; v < 7; v++) {
        ctx.strokeRect(fx + 60, 55 + v * 21, 24, 14);
      }
    } else {
      for (let f = -2; f <= 2; f++) {
        ctx.beginPath();
        ctx.moveTo(fx + 72 + f * 6, 165);
        ctx.lineTo(fx + 72 + f * 12, 70 + Math.abs(f) * 10);
        ctx.stroke();
      }
    }
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDetectorPanelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  // Carbon-weave dark DR imaging plate surface
  ctx.fillStyle = '#0c1522';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 512; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Outer active matrix frame + inner field size markers
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 472, 472);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(64, 64, 384, 384);
  ctx.strokeRect(112, 112, 288, 288);

  // Centering crosshair & graduated millimeter tick marks
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(256, 30);
  ctx.lineTo(256, 482);
  ctx.moveTo(30, 256);
  ctx.lineTo(482, 256);
  ctx.stroke();

  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  for (let t = 56; t <= 456; t += 20) {
    const tickLen = (t - 256) % 40 === 0 ? 12 : 6;
    ctx.beginPath();
    ctx.moveTo(256 - tickLen, t);
    ctx.lineTo(256 + tickLen, t);
    ctx.moveTo(t, 256 - tickLen);
    ctx.lineTo(t, 256 + tickLen);
    ctx.stroke();
  }

  // Three golden-amber AEC Ionization Chambers with sensor leads
  const aecPads = [
    {x: 132, y: 120, w: 78, h: 98},
    {x: 302, y: 120, w: 78, h: 98},
    {x: 217, y: 274, w: 78, h: 98},
  ];
  aecPads.forEach((p) => {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#FCD34D';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('AEC', p.x + p.w / 2, p.y + p.h / 2 + 5);
  });

  // Top & Bottom calibration labels
  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CSI DR RECEPTOR · 43×43 CM CARBON GRID', 256, 48);
  ctx.fillStyle = '#6EE7B7';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('LEFT ◄  CENTERING  ► RIGHT', 256, 478);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPcScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);
  ctx.fillStyle = '#080e16';
  ctx.fillRect(0, 0, 1024, 640);

  // Top PACS Header Strip
  ctx.fillStyle = '#111d2c';
  ctx.fillRect(0, 0, 1024, 46);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 45, 1024, 2);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('PACS DIAGNOSTIC VIEWER · 5MP MONOCHROME', 24, 29);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('W: 1600  L: -500  PA CHEST', 750, 29);

  // Left Checkbox / Thumbnail Strip
  for (let i = 0; i < 7; i++) {
    const ty = 86 + i * 54;
    ctx.strokeStyle = i === 1 ? '#38bdf8' : '#334155';
    ctx.lineWidth = i === 1 ? 3 : 2;
    ctx.strokeRect(28, ty, 32, 32);
    if (i === 1) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fillRect(28, ty, 32, 32);
    }
  }
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('SERIES: PA-ERECT', 84, 96);
  ctx.fillText('PROTOCOL: CXR-STD', 84, 118);

  // Center Radiograph Chest Silhouette (Spine, Ribcage, Cardiac Shadow)
  const chestGrad = ctx.createRadialGradient(512, 340, 30, 512, 340, 220);
  chestGrad.addColorStop(0, 'rgba(226, 232, 240, 0.26)');
  chestGrad.addColorStop(0.6, 'rgba(148, 163, 184, 0.08)');
  chestGrad.addColorStop(1, 'rgba(8, 14, 22, 0.0)');
  ctx.fillStyle = chestGrad;
  ctx.fillRect(240, 110, 540, 460);

  // Vertebral column
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.92)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(512, 160);
  ctx.lineTo(512, 515);
  ctx.stroke();

  // Cardiac shadow
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.beginPath();
  ctx.ellipse(542, 395, 42, 62, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Bilateral curved ribs
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.88)';
  ctx.lineWidth = 8;
  for (let r = 0; r < 6; r++) {
    const ry = 205 + r * 44;
    const rx = 128 - Math.abs(r - 2.5) * 14;
    ctx.beginPath();
    ctx.ellipse(512, ry, rx, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Right-side measurement ruler & L marker
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('L', 915, 130);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(960, 155);
  ctx.lineTo(960, 505);
  ctx.stroke();
  for (let t = 0; t <= 10; t++) {
    const ty = 155 + t * 35;
    ctx.beginPath();
    ctx.moveTo(t % 5 === 0 ? 942 : 950, ty);
    ctx.lineTo(960, ty);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPcSecondaryScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 340;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#09131e';
  ctx.fillRect(0, 0, 512, 340);

  // Header bar
  ctx.fillStyle = '#143352';
  ctx.fillRect(0, 0, 512, 40);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('RADIOLOGY WORKSTATION · RIS WORKLIST', 18, 26);

  // Table headers
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('ID     PATIENT          EXAM PROTOCOL      kVp   mAs   STATUS', 18, 66);
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(16, 74, 480, 2);

  const rows = [
    {id: '041', name: 'Patient #1', exam: 'CHEST PA ERECT', kvp: '120', mas: '3.2', status: 'DONE', active: false},
    {id: '042', name: 'Patient #2', exam: 'CHEST PA / LAT', kvp: '115', mas: '4.0', status: 'IN PROGRESS', active: true},
    {id: '043', name: 'Patient #3', exam: 'C-SPINE AP/LAT', kvp: '75', mas: '12.0', status: 'WAITING', active: false},
    {id: '044', name: 'Patient #4', exam: 'L-SPINE AP', kvp: '80', mas: '25.0', status: 'WAITING', active: false},
    {id: '045', name: 'Patient #5', exam: 'PELVIS AP', kvp: '80', mas: '22.0', status: 'SCHEDULED', active: false},
    {id: '046', name: 'Patient #6', exam: 'KNEE JOINT AP', kvp: '65', mas: '6.3', status: 'SCHEDULED', active: false},
  ];
  rows.forEach((r, i) => {
    const y = 84 + i * 36;
    if (r.active) {
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(16, y, 480, 30);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.strokeRect(16, y, 480, 30);
    } else {
      ctx.fillStyle = i % 2 === 0 ? '#0d1b2a' : '#0a1624';
      ctx.fillRect(16, y, 480, 30);
    }
    ctx.fillStyle = r.active ? '#f0f9ff' : '#cbd5e1';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(
      `${r.id}    ${r.name.padEnd(13)}  ${r.exam.padEnd(16)}  ${r.kvp.padEnd(4)}  ${r.mas.padEnd(5)} ${r.status}`,
      22,
      y + 19
    );
  });

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('DICOM SERVER: ONLINE · PACS ARCHIVE: 99.8% FREE · CR-X LINKED', 18, 324);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createConsoleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0c1826';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, 502, 246);

  // Header strip matching reference console screen
  ctx.fillStyle = '#152b45';
  ctx.fillRect(12, 12, 488, 36);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('X-RAY GENERATOR CONTROL · APR MODE', 24, 35);
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('READY', 438, 35);

  // Two large crisp parameter cards (TUBE VOLTAGE kVp | EXPOSURE PRODUCT mAs)
  const cards = [
    {label: 'TUBE VOLTAGE', val: '72', unit: 'kVp', unitCol: '#38bdf8', x: 20},
    {label: 'EXPOSURE PRODUCT', val: '16', unit: 'mAs', unitCol: '#fbbf24', x: 266},
  ];
  cards.forEach((c) => {
    ctx.fillStyle = '#0a1420';
    ctx.fillRect(c.x, 62, 226, 174);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.strokeRect(c.x, 62, 226, 174);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(c.label, c.x + 18, 92);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 82px monospace';
    ctx.fillText(c.val, c.x + 22, 192);

    ctx.fillStyle = c.unitCol;
    ctx.font = 'bold 26px monospace';
    ctx.fillText(c.unit, c.x + 148, 192);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDoorSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('X-RAY ROOM', 128, 56);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('LEAD SHIELDED', 128, 94);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoomHeaderPlaqueTexture(
  titleAr: string,
  subtitleEn: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#091526';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 118);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 34px Tahoma, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(titleAr, 256, 58);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 21px monospace';
  ctx.fillText(subtitleEn, 256, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrReaderTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#08111c';
  ctx.fillRect(0, 0, 256, 80);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 250, 74);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('DIGITIZING CASSETTE...', 16, 31);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(16, 46, 224, 16);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(16, 46, 152, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 256, 256);

  // Top sky-blue label band
  ctx.fillStyle = '#7dd3fc';
  ctx.fillRect(24, 16, 208, 30);
  ctx.fillStyle = '#0369a1';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CR IMAGING PLATE', 128, 36);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('35 × 43 cm', 128, 76);

  // Barcode stripes
  ctx.fillStyle = '#334155';
  for (let i = 0; i < 24; i++) {
    const bw = i % 3 === 0 ? 4 : 2;
    ctx.fillRect(46 + i * 7, 102, bw, 36);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaitingTvTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#071324';
  ctx.fillRect(0, 0, 512, 288);
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 276);
  ctx.fillStyle = '#112947';
  ctx.fillRect(16, 16, 480, 62);
  ctx.fillStyle = '#FDE68A';
  ctx.font = 'bold 28px Tahoma, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('صالة الانتظار · WAITING ROOM', 256, 56);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 24px Tahoma, Arial, sans-serif';
  ctx.fillText('يرجى الانتظار لحين مناداة اسمك للدخول', 256, 138);
  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('RADIOLOGY DEPARTMENT · QUEUE DISPLAY', 256, 198);
  ctx.fillStyle = '#10B981';
  ctx.fillRect(110, 224, 292, 36);
  ctx.fillStyle = '#052E16';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('EXAM ROOM 01: IN SESSION', 256, 248);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDoorStatusBadgeTexture(
  titleAr: string,
  statusAr: string,
  isLocked: boolean,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = isLocked ? '#1E1116' : '#0B2320';
  ctx.fillRect(0, 0, 384, 192);
  ctx.strokeStyle = isLocked ? '#EF4444' : '#10B981';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 372, 180);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px Tahoma, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(titleAr, 192, 66);

  ctx.fillStyle = isLocked ? '#FCA5A5' : '#6EE7B7';
  ctx.font = 'bold 24px Tahoma, Arial, sans-serif';
  ctx.fillText(statusAr, 192, 116);

  ctx.fillStyle = isLocked ? '#F87171' : accentHex;
  ctx.font = 'bold 18px Tahoma, Arial, sans-serif';
  ctx.fillText(isLocked ? 'اشترِ الجهاز من المتجر للفتح' : 'انقر لفتح أو إغلاق الباب', 192, 158);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawTubeHeadDisplayCanvas(
  canvas: HTMLCanvasElement,
  opts: {
    sidCm: number;
    kvp: number;
    mas: number;
    aligned: boolean;
    isXray: boolean;
  }
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#06111e';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = opts.aligned ? '#10B981' : '#14B8A6';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 240);

  // Header strip
  ctx.fillStyle = '#0F2942';
  ctx.fillRect(18, 18, 476, 46);
  ctx.fillStyle = '#5EEAD4';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`HV TUBE HEAD · SID ${opts.sidCm}cm`, 30, 48);
  ctx.fillStyle = opts.aligned || !opts.isXray ? '#10B981' : '#F59E0B';
  ctx.fillRect(366, 26, 118, 30);
  ctx.fillStyle = '#042F2E';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    !opts.isXray ? 'STANDBY' : opts.aligned ? 'CR OK' : 'ALIGN CR',
    425,
    47
  );

  // Main kVp / mAs / SID boxes
  const cells = [
    {lbl: 'TUBE kVp', val: String(Math.round(opts.kvp)), col: '#38BDF8', x: 24},
    {lbl: 'CURRENT mAs', val: opts.mas.toFixed(1), col: '#34D399', x: 184},
    {lbl: 'SID (CM)', val: String(opts.sidCm), col: '#FBBF24', x: 344},
  ];
  cells.forEach((c) => {
    ctx.fillStyle = '#0B1D33';
    ctx.fillRect(c.x, 78, 144, 108);
    ctx.strokeStyle = c.col;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(c.x, 78, 144, 108);
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(c.lbl, c.x + 72, 104);
    ctx.fillStyle = c.col;
    ctx.font = 'bold 40px monospace';
    ctx.fillText(c.val, c.x + 72, 162);
  });

  // HU Cooling Bar + Laser Active Banner
  ctx.fillStyle = '#0F2238';
  ctx.fillRect(24, 200, 232, 34);
  ctx.fillStyle = '#10B981';
  ctx.fillRect(28, 205, 52, 24);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('ANODE HU: 18%', 92, 223);

  ctx.fillStyle = opts.aligned ? '#064E3B' : '#0C3547';
  ctx.fillRect(268, 200, 220, 34);
  ctx.fillStyle = opts.aligned ? '#6EE7B7' : '#67E8F9';
  ctx.textAlign = 'center';
  ctx.fillText(
    opts.isXray
      ? opts.aligned
        ? 'CR CENTER ALIGNED'
        : 'CROSSHAIR LASER ON'
      : 'COL LIGHT OFF',
    378,
    223
  );
}

function createTubeHeadDisplayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  drawTubeHeadDisplayCanvas(canvas, {
    sidCm: 100,
    kvp: 115,
    mas: 2.5,
    aligned: false,
    isXray: true,
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCollimatorLightFieldTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Soft rectangular illuminated field glow
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(10, 10, 236, 236);

  // Outer collimator aperture frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, 236, 236);

  // Corner L-brackets for crisp radiographic border
  ctx.lineWidth = 8;
  const cLen = 34;
  [
    [10, 10, 1, 1],
    [246, 10, -1, 1],
    [10, 246, 1, -1],
    [246, 246, -1, -1],
  ].forEach(([x, y, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(x, y + dy * cLen);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * cLen, y);
    ctx.stroke();
  });

  // Dashed alignment axes
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(128, 16);
  ctx.lineTo(128, 240);
  ctx.moveTo(16, 128);
  ctx.lineTo(240, 128);
  ctx.stroke();
  ctx.restore();

  // Central CR Crosshair
  ctx.strokeStyle = 'rgba(255, 255, 255, 1)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(104, 128);
  ctx.lineTo(152, 128);
  ctx.moveTo(128, 104);
  ctx.lineTo(128, 152);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(128, 128, 14, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGoniometerDialTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.fill();

  for (let deg = -90; deg <= 90; deg += 15) {
    const a = ((deg - 90) * Math.PI) / 180;
    const isMajor = deg % 45 === 0;
    const r1 = isMajor ? 72 : 84;
    const r2 = 100;
    ctx.strokeStyle = deg === 0 ? '#38BDF8' : '#E2E8F0';
    ctx.lineWidth = isMajor ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
    ctx.lineTo(128 + Math.cos(a) * r2, 128 + Math.sin(a) * r2);
    ctx.stroke();
  }
  // Red pointer needle & hub
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 40);
  ctx.stroke();
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(128, 128, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('0°', 128, 184);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVerticalRulerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 0, 128, 512);
  ctx.fillStyle = '#1E293B';
  for (let y = 16; y < 500; y += 16) {
    const major = y % 64 === 0;
    ctx.fillRect(0, y, major ? 54 : 30, major ? 4 : 2);
    if (major) {
      const cm = Math.round(((512 - y) / 512) * 180 + 40);
      ctx.font = 'bold 20px monospace';
      ctx.fillText(`${cm}`, 60, y + 7);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHospitalClockTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 10;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r1 = i % 3 === 0 ? 86 : 94;
    const r2 = 108;
    ctx.strokeStyle = i % 3 === 0 ? '#0F172A' : '#64748B';
    ctx.lineWidth = i % 3 === 0 ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
    ctx.lineTo(128 + Math.cos(a) * r2, 128 + Math.sin(a) * r2);
    ctx.stroke();
  }
  // Hour hand
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(94, 86);
  ctx.stroke();
  // Minute hand
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(186, 84);
  ctx.stroke();
  // Teal Sweep hand
  ctx.strokeStyle = '#0D9488';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 146);
  ctx.lineTo(164, 182);
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(128, 128, 7, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRadiationHazardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 240);

  // Radiation trefoil symbol
  ctx.fillStyle = '#1E293B';
  const cx = 128;
  const cy = 98;
  [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].forEach((ang) => {
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang - 0.42) * 18, cy + Math.sin(ang - 0.42) * 18);
    ctx.arc(cx, cy, 56, ang - 0.42, ang + 0.42);
    ctx.lineTo(cx + Math.cos(ang + 0.42) * 18, cy + Math.sin(ang + 0.42) * 18);
    ctx.closePath();
    ctx.fill();
  });
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(cx, cy, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CAUTION · X-RAY', 128, 194);
  ctx.font = 'bold 19px Tahoma, sans-serif';
  ctx.fillText('منطقة أشعة سينية', 128, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodGrainTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 256, 0);
  bg.addColorStop(0, '#9d6d47');
  bg.addColorStop(0.5, '#ad7b53');
  bg.addColorStop(1, '#966640');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 64; i++) {
    const y = (i / 64) * 256;
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(66, 36, 18, 0.16)' : 'rgba(224, 182, 138, 0.1)';
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      85,
      y + Math.sin(i * 0.7) * 5,
      170,
      y - Math.cos(i * 0.5) * 5,
      256,
      y
    );
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#dde5ee';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 180; i++) {
    const y = (i * 19) % 256;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(30,41,59,0.06)';
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function pushRoundedRectPath(
  shape: THREE.Shape,
  hw: number,
  hh: number,
  r: number
) {
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
}

/**
 * Rounded & chamfered box centered at origin with XY silhouette rounded.
 * Ideal drop-in for vertical equipment housings, monitors, doors, cabinets, and cushions.
 */
function createRoundedBoxGeo(
  w: number,
  h: number,
  d: number,
  radius = 0.03,
  bevel = 0.008,
  curveSegments = 4
): THREE.BufferGeometry {
  const b = Math.max(0.001, Math.min(bevel, d * 0.28, w * 0.18, h * 0.18));
  const innerW = Math.max(0.004, w - b * 2);
  const innerH = Math.max(0.004, h - b * 2);
  const r = Math.max(0.001, Math.min(radius, innerW * 0.44, innerH * 0.44));
  const shape = new THREE.Shape();
  pushRoundedRectPath(shape, innerW / 2, innerH / 2, r);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, d - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments,
  });
  geo.center();
  return geo;
}

/**
 * Horizontal rounded & beveled slab centered at origin with XZ footprint rounded.
 * Ideal for curved desk counters, examination tabletops, seats, shelves, and pedestals.
 */
function createRoundedSlabGeo(
  w: number,
  h: number,
  d: number,
  radius = 0.05,
  bevel = 0.01,
  curveSegments = 5
): THREE.BufferGeometry {
  const b = Math.max(0.001, Math.min(bevel, h * 0.28, w * 0.18, d * 0.18));
  const innerW = Math.max(0.004, w - b * 2);
  const innerD = Math.max(0.004, d - b * 2);
  const r = Math.max(0.001, Math.min(radius, innerW * 0.44, innerD * 0.44));
  const shape = new THREE.Shape();
  pushRoundedRectPath(shape, innerW / 2, innerD / 2, r);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, h - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

function createErgonomicPillowGeo(
  w = 0.34,
  h = 0.088,
  d = 0.44
): THREE.BufferGeometry {
  const hw = w * 0.46;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -h * 0.42);
  shape.lineTo(hw, -h * 0.42);
  shape.quadraticCurveTo(hw + 0.014, h * 0.18, hw * 0.72, h * 0.46);
  shape.quadraticCurveTo(0, h * 0.08, -hw * 0.72, h * 0.46);
  shape.quadraticCurveTo(-hw - 0.014, h * 0.18, -hw, -h * 0.42);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d - 0.03,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.014,
    bevelSegments: 3,
    curveSegments: 6,
  });
  geo.center();
  return geo;
}

function createWaterJugGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.138, 0),
    new THREE.Vector2(0.145, 0.03),
    new THREE.Vector2(0.145, 0.14),
    new THREE.Vector2(0.138, 0.16),
    new THREE.Vector2(0.145, 0.18),
    new THREE.Vector2(0.145, 0.3),
    new THREE.Vector2(0.128, 0.36),
    new THREE.Vector2(0.056, 0.42),
    new THREE.Vector2(0.052, 0.46),
    new THREE.Vector2(0.06, 0.47),
    new THREE.Vector2(0.001, 0.475),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

function createCeramicPotGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.145, 0),
    new THREE.Vector2(0.175, 0.08),
    new THREE.Vector2(0.215, 0.24),
    new THREE.Vector2(0.228, 0.38),
    new THREE.Vector2(0.218, 0.43),
    new THREE.Vector2(0.192, 0.43),
    new THREE.Vector2(0.185, 0.38),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

function createBotanicalLeafGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.055, 0.06, 0.085, 0.16, 0.045, 0.26);
  shape.bezierCurveTo(0.022, 0.31, 0.006, 0.34, 0, 0.355);
  shape.bezierCurveTo(-0.006, 0.34, -0.022, 0.31, -0.045, 0.26);
  shape.bezierCurveTo(-0.085, 0.16, -0.055, 0.06, 0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.004,
    bevelEnabled: true,
    bevelThickness: 0.0015,
    bevelSize: 0.0015,
    bevelSegments: 1,
    curveSegments: 6,
  });
  return geo;
}

function buildBotanicalPlanter(
  track: <T extends {dispose: () => void}>(item: T) => T,
  matPot: THREE.Material,
  matTrim: THREE.Material,
  matSoil: THREE.Material,
  matLeaf: THREE.Material,
  potGeo: THREE.BufferGeometry,
  leafGeo: THREE.BufferGeometry,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  const pot = new THREE.Mesh(potGeo, matPot);
  pot.castShadow = true;
  group.add(pot);

  const collar = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.218, 0.016, 8, 22)),
    matTrim
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.415;
  group.add(collar);

  const soil = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.19, 0.185, 0.025, 16)),
    matSoil
  );
  soil.position.y = 0.385;
  group.add(soil);

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + (i % 2) * 0.22;
    const hVar = 0.66 + (i % 3) * 0.11;
    const reach = 0.17 + (i % 2) * 0.07;
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.03, 0.38, Math.sin(ang) * 0.03),
      new THREE.Vector3(Math.cos(ang) * (reach * 0.55), 0.38 + hVar * 0.52, Math.sin(ang) * (reach * 0.55)),
      new THREE.Vector3(Math.cos(ang) * reach, 0.38 + hVar * 0.72, Math.sin(ang) * reach),
    ]);
    const stem = new THREE.Mesh(
      track(new THREE.TubeGeometry(stemCurve, 8, 0.009, 6, false)),
      matLeaf
    );
    group.add(stem);

    const leafPivot = new THREE.Group();
    leafPivot.position.set(
      Math.cos(ang) * reach,
      0.38 + hVar * 0.7,
      Math.sin(ang) * reach
    );
    leafPivot.rotation.y = -ang + Math.PI / 2;
    leafPivot.rotation.x = 0.62 + (i % 2) * 0.18;
    const leaf = new THREE.Mesh(leafGeo, matLeaf);
    leaf.scale.setScalar(0.88 + (i % 3) * 0.12);
    leaf.castShadow = true;
    leafPivot.add(leaf);
    group.add(leafPivot);
  }
  group.scale.setScalar(scale);
  return group;
}

function buildDoorLeverHandle(
  track: <T extends {dispose: () => void}>(item: T) => T,
  matMetal: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  [-0.048, 0.048].forEach((zOff) => {
    const rose = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.028, 0.03, 0.014, 14)),
      matMetal
    );
    rose.rotation.x = Math.PI / 2;
    rose.position.z = zOff;
    g.add(rose);

    const stem = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.011, 0.011, 0.042, 10)),
      matMetal
    );
    stem.rotation.x = Math.PI / 2;
    stem.position.z = zOff + (zOff > 0 ? 0.022 : -0.022);
    g.add(stem);

    const lever = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.01, 0.105, 6, 10)),
      matMetal
    );
    lever.rotation.z = Math.PI / 2;
    lever.position.set(-0.045, 0, zOff + (zOff > 0 ? 0.042 : -0.042));
    g.add(lever);
  });
  return g;
}

function createCrChassisGeo(w = 0.44, h = 0.56, d = 0.45): THREE.BufferGeometry {
  const b = 0.012;
  const hd = d / 2 - b;
  const shape = new THREE.Shape();
  shape.moveTo(-hd, 0);
  shape.lineTo(hd, 0);
  shape.lineTo(hd, h * 0.56);
  shape.bezierCurveTo(hd, h * 0.85, hd * 0.48, h, -hd * 0.14, h);
  shape.lineTo(-hd, h);
  shape.closePath();

  const innerW = w - b * 2;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 3,
    curveSegments: 14,
  });
  geo.translate(0, 0, -innerW / 2);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function createConsoleChassisGeo(
  w = 0.64,
  hFront = 0.125,
  hPeak = 0.19,
  d = 0.4
): THREE.BufferGeometry {
  const b = 0.012;
  const hd = d / 2 - b;
  const shape = new THREE.Shape();
  shape.moveTo(-hd, 0);
  shape.lineTo(hd, 0);
  shape.lineTo(hd, hFront);
  shape.lineTo(hd * 0.08, hPeak);
  shape.lineTo(-hd * 0.3, hPeak);
  shape.lineTo(-hd, hFront * 0.88);
  shape.closePath();

  const innerW = w - b * 2;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, -innerW / 2);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function buildCassetteMesh(
  track: <T extends {dispose: () => void}>(item: T) => T,
  matBody: THREE.Material,
  matEdge: THREE.Material,
  matAccent: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const plate = new THREE.Mesh(
    track(createRoundedSlabGeo(0.39, 0.024, 0.45, 0.028, 0.005)),
    matBody
  );
  plate.castShadow = true;
  group.add(plate);

  const rim = new THREE.Mesh(
    track(createRoundedSlabGeo(0.41, 0.017, 0.47, 0.032, 0.004)),
    matEdge
  );
  group.add(rim);

  // Protective corner shock bumpers
  [
    [-0.185, -0.215],
    [0.185, -0.215],
    [-0.185, 0.215],
    [0.185, 0.215],
  ].forEach(([cx, cz]) => {
    const corner = new THREE.Mesh(
      track(createRoundedSlabGeo(0.05, 0.026, 0.05, 0.014, 0.004)),
      matBody
    );
    corner.position.set(cx, 0, cz);
    group.add(corner);
  });

  // Front handle grip latch
  const latch = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.009, 0.12, 6, 10)),
    matEdge
  );
  latch.rotation.z = Math.PI / 2;
  latch.position.set(0, 0.004, 0.232);
  group.add(latch);

  const strip = new THREE.Mesh(
    track(createRoundedSlabGeo(0.32, 0.027, 0.042, 0.012, 0.004)),
    matAccent
  );
  strip.position.set(0, 0.002, 0.17);
  group.add(strip);

  return group;
}

function createRequisitionPaperTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const redraw = (
    examTitleEn: string,
    postureLabel: string,
    side: BodySide,
    isUrgent: boolean
  ) => {
    if (!ctx) return;

    // Warm ivory paper background
    ctx.fillStyle = '#FCFBF6';
    ctx.fillRect(0, 0, 256, 320);

    // Subtle paper border
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 312);

    // Clinical header band
    ctx.fillStyle = isUrgent ? '#991B1B' : '#0F4C81';
    ctx.fillRect(10, 10, 236, 42);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
    ctx.fillText('RADIOLOGY ORDER', 20, 36);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
    ctx.fillText('EXAMINATION:', 18, 76);

    // Exam title box
    ctx.fillStyle = '#EFF6FF';
    ctx.fillRect(14, 86, 228, 96);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 86, 228, 96);

    // Word-wrap English exam title
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 19px system-ui, -apple-system, sans-serif';
    const words = examTitleEn.split(' ');
    const lines: string[] = [];
    let currentLine = '';
    for (const w of words) {
      const candidate = currentLine ? `${currentLine} ${w}` : w;
      if (ctx.measureText(candidate).width > 206 && currentLine) {
        lines.push(currentLine);
        currentLine = w;
      } else {
        currentLine = candidate;
      }
    }
    if (currentLine) lines.push(currentLine);
    lines.slice(0, 3).forEach((line, i) => {
      ctx.fillText(line, 24, 118 + i * 25);
    });

    // Patient posture box
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
    ctx.fillText('POSTURE:', 18, 206);

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(14, 214, 228, 42);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 214, 228, 42);

    ctx.fillStyle = '#0F4C81';
    ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
    ctx.fillText(postureLabel, 22, 241, 212);

    // Side badge if bilateral
    if (side === 'RIGHT' || side === 'LEFT') {
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(14, 268, 122, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
      ctx.fillText(`SIDE: ${side}`, 24, 287);
    }

    texture.needsUpdate = true;
  };

  redraw('Chest PA', 'Erect PA', 'NONE', false);
  return {texture, redraw};
}

export const RadiologyRoom3D: React.FC<RadiologyRoom3DProps> = ({
  patient,
  waitingPatients = [],
  requestedExam,
  selectedRegion,
  selectedSide,
  selectedPosture,
  techLocation,
  doorClosed,
  ctDoorOpen,
  mriDoorOpen,
  usDoorOpen,
  usGelApplied = false,
  usHandTool = 'NONE',
  usProbePlaced = false,
  usProbePos = {x: 0, y: -0.15},
  usTargetRegion = 'kidney',
  cassetteState,
  crExposedPending,
  isDeveloping,
  hasDR,
  shieldUsed,
  patientPrepped,
  isExposing,
  patientSpeech,
  language,
  brightness = 2.0,
  graphicsQuality = 'high',
  paused = false,
  ownedUpgrades,
  joystickRef,
  xrayCenterOffset = {long: 0, trans: 0},
  xraySidCm = 100,
  kvp = 115,
  mas = 2.5,
  onTechZoneChange,
  onSceneInteract,
  onUsProbeTouchMove,
  onXrayCenterMove,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const speechBubbleRef = useRef<HTMLDivElement | null>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState<boolean>(false);

  // Refs synced from React props without rebuilding WebGL
  const selectedRegionRef = useRef<BodyRegion>(selectedRegion);
  const selectedSideRef = useRef<BodySide>(selectedSide);
  const patientScaleRef = useRef<number>(1.0);
  const selectedPostureRef = useRef<PatientPosture>(selectedPosture);
  const techLocationRef = useRef<TechLocation>(techLocation);
  const doorClosedRef = useRef<boolean>(doorClosed);
  const waitingDoorOpenRef = useRef<boolean>(false);
  const ctDoorOpenRef = useRef<boolean>(ctDoorOpen);
  const mriDoorOpenRef = useRef<boolean>(mriDoorOpen);
  const usDoorOpenRef = useRef<boolean>(usDoorOpen);
  const usGelAppliedRef = useRef<boolean>(usGelApplied);
  const usHandToolRef = useRef<UltrasoundHandTool>(usHandTool);
  const usProbePlacedRef = useRef<boolean>(usProbePlaced);
  const usProbePosRef = useRef<UltrasoundBodyPos>(usProbePos);
  const usTargetRegionRef = useRef<UltrasoundTargetRegion>(usTargetRegion);
  const cassetteStateRef = useRef<CassetteState>(cassetteState);
  const crExposedPendingRef = useRef<boolean>(crExposedPending);
  const isDevelopingRef = useRef<boolean>(isDeveloping);
  const hasDRRef = useRef<boolean>(hasDR);
  const shieldUsedRef = useRef<boolean>(shieldUsed);
  const patientPreppedRef = useRef<boolean>(patientPrepped);
  const isExposingRef = useRef<boolean>(isExposing);
  const patientSpeechRef = useRef<string | null>(patientSpeech);
  const languageRef = useRef<Language>(language);
  const brightnessRef = useRef<number>(brightness);
  const applyBrightnessRef = useRef<((val: number) => void) | null>(null);
  const graphicsQualityRef = useRef<GraphicsQuality>(graphicsQuality);
  const applyGraphicsQualityRef = useRef<((q: GraphicsQuality) => void) | null>(
    null
  );
  const pausedRef = useRef<boolean>(paused);
  const modalityRef = useRef(requestedExam.modality);
  const ownedUpgradesRef = useRef<UpgradeId[]>(ownedUpgrades);
  const onSceneInteractRef = useRef(onSceneInteract);
  const onUsProbeTouchMoveRef = useRef(onUsProbeTouchMove);
  const onXrayCenterMoveRef = useRef(onXrayCenterMove);
  const onTechZoneChangeRef = useRef(onTechZoneChange);
  const xrayCenterOffsetRef = useRef<XrayCenterOffset>(xrayCenterOffset);
  const xraySidCmRef = useRef<XraySidCm>(xraySidCm);
  const kvpRef = useRef<number>(kvp);
  const masRef = useRef<number>(mas);
  const updateTubeHeadHudRef = useRef<(() => void) | null>(null);
  const resumeLoopRef = useRef<(() => void) | null>(null);
  const suppressAutoCamRef = useRef<boolean>(false);
  const cameraMoveActiveRef = useRef<boolean>(true);
  const patientEnterAnimRef = useRef<number>(0);
  const handReachImpulseRef = useRef<number>(0);
  const patientAppearanceRef = useRef<{
    id: string;
    characterId?: string;
    gender: 'M' | 'F';
    age: number;
    hasPatient: boolean;
    isPregnant: boolean;
    isUltrasound: boolean;
    examTitleEn: string;
    postureLabel: string;
    requestedSide: BodySide;
    isUrgent: boolean;
  }>({
    id: patient?.id ?? 'default-m',
    characterId: patient?.characterId,
    gender: patient?.gender ?? 'M',
    age: patient?.age ?? 32,
    hasPatient: Boolean(patient),
    isPregnant: Boolean(patient?.isPregnant),
    isUltrasound: requestedExam.modality === 'ULTRASOUND',
    examTitleEn: requestedExam.titleEn,
    postureLabel: POSTURE_SHORT_I18N.en[requestedExam.recommendedPosture],
    requestedSide: patient?.requestedSide ?? 'NONE',
    isUrgent: Boolean(patient?.isUrgent),
  });
  const waitingPatientsRef = useRef<
    {
      id: string;
      characterId?: string;
      gender: 'M' | 'F';
      age: number;
      isPregnant?: boolean;
    }[]
  >(
    waitingPatients.map((p) => ({
      id: p.id,
      characterId: p.characterId,
      gender: p.gender,
      age: p.age,
      isPregnant: p.isPregnant,
    }))
  );
  const applyPatientAppearanceRef = useRef<(() => void) | null>(null);
  const applyWaitingPatientsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    selectedRegionRef.current = selectedRegion;
  }, [selectedRegion]);

  useEffect(() => {
    selectedSideRef.current = selectedSide;
  }, [selectedSide]);

  useEffect(() => {
    selectedPostureRef.current = selectedPosture;
  }, [selectedPosture]);

  useEffect(() => {
    if (techLocationRef.current !== techLocation) {
      techLocationRef.current = techLocation;
      if (suppressAutoCamRef.current) {
        suppressAutoCamRef.current = false;
      } else {
        cameraMoveActiveRef.current = true;
      }
    }
  }, [techLocation]);

  useEffect(() => {
    if (doorClosedRef.current !== doorClosed) {
      doorClosedRef.current = doorClosed;
      handReachImpulseRef.current = 1.0;
    }
  }, [doorClosed]);

  useEffect(() => {
    if (ctDoorOpenRef.current !== ctDoorOpen) {
      ctDoorOpenRef.current = ctDoorOpen;
      handReachImpulseRef.current = 1.0;
    }
  }, [ctDoorOpen]);

  useEffect(() => {
    if (mriDoorOpenRef.current !== mriDoorOpen) {
      mriDoorOpenRef.current = mriDoorOpen;
      handReachImpulseRef.current = 1.0;
    }
  }, [mriDoorOpen]);

  useEffect(() => {
    if (usDoorOpenRef.current !== usDoorOpen) {
      usDoorOpenRef.current = usDoorOpen;
      handReachImpulseRef.current = 1.0;
    }
  }, [usDoorOpen]);

  useEffect(() => {
    if (usGelAppliedRef.current !== usGelApplied) {
      usGelAppliedRef.current = usGelApplied;
      if (usGelApplied) handReachImpulseRef.current = 1.0;
    }
  }, [usGelApplied]);

  useEffect(() => {
    if (usHandToolRef.current !== usHandTool) {
      usHandToolRef.current = usHandTool;
      handReachImpulseRef.current = 1.0;
    }
  }, [usHandTool]);

  useEffect(() => {
    if (usProbePlacedRef.current !== usProbePlaced) {
      usProbePlacedRef.current = usProbePlaced;
      handReachImpulseRef.current = 1.0;
    }
  }, [usProbePlaced]);

  useEffect(() => {
    usProbePosRef.current = usProbePos;
  }, [usProbePos]);

  useEffect(() => {
    usTargetRegionRef.current = usTargetRegion;
  }, [usTargetRegion]);

  useEffect(() => {
    if (cassetteStateRef.current !== cassetteState) {
      cassetteStateRef.current = cassetteState;
      handReachImpulseRef.current = 1.0;
    }
  }, [cassetteState]);

  useEffect(() => {
    crExposedPendingRef.current = crExposedPending;
  }, [crExposedPending]);
  useEffect(() => {
    isDevelopingRef.current = isDeveloping;
  }, [isDeveloping]);
  useEffect(() => {
    hasDRRef.current = hasDR;
  }, [hasDR]);
  useEffect(() => {
    shieldUsedRef.current = shieldUsed;
  }, [shieldUsed]);
  useEffect(() => {
    patientPreppedRef.current = patientPrepped;
  }, [patientPrepped]);
  useEffect(() => {
    if (isExposing && !isExposingRef.current) {
      handReachImpulseRef.current = 1.0;
    }
    isExposingRef.current = isExposing;
  }, [isExposing]);
  useEffect(() => {
    patientSpeechRef.current = patientSpeech;
  }, [patientSpeech]);
  useEffect(() => {
    languageRef.current = language;
  }, [language]);
  useEffect(() => {
    modalityRef.current = requestedExam.modality;
  }, [requestedExam.modality]);
  useEffect(() => {
    ownedUpgradesRef.current = ownedUpgrades;
  }, [ownedUpgrades]);
  useEffect(() => {
    onSceneInteractRef.current = onSceneInteract;
  }, [onSceneInteract]);
  useEffect(() => {
    onUsProbeTouchMoveRef.current = onUsProbeTouchMove;
  }, [onUsProbeTouchMove]);
  useEffect(() => {
    onXrayCenterMoveRef.current = onXrayCenterMove;
  }, [onXrayCenterMove]);
  useEffect(() => {
    xrayCenterOffsetRef.current = xrayCenterOffset;
    updateTubeHeadHudRef.current?.();
  }, [xrayCenterOffset]);
  useEffect(() => {
    xraySidCmRef.current = xraySidCm;
    updateTubeHeadHudRef.current?.();
  }, [xraySidCm]);
  useEffect(() => {
    kvpRef.current = kvp;
    updateTubeHeadHudRef.current?.();
  }, [kvp]);
  useEffect(() => {
    masRef.current = mas;
    updateTubeHeadHudRef.current?.();
  }, [mas]);
  useEffect(() => {
    onTechZoneChangeRef.current = onTechZoneChange;
  }, [onTechZoneChange]);
  useEffect(() => {
    brightnessRef.current = brightness;
    applyBrightnessRef.current?.(brightness);
  }, [brightness]);
  useEffect(() => {
    graphicsQualityRef.current = graphicsQuality;
    applyGraphicsQualityRef.current?.(graphicsQuality);
  }, [graphicsQuality]);
  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) {
      resumeLoopRef.current?.();
    }
  }, [paused]);

  useEffect(() => {
    patientAppearanceRef.current = {
      id: patient?.id ?? 'default-m',
      characterId: patient?.characterId,
      gender: patient?.gender ?? 'M',
      age: patient?.age ?? 32,
      hasPatient: Boolean(patient),
      isPregnant: Boolean(patient?.isPregnant),
      isUltrasound: requestedExam.modality === 'ULTRASOUND',
      examTitleEn: requestedExam.titleEn,
      postureLabel: POSTURE_SHORT_I18N.en[requestedExam.recommendedPosture],
      requestedSide: patient?.requestedSide ?? 'NONE',
      isUrgent: Boolean(patient?.isUrgent),
    };
    applyPatientAppearanceRef.current?.();
    patientEnterAnimRef.current = patient ? 1.0 : 0;
    cameraMoveActiveRef.current = true;
  }, [
    patient?.id,
    patient?.characterId,
    patient?.gender,
    patient?.age,
    patient?.isPregnant,
    patient?.requestedSide,
    patient?.isUrgent,
    requestedExam.modality,
    requestedExam.titleEn,
    requestedExam.recommendedPosture,
  ]);

  const waitingSignature = waitingPatients
    .map((p) => `${p.id}:${p.characterId ?? ''}`)
    .join('|');
  useEffect(() => {
    waitingPatientsRef.current = waitingPatients.map((p) => ({
      id: p.id,
      characterId: p.characterId,
      gender: p.gender,
      age: p.age,
      isPregnant: p.isPregnant,
    }));
    applyWaitingPatientsRef.current?.();
  }, [waitingSignature]);

  // Refocus smoothly when switching between table and erect inside exam room
  useEffect(() => {
    if (techLocationRef.current === 'ROOM') {
      cameraMoveActiveRef.current = true;
    }
  }, [selectedPosture]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const detectHardwareProfile = (): {
      isSoftwareGl: boolean;
      isVeryLowEnd: boolean;
      isLowPower: boolean;
    } => {
      const cores = navigator.hardwareConcurrency || 4;
      const mem =
        (navigator as Navigator & {deviceMemory?: number}).deviceMemory || 4;
      const isMobileUa =
        /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent);
      try {
        const probe = document.createElement('canvas');
        const gl2 = probe.getContext('webgl2');
        const gl =
          gl2 ||
          probe.getContext('webgl') ||
          (probe.getContext('experimental-webgl') as WebGLRenderingContext | null);
        if (!gl) {
          return {isSoftwareGl: true, isVeryLowEnd: true, isLowPower: true};
        }
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        const maxTex = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        const isSoftwareGl =
          /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
        const isLegacyGpu =
          maxTex <= 4096 ||
          /Mali-4|Mali-T|Adreno\s*[2345]|PowerVR|SGX|Apple\s*A[789]|Intel.*HD\s*(2|3|4|5[0-9]{2})/i.test(
            gpu
          );
        const isVeryLowEnd =
          isSoftwareGl || isLegacyGpu || cores <= 2 || mem <= 2;
        const isLowPower =
          isVeryLowEnd || isMobileUa || cores <= 4 || mem <= 4;
        return {isSoftwareGl, isVeryLowEnd, isLowPower};
      } catch {
        return {
          isSoftwareGl: true,
          isVeryLowEnd: true,
          isLowPower: true,
        };
      }
    };

    const {isSoftwareGl, isVeryLowEnd, isLowPower} = detectHardwareProfile();
    let runtimeLowSpec = isLowPower;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isLowPower,
        powerPreference: isLowPower ? 'low-power' : 'high-performance',
        precision: isVeryLowEnd ? 'mediump' : 'highp',
        stencil: false,
      });
    } catch {
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: false,
          powerPreference: 'low-power',
          precision: 'mediump',
          depth: true,
          stencil: false,
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }
    }

    const initWidth = container.clientWidth || 1200;
    const initHeight = container.clientHeight || 720;

    // DPR computed from selected GraphicsQuality tier (low / medium / high / ultra)
    const getOptimalPixelRatio = (
      q: GraphicsQuality = graphicsQualityRef.current
    ): number => {
      const dpr = window.devicePixelRatio || 1;
      if (isSoftwareGl) {
        return q === 'low' ? 0.75 : 1;
      }
      if (q === 'low') return 0.75;
      if (q === 'medium') return Math.min(dpr, 1.0);
      if (q === 'ultra') return Math.min(Math.max(dpr, 2.0), 2.5);
      // 'high'
      if (runtimeLowSpec) return Math.min(dpr, 1.2);
      return Math.min(dpr, 1.5);
    };

    const mapBrightnessToExposure = (val: number): number => {
      const clamped = Math.min(2.0, Math.max(0.5, val));
      if (clamped <= 1.0) {
        return 0.45 + ((clamped - 0.5) / 0.5) * 0.5;
      }
      return 0.95 + (clamped - 1.0) * 1.95;
    };

    const initQuality = graphicsQualityRef.current;
    const initShadows =
      !isSoftwareGl && (initQuality === 'high' || initQuality === 'ultra');

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = mapBrightnessToExposure(brightnessRef.current);
    renderer.setPixelRatio(getOptimalPixelRatio(initQuality));
    renderer.setSize(initWidth, initHeight);
    renderer.shadowMap.enabled = initShadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x162230);
    scene.fog = new THREE.FogExp2(0x162230, 0.012);

    const camera = new THREE.PerspectiveCamera(
      56,
      initWidth / initHeight,
      0.08,
      55
    );
    camera.rotation.order = 'YXZ';
    camera.position.set(0.35, 1.56, 1.58);
    // Add camera to scene so attached 3D first-person technician hands render properly
    scene.add(camera);

    const computeLookAngles = (
      from: THREE.Vector3,
      to: THREE.Vector3
    ): {yaw: number; pitch: number} => {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dz = to.z - from.z;
      const horiz = Math.max(0.001, Math.hypot(dx, dz));
      return {
        yaw: Math.atan2(-dx, -dz),
        pitch: THREE.MathUtils.clamp(Math.atan2(dy, horiz), -1.08, 0.82),
      };
    };

    const initLook = computeLookAngles(
      camera.position,
      new THREE.Vector3(1.1, 1.12, -0.25)
    );
    let curYaw = initLook.yaw;
    let targetYaw = initLook.yaw;
    let curPitch = initLook.pitch;
    let targetPitch = initLook.pitch;
    camera.rotation.set(curPitch, curYaw, 0);

    let velX = 0;
    let velZ = 0;
    let walkPhase = 0;

    // Lightweight Prefiltered Studio IBL (zero extra runtime shader lights)
    let envRenderTarget: THREE.WebGLRenderTarget | null = null;
    const hasEnvMap = !isSoftwareGl;
    if (hasEnvMap) {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      pmremGenerator.compileEquirectangularShader();
      envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment =
        initQuality === 'low' ? null : envRenderTarget.texture;
      scene.environmentIntensity =
        initQuality === 'ultra'
          ? 0.56
          : initQuality === 'high'
            ? 0.42
            : 0.26;
      pmremGenerator.dispose();
    }

    // =========================================================================
    // LIGHTWEIGHT, EVEN CLINICAL LIGHTING RIG (3 LIGHTS TOTAL FOR FAST SHADERS)
    // =========================================================================
    const hemiLight = new THREE.HemisphereLight(0xf6fafe, 0x677a8c, 1.32);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff9f0, 1.18);
    keyLight.position.set(2.4, 5.4, 3.4);
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 7.2;
    keyLight.shadow.camera.top = 6.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0006;
    keyLight.shadow.normalBias = 0.025;
    keyLight.castShadow = initShadows;
    const initShadowRes = initQuality === 'ultra' ? 2048 : 1024;
    keyLight.shadow.mapSize.width = initShadowRes;
    keyLight.shadow.mapSize.height = initShadowRes;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9bd6ff, 0.48);
    rimLight.position.set(-3.6, 3.2, -3.4);
    scene.add(rimLight);

    // =========================================================================
    // PROCEDURAL MATERIALS & TEXTURES
    // =========================================================================
    const disposables: {dispose: () => void}[] = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const maxDeviceAniso = renderer.capabilities.getMaxAnisotropy();
    const texAniso = isLowPower
      ? Math.min(2, maxDeviceAniso)
      : Math.min(8, maxDeviceAniso);

    const floorTex = track(createTileFloorTexture());
    floorTex.anisotropy = texAniso;
    const shadowTex = track(createContactShadowTexture());
    const lightboxTex = track(createLightboxTexture());
    lightboxTex.anisotropy = texAniso;
    const detectorTex = track(createDetectorPanelTexture());
    detectorTex.anisotropy = texAniso;
    const pcScreenTex = track(createPcScreenTexture());
    pcScreenTex.anisotropy = texAniso;
    const pcSecondaryTex = track(createPcSecondaryScreenTexture());
    pcSecondaryTex.anisotropy = texAniso;
    const consoleTex = track(createConsoleTexture());
    consoleTex.anisotropy = texAniso;
    const doorSignTex = track(createDoorSignTexture());
    const wallChartTex = track(createWallChartTexture());
    wallChartTex.anisotropy = texAniso;
    const suiteHeaderTex = track(createSuiteHeaderTexture());
    suiteHeaderTex.anisotropy = texAniso;
    const waitingHeaderTex = track(
      createRoomHeaderPlaqueTexture(
        'صالة الانتظار · المرضى',
        'PATIENT WAITING LOUNGE',
        '#F59E0B'
      )
    );
    waitingHeaderTex.anisotropy = texAniso;
    const waitingTvTex = track(createWaitingTvTexture());
    waitingTvTex.anisotropy = texAniso;
    const ctHeaderTex = track(
      createRoomHeaderPlaqueTexture(
        'غرفة السيتي (المفراس)',
        'CT SCANNER SUITE · 64-SLICE',
        '#38BDF8'
      )
    );
    ctHeaderTex.anisotropy = texAniso;
    const mriHeaderTex = track(
      createRoomHeaderPlaqueTexture(
        'غرفة الرنين المغناطيسي',
        'MRI IMAGING SUITE · 1.5 TESLA',
        '#34D399'
      )
    );
    mriHeaderTex.anisotropy = texAniso;
    const ctLockedBadgeTex = track(
      createDoorStatusBadgeTexture(
        'غرفة السيتي / المفراس',
        'غير متوفر · قريباً 🔒',
        true,
        '#38BDF8'
      )
    );
    ctLockedBadgeTex.anisotropy = texAniso;
    const ctUnlockedBadgeTex = track(
      createDoorStatusBadgeTexture(
        'غرفة السيتي / المفراس',
        'متاح ومفتوح ✓',
        false,
        '#38BDF8'
      )
    );
    ctUnlockedBadgeTex.anisotropy = texAniso;
    const mriLockedBadgeTex = track(
      createDoorStatusBadgeTexture(
        'غرفة الرنين (MRI)',
        'غير متوفر · قريباً 🔒',
        true,
        '#34D399'
      )
    );
    mriLockedBadgeTex.anisotropy = texAniso;
    const crReaderTex = track(createCrReaderTexture());
    crReaderTex.anisotropy = texAniso;
    const crPlateTex = track(createCrPlateTexture());
    crPlateTex.anisotropy = texAniso;
    const mriUnlockedBadgeTex = track(
      createDoorStatusBadgeTexture(
        'غرفة الرنين (MRI)',
        'متاح ومفتوح ✓',
        false,
        '#34D399'
      )
    );
    mriUnlockedBadgeTex.anisotropy = texAniso;
    const tubeHeadHudTex = track(createTubeHeadDisplayTexture());
    tubeHeadHudTex.anisotropy = texAniso;
    updateTubeHeadHudRef.current = () => {
      const hasLaserCollimator =
        ownedUpgradesRef.current.includes('collimator_laser');
      const m = getXrayCenterMetrics(
        xrayCenterOffsetRef.current,
        hasLaserCollimator
      );
      drawTubeHeadDisplayCanvas(tubeHeadHudTex.image as HTMLCanvasElement, {
        sidCm: xraySidCmRef.current,
        kvp: kvpRef.current,
        mas: masRef.current,
        aligned: m.aligned,
        isXray: modalityRef.current === 'XRAY',
      });
      tubeHeadHudTex.needsUpdate = true;
    };
    updateTubeHeadHudRef.current();
    const goniometerTex = track(createGoniometerDialTexture());
    goniometerTex.anisotropy = texAniso;
    const verticalRulerTex = track(createVerticalRulerTexture());
    verticalRulerTex.anisotropy = texAniso;
    const hospitalClockTex = track(createHospitalClockTexture());
    const radiationSignTex = track(createRadiationHazardTexture());

    const matCopperAnode = track(
      new THREE.MeshStandardMaterial({
        color: 0xc26d38,
        roughness: 0.28,
        metalness: hasEnvMap ? 0.82 : 0.42,
      })
    );
    const matVibrantBlue = track(
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.42,
        metalness: 0.14,
      })
    );
    const matVibrantEmerald = track(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        roughness: 0.42,
        metalness: 0.14,
      })
    );
    const matVibrantAmber = track(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.42,
        metalness: 0.14,
      })
    );
    const matVibrantCoral = track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        roughness: 0.44,
        metalness: 0.12,
      })
    );

    const matFloor = track(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.68,
        metalness: 0.04,
      })
    );
    const matWall = track(
      new THREE.MeshStandardMaterial({
        color: 0xbac9d8,
        roughness: 0.86,
        metalness: 0.02,
      })
    );
    const matWallLower = track(
      new THREE.MeshStandardMaterial({
        color: 0x38556b,
        roughness: 0.72,
        metalness: 0.06,
      })
    );
    const matBaseboard = track(
      new THREE.MeshStandardMaterial({
        color: 0x1a2633,
        roughness: 0.78,
        metalness: 0.06,
      })
    );
    const matCeiling = track(
      new THREE.MeshStandardMaterial({
        color: 0xdce6f0,
        roughness: 0.85,
        metalness: 0.02,
      })
    );
    const matCeilingPanel = track(
      new THREE.MeshStandardMaterial({
        color: 0xf4f9ff,
        emissive: 0xd8ebff,
        emissiveIntensity: 0.58,
        roughness: 0.28,
      })
    );
    const woodGrainTex = track(createWoodGrainTexture());
    woodGrainTex.anisotropy = texAniso;
    const brushedMetalTex = track(createBrushedMetalTexture());
    brushedMetalTex.anisotropy = texAniso;

    const sharedPotGeo = track(createCeramicPotGeo());
    const sharedLeafGeo = track(createBotanicalLeafGeo());

    const matWarmWood = track(
      new THREE.MeshStandardMaterial({
        map: woodGrainTex,
        color: 0xd9b38c,
        roughness: 0.48,
        metalness: 0.05,
      })
    );
    const matTrim = track(
      new THREE.MeshStandardMaterial({
        map: brushedMetalTex,
        color: 0x3b5166,
        roughness: 0.34,
        metalness: hasEnvMap ? 0.42 : 0.24,
      })
    );
    const matClinicalWhite = track(
      new THREE.MeshStandardMaterial({
        color: 0xe4ecf3,
        roughness: 0.36,
        metalness: hasEnvMap ? 0.1 : 0.05,
      })
    );
    const matDeviceHousing = track(
      new THREE.MeshStandardMaterial({
        color: 0xdbe5ef,
        roughness: 0.42,
        metalness: hasEnvMap ? 0.08 : 0.04,
      })
    );
    const matRadiolucentDeck = track(
      new THREE.MeshStandardMaterial({
        color: 0x1b2b3d,
        roughness: 0.24,
        metalness: 0.18,
        transparent: true,
        opacity: 0.78,
      })
    );
    const matFoliage = track(
      new THREE.MeshStandardMaterial({
        color: 0x15803d,
        roughness: 0.58,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    );
    const matChrome = track(
      new THREE.MeshStandardMaterial({
        map: brushedMetalTex,
        color: 0xdde7f2,
        roughness: 0.2,
        metalness: hasEnvMap ? 0.8 : 0.38,
      })
    );
    const matDarkPad = track(
      new THREE.MeshStandardMaterial({
        color: 0x17212e,
        roughness: 0.64,
        metalness: 0.08,
      })
    );
    const matBellows = track(
      new THREE.MeshStandardMaterial({
        color: 0x1f2b38,
        roughness: 0.78,
        metalness: 0.06,
      })
    );
    const matSkin = track(
      new THREE.MeshStandardMaterial({
        color: 0xdba88a,
        roughness: 0.62,
        metalness: 0.02,
      })
    );
    const matGloveBlue = track(
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.42,
        metalness: 0.05,
      })
    );
    const matCoatWhite = track(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.65,
        metalness: 0.03,
      })
    );
    const matHair = track(
      new THREE.MeshStandardMaterial({
        color: 0x1e2530,
        roughness: 0.85,
        metalness: 0.04,
      })
    );
    const matScrubs = track(
      new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        roughness: 0.72,
        metalness: 0.05,
      })
    );
    const matPants = track(
      new THREE.MeshStandardMaterial({
        color: 0x2b3b52,
        roughness: 0.78,
        metalness: 0.04,
      })
    );
    const matLeadApron = track(
      new THREE.MeshStandardMaterial({
        color: 0x0c638c,
        roughness: 0.4,
        metalness: 0.22,
      })
    );
    const matLeadGlass = track(
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.16,
        roughness: 0.08,
        metalness: 0.1,
        depthWrite: false,
      })
    );
    const matSuiteWindowGlass = track(
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.09,
        roughness: 0.06,
        metalness: 0.08,
        depthWrite: false,
      })
    );
    const matLedStrip = track(
      new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: 0x14b8a6,
        emissiveIntensity: 0.95,
        roughness: 0.2,
      })
    );
    const matCassetteBody = track(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.35,
        metalness: 0.55,
      })
    );
    const matCassetteEdge = track(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.22,
        metalness: 0.82,
      })
    );
    const matHighlightGlow = track(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    const matWarningBeacon = track(
      new THREE.MeshStandardMaterial({
        color: 0x451a03,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.12,
        roughness: 0.25,
      })
    );

    // =========================================================================
    // 1. FIRST-PERSON 3D TECHNICIAN HANDS + HANDHELD X-RAY CASSETTE
    // =========================================================================
    const handsGroup = new THREE.Group();
    handsGroup.position.set(0, -0.26, -0.42);
    camera.add(handsGroup);

    const buildTechHand = (side: -1 | 1) => {
      const handRoot = new THREE.Group();
      handRoot.position.set(side * 0.22, -0.02, 0.05);
      handRoot.rotation.set(0.28, side * -0.18, side * 0.12);

      const forearm = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.036, 0.22, 8, 12)),
        matCoatWhite
      );
      forearm.rotation.x = Math.PI / 2;
      forearm.position.set(0, -0.03, 0.16);
      handRoot.add(forearm);

      const wrist = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.03, 0.06, 8, 12)),
        matGloveBlue
      );
      wrist.rotation.x = Math.PI / 2;
      wrist.position.set(0, 0, 0.03);
      handRoot.add(wrist);

      const palm = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.055, 0.026, 0.072)),
        matGloveBlue
      );
      palm.position.set(0, 0.005, -0.025);
      handRoot.add(palm);

      const thumb = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.011, 0.035, 6, 8)),
        matGloveBlue
      );
      thumb.rotation.set(0.9, 0, side * 0.5);
      thumb.position.set(-side * 0.032, 0.014, -0.022);
      handRoot.add(thumb);

      [-0.018, -0.006, 0.006, 0.018].forEach((fx) => {
        const finger = new THREE.Mesh(
          track(new THREE.CapsuleGeometry(0.0085, 0.04, 6, 8)),
          matGloveBlue
        );
        finger.rotation.x = Math.PI / 2 + 0.18;
        finger.position.set(fx, 0.002, -0.078);
        handRoot.add(finger);
      });

      return handRoot;
    };

    const leftTechHand = buildTechHand(-1);
    const rightTechHand = buildTechHand(1);
    handsGroup.add(leftTechHand);
    handsGroup.add(rightTechHand);

    // 3D X-Ray Cassette Held Between Technician's Hands
    const handheldCassette = buildCassetteMesh(
      track,
      matCassetteBody,
      matCassetteEdge,
      matLedStrip
    );
    handheldCassette.position.set(0, 0.02, -0.06);
    handheldCassette.rotation.x = 0.48;
    handheldCassette.scale.setScalar(0.68);
    handheldCassette.visible = false;
    handsGroup.add(handheldCassette);

    // 3D Acoustic Ultrasound Gel Bottle Held in Technician's Right Hand
    const matHandGelTip = track(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
        roughness: 0.12,
        transparent: true,
        opacity: 0.85,
      })
    );
    const matHandProbeAccent = track(
      new THREE.MeshStandardMaterial({
        color: 0x14b8a6,
        emissive: 0x0f766e,
        emissiveIntensity: 0.35,
        roughness: 0.3,
      })
    );
    const handheldGelBottle = new THREE.Group();
    const hhGelBody = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.032, 0.034, 0.145, 16)),
      matVibrantBlue
    );
    handheldGelBottle.add(hhGelBody);
    const hhGelLabel = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0332, 0.0342, 0.056, 16)),
      matClinicalWhite
    );
    hhGelLabel.position.y = -0.008;
    handheldGelBottle.add(hhGelLabel);
    const hhGelNozzle = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.02, 0.052, 14)),
      matClinicalWhite
    );
    hhGelNozzle.position.y = 0.098;
    handheldGelBottle.add(hhGelNozzle);
    const hhGelDrop = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0085, 10, 8)),
      matHandGelTip
    );
    hhGelDrop.position.y = 0.125;
    handheldGelBottle.add(hhGelDrop);
    handheldGelBottle.position.set(0.004, 0.052, -0.056);
    handheldGelBottle.rotation.set(-0.46, 0.12, 0.16);
    handheldGelBottle.visible = false;
    rightTechHand.add(handheldGelBottle);

    // 3D Ultrasound Transducer Probe Held in Technician's Right Hand
    const handheldUsProbe = new THREE.Group();
    const hhProbeShaft = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.02, 0.1, 8, 12)),
      matClinicalWhite
    );
    handheldUsProbe.add(hhProbeShaft);
    const hhProbeCollar = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.022, 0.005, 8, 16)),
      matHandProbeAccent
    );
    hhProbeCollar.rotation.x = Math.PI / 2;
    hhProbeCollar.position.y = 0.052;
    handheldUsProbe.add(hhProbeCollar);
    const hhProbeHead = new THREE.Mesh(
      track(createRoundedBoxGeo(0.07, 0.034, 0.032, 0.01, 0.004)),
      matDarkPad
    );
    hhProbeHead.position.y = 0.078;
    handheldUsProbe.add(hhProbeHead);
    const hhProbeCord = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0065, 0.0065, 0.12, 8)),
      matDarkPad
    );
    hhProbeCord.position.y = -0.105;
    handheldUsProbe.add(hhProbeCord);
    handheldUsProbe.position.set(-0.006, 0.048, -0.068);
    handheldUsProbe.rotation.set(-0.92, 0.15, 0.12);
    handheldUsProbe.visible = false;
    rightTechHand.add(handheldUsProbe);

    // =========================================================================
    // 2. CLINIC ARCHITECTURE, LEAD PARTITION WALL & SWINGING LEAD DOOR
    // =========================================================================
    const interactiveMeshes: THREE.Mesh[] = [];

    const floorMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(24, 24)),
      matFloor
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(1.0, 0, -0.5);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Enlarged Main X-Ray Room Outer Perimeter (x: -5.40 .. +7.40, z: -4.80 .. +2.05)
    const rightWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 4.3, 7.2)),
      matWall
    );
    rightWall.position.set(7.4, 2.15, -1.35);
    rightWall.receiveShadow = true;
    scene.add(rightWall);

    const leftWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 4.3, 10.98)),
      matWall
    );
    leftWall.position.set(-5.4, 2.15, -3.41);
    scene.add(leftWall);

    const rightWainscot = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.05, 1.05, 7.0)),
      matWallLower
    );
    rightWainscot.position.set(7.29, 0.525, -1.35);
    scene.add(rightWainscot);

    const rightDado = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.06, 0.055, 7.0)),
      matChrome
    );
    rightDado.position.set(7.28, 1.07, -1.35);
    scene.add(rightDado);

    const rightBaseboard = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.07, 0.12, 7.02)),
      matBaseboard
    );
    rightBaseboard.position.set(7.28, 0.06, -1.35);
    scene.add(rightBaseboard);

    const leftWainscot = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.05, 1.05, 10.72)),
      matWallLower
    );
    leftWainscot.position.set(-5.29, 0.525, -3.41);
    scene.add(leftWainscot);

    const leftDado = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.06, 0.055, 10.72)),
      matChrome
    );
    leftDado.position.set(-5.28, 1.07, -3.41);
    scene.add(leftDado);

    const leftBaseboard = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.07, 0.12, 10.74)),
      matBaseboard
    );
    leftBaseboard.position.set(-5.28, 0.06, -3.41);
    scene.add(leftBaseboard);

    // North-East Partition Wall Separating X-Ray Room from Dedicated Ultrasound Suite (z = -4.80)
    // Doorway opening: x = 1.70 .. 2.90 (height 2.40m) | Observation window: x = 3.25 .. 5.25 (y: 1.15 .. 2.50)
    const usPartLeftPillar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.48, 4.3, 0.18)),
      matWall
    );
    usPartLeftPillar.position.set(1.46, 2.15, -4.8);
    scene.add(usPartLeftPillar);

    const usPartDoorHeader = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.24, 1.9, 0.18)),
      matWall
    );
    usPartDoorHeader.position.set(2.3, 3.35, -4.8);
    scene.add(usPartDoorHeader);

    const usPartMidPillar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.38, 4.3, 0.18)),
      matWall
    );
    usPartMidPillar.position.set(3.08, 2.15, -4.8);
    scene.add(usPartMidPillar);

    const usPartWindowSill = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.04, 1.15, 0.18)),
      matWall
    );
    usPartWindowSill.position.set(4.25, 0.575, -4.8);
    scene.add(usPartWindowSill);

    const usPartWindowHeader = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.04, 1.8, 0.18)),
      matWall
    );
    usPartWindowHeader.position.set(4.25, 3.4, -4.8);
    scene.add(usPartWindowHeader);

    const usPartRightWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.2, 4.3, 0.18)),
      matWall
    );
    usPartRightWall.position.set(6.35, 2.15, -4.8);
    usPartRightWall.receiveShadow = true;
    scene.add(usPartRightWall);

    // Panoramic Observation Glass into Ultrasound Suite (x: 3.25 .. 5.25, y: 1.15 .. 2.50)
    const usObsGlass = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.98, 1.32)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0xa5f3fc,
          transparent: true,
          opacity: 0.24,
          roughness: 0.08,
          metalness: 0.18,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    usObsGlass.position.set(4.25, 1.825, -4.8);
    scene.add(usObsGlass);

    // Frosted Medical Privacy Band across observation glass
    const usPrivacyStripe = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.96, 0.26)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0xe2e8f0,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    usPrivacyStripe.position.set(4.25, 1.62, -4.79);
    scene.add(usPrivacyStripe);

    // Brushed Aluminum Window Frame Trim
    [
      [4.25, 1.15, 2.04, 0.06],
      [4.25, 2.5, 2.04, 0.06],
    ].forEach(([fx, fy, fw, fh]) => {
      const bar = new THREE.Mesh(
        track(new THREE.BoxGeometry(fw, fh, 0.22)),
        matChrome
      );
      bar.position.set(fx, fy, -4.8);
      scene.add(bar);
    });
    [3.26, 5.24].forEach((fx) => {
      const bar = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.06, 1.4, 0.22)),
        matChrome
      );
      bar.position.set(fx, 1.825, -4.8);
      scene.add(bar);
    });

    // Wainscot, Baseboard, Dado & LED trim along right section of North-East partition
    const backWainscot = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.48, 1.05, 0.04)),
      matWallLower
    );
    backWainscot.position.set(5.16, 0.525, -4.69);
    scene.add(backWainscot);

    const backBaseboard = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.48, 0.12, 0.06)),
      matBaseboard
    );
    backBaseboard.position.set(5.16, 0.06, -4.68);
    scene.add(backBaseboard);

    const backLed = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.9, 0.055, 0.04)),
      matLedStrip
    );
    backLed.position.set(4.32, 3.65, -4.68);
    scene.add(backLed);

    const backDado = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.48, 0.055, 0.06)),
      matChrome
    );
    backDado.position.set(5.16, 1.07, -4.68);
    scene.add(backDado);

    // Warm Architectural Acoustic Wood Slats on Right Wall
    [-2.8, -2.64, -2.48, 0.85, 1.01, 1.17].forEach((sz) => {
      const slat = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.04, 2.6, 0.05)),
        matWarmWood
      );
      slat.position.set(7.29, 2.38, sz);
      scene.add(slat);
    });

    // Medical Gas & Power Headwall Utility Rail on Right Exam Wall (z = -0.45)
    const headwallGroup = new THREE.Group();
    headwallGroup.position.set(7.26, 1.24, -0.45);
    const headwallBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.055, 0.18, 1.48)),
      matChrome
    );
    headwallGroup.add(headwallBar);
    const headwallAccent = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.062, 0.03, 1.44)),
      matTrim
    );
    headwallAccent.position.y = -0.05;
    headwallGroup.add(headwallAccent);
    [
      {z: -0.52, col: 0x10b981}, // Medical O2
      {z: -0.34, col: 0xf59e0b}, // Medical Air
      {z: -0.16, col: 0xe2e8f0}, // Vacuum
    ].forEach((port) => {
      const socket = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 14)),
        track(new THREE.MeshStandardMaterial({color: port.col, roughness: 0.35}))
      );
      socket.rotation.z = Math.PI / 2;
      socket.position.set(-0.025, 0.015, port.z);
      headwallGroup.add(socket);
    });
    [0.14, 0.36, 0.56].forEach((pz) => {
      const outlet = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.035, 0.065, 0.095)),
        matDarkPad
      );
      outlet.position.set(-0.02, 0.015, pz);
      headwallGroup.add(outlet);
    });
    scene.add(headwallGroup);

    // Modern Hospital Wall Clock above Ultrasound Observation Window (x = 4.25, y = 3.16)
    const clockBezel = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 24)),
      matTrim
    );
    clockBezel.rotation.x = Math.PI / 2;
    clockBezel.position.set(4.25, 3.16, -4.69);
    scene.add(clockBezel);
    const clockFace = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.19, 24)),
      track(
        new THREE.MeshStandardMaterial({
          map: hospitalClockTex,
          emissiveMap: hospitalClockTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.22,
          roughness: 0.3,
        })
      )
    );
    clockFace.position.set(4.25, 3.16, -4.66);
    scene.add(clockFace);

    // Architectural High Ceiling (4.20m) & Recessed LED Skylight Coffers
    const ceilingMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(24, 24)),
      matCeiling
    );
    ceilingMesh.rotation.x = Math.PI / 2;
    ceilingMesh.position.set(1.0, 4.2, -0.5);
    scene.add(ceilingMesh);

    [
      [-3.4, -3.1],
      [-1.0, -3.1],
      [1.4, -3.1],
      [3.8, -3.1],
      [5.8, -3.1],
      [-3.4, -0.8],
      [-1.0, -0.8],
      [1.4, -0.8],
      [3.8, -0.8],
      [5.8, -0.8],
      [-3.4, 1.0],
      [-1.0, 1.0],
      [1.4, 1.0],
      [3.8, 1.0],
      [5.8, 1.0],
      [-5.4, 3.6],
      [-2.5, 3.6],
      [-5.4, 6.0],
      [-2.5, 6.0],
      [-2.1, -6.7],
      [2.85, -7.0],
      [5.45, -7.0],
      [1.48, 3.9],
      [1.48, 6.1],
      [5.42, 3.9],
      [5.42, 6.1],
    ].forEach(([lx, lz]) => {
      const cofferOuter = new THREE.Mesh(
        track(createRoundedSlabGeo(1.44, 0.04, 0.9, 0.08, 0.008)),
        matTrim
      );
      cofferOuter.position.set(lx, 4.19, lz);
      scene.add(cofferOuter);

      const cofferFrame = new THREE.Mesh(
        track(createRoundedSlabGeo(1.36, 0.05, 0.82, 0.06, 0.008)),
        matChrome
      );
      cofferFrame.position.set(lx, 4.17, lz);
      scene.add(cofferFrame);

      const cofferPanel = new THREE.Mesh(
        track(new THREE.PlaneGeometry(1.24, 0.7)),
        matCeilingPanel
      );
      cofferPanel.rotation.x = Math.PI / 2;
      cofferPanel.position.set(lx, 4.14, lz);
      scene.add(cofferPanel);
    });

    // Framed Radiography Reference Chart on Enlarged Right Wall
    const chartFrame = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.05, 0.96, 1.28)),
      matTrim
    );
    chartFrame.position.set(7.28, 2.02, -0.45);
    scene.add(chartFrame);

    const chartPoster = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.18, 0.86)),
      track(
        new THREE.MeshStandardMaterial({
          map: wallChartTex,
          emissiveMap: wallChartTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.25,
          roughness: 0.35,
        })
      )
    );
    chartPoster.rotation.y = -Math.PI / 2;
    chartPoster.position.set(7.25, 2.02, -0.45);
    scene.add(chartPoster);

    // Clinical Floor Safety Zone Perimeter Around X-Ray Examination Table
    const examZoneMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x0d9488,
        transparent: true,
        opacity: 0.55,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    [-0.95, 0.95].forEach((ez) => {
      const strip = new THREE.Mesh(
        track(new THREE.PlaneGeometry(3.2, 0.045)),
        examZoneMat
      );
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.011, ez);
      scene.add(strip);
    });
    [-1.6, 1.6].forEach((ex) => {
      const strip = new THREE.Mesh(
        track(new THREE.PlaneGeometry(0.045, 1.94)),
        examZoneMat
      );
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(ex, 0.011, 0);
      scene.add(strip);
    });

    // Standing Zone Floor Decals (Erect Bucky Target + Lead Door Safety Threshold)
    const erectFloorRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.32, 0.38, 32)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0x14b8a6,
          transparent: true,
          opacity: 0.52,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
    );
    erectFloorRing.rotation.x = -Math.PI / 2;
    erectFloorRing.position.set(ERECT_PATIENT_X, 0.015, ERECT_Z);
    scene.add(erectFloorRing);

    const safetyThresholdStrip = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.95, 0.08)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.78,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
    );
    safetyThresholdStrip.rotation.x = -Math.PI / 2;
    safetyThresholdStrip.position.set(-1.04, 0.014, 1.94);
    scene.add(safetyThresholdStrip);

    // Wall Lightbox Relocated Cleanly to Left Wall (x = -5.27, z = -3.25)
    const lightboxGroup = new THREE.Group();
    const lightboxOuter = new THREE.Mesh(
      track(createRoundedBoxGeo(2.44, 1.3, 0.065, 0.045, 0.012)),
      matTrim
    );
    lightboxGroup.add(lightboxOuter);
    const lightboxFrame = new THREE.Mesh(
      track(createRoundedBoxGeo(2.34, 1.2, 0.08, 0.035, 0.008)),
      matChrome
    );
    lightboxGroup.add(lightboxFrame);
    const lightboxScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(2.18, 1.06)),
      track(
        new THREE.MeshStandardMaterial({
          map: lightboxTex,
          emissiveMap: lightboxTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.9,
        })
      )
    );
    lightboxScreen.position.z = 0.045;
    lightboxGroup.add(lightboxScreen);
    lightboxGroup.rotation.y = Math.PI / 2;
    lightboxGroup.position.set(-5.27, 2.02, -3.25);
    scene.add(lightboxGroup);

    // Back-Wall Clinical Cabinetry, Countertop, Sanitizer & Biohazard Bin (x = 6.24, z = -4.50)
    const cabinetGroup = new THREE.Group();
    cabinetGroup.position.set(6.24, 0, -4.5);

    const cabinetToeKick = new THREE.Mesh(
      track(createRoundedSlabGeo(1.5, 0.1, 0.36, 0.025, 0.006)),
      matBaseboard
    );
    cabinetToeKick.position.set(0, 0.05, -0.02);
    cabinetGroup.add(cabinetToeKick);

    const baseCabinet = new THREE.Mesh(
      track(createRoundedBoxGeo(1.56, 0.76, 0.42, 0.024, 0.01)),
      matClinicalWhite
    );
    baseCabinet.position.y = 0.48;
    baseCabinet.castShadow = true;
    cabinetGroup.add(baseCabinet);

    // Beveled cabinet door fronts & sculpted cylindrical bar pulls
    [-0.51, 0, 0.51].forEach((dx) => {
      const doorLeaf = new THREE.Mesh(
        track(createRoundedBoxGeo(0.46, 0.66, 0.024, 0.014, 0.005)),
        matClinicalWhite
      );
      doorLeaf.position.set(dx, 0.48, 0.212);
      cabinetGroup.add(doorLeaf);
    });
    [-0.36, 0.14, 0.64].forEach((hx) => {
      const handle = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.009, 0.14, 6, 8)),
        matChrome
      );
      handle.position.set(hx, 0.66, 0.232);
      cabinetGroup.add(handle);
    });

    const cabinetTop = new THREE.Mesh(
      track(createRoundedSlabGeo(1.64, 0.048, 0.49, 0.032, 0.01)),
      matDarkPad
    );
    cabinetTop.position.y = 0.88;
    cabinetGroup.add(cabinetTop);

    const upperCabinet = new THREE.Mesh(
      track(createRoundedBoxGeo(1.48, 0.62, 0.32, 0.022, 0.01)),
      matClinicalWhite
    );
    upperCabinet.position.set(0, 2.04, -0.04);
    cabinetGroup.add(upperCabinet);

    [-0.36, 0.36].forEach((ux) => {
      const uDoor = new THREE.Mesh(
        track(createRoundedBoxGeo(0.68, 0.56, 0.022, 0.014, 0.005)),
        matClinicalWhite
      );
      uDoor.position.set(ux, 2.04, 0.12);
      cabinetGroup.add(uDoor);
    });

    const upperCabinetLed = new THREE.Mesh(
      track(createRoundedSlabGeo(1.4, 0.025, 0.04, 0.01, 0.004)),
      matLedStrip
    );
    upperCabinetLed.position.set(0, 1.71, 0.06);
    cabinetGroup.add(upperCabinetLed);

    // Tapered Cylindrical Clinical Biohazard Waste Bin beside cabinet
    const binBody = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.17, 0.14, 0.54, 18)),
      matTrim
    );
    binBody.position.set(-1.02, 0.27, 0.02);
    binBody.castShadow = true;
    cabinetGroup.add(binBody);
    const binLid = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.18, 0.185, 0.055, 18)),
      track(new THREE.MeshStandardMaterial({color: 0xd97706, roughness: 0.36}))
    );
    binLid.position.set(-1.02, 0.565, 0.02);
    cabinetGroup.add(binLid);

    scene.add(cabinetGroup);

    // Wall-Mounted Hand Sanitizer Dispenser near Waiting Room Door
    const sanitizerBox = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 0.26, 0.11)),
      matClinicalWhite
    );
    sanitizerBox.position.set(-1.35, 1.38, -4.67);
    scene.add(sanitizerBox);
    const sanitizerStripe = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.12, 0.04, 0.02)),
      matLedStrip
    );
    sanitizerStripe.position.set(-1.35, 1.44, -4.61);
    scene.add(sanitizerStripe);

    // Mobile Lead Apron & Shield Rack (x = -4.82, z = -2.25)
    const apronRackGroup = new THREE.Group();
    apronRackGroup.position.set(-4.82, 0, -2.25);
    const apronBase = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.25, 0.28, 0.045, 16)),
      matTrim
    );
    apronBase.position.y = 0.022;
    apronRackGroup.add(apronBase);
    const apronPole = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.025, 0.032, 1.5, 12)),
      matChrome
    );
    apronPole.position.y = 0.77;
    apronRackGroup.add(apronPole);
    const apronBar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.02, 0.02, 0.58, 12)),
      matChrome
    );
    apronBar.rotation.z = Math.PI / 2;
    apronBar.position.y = 1.5;
    apronRackGroup.add(apronBar);
    const hangingApron = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.42, 0.92, 0.075)),
      matLeadApron
    );
    hangingApron.position.set(0, 1.03, 0);
    hangingApron.castShadow = true;
    apronRackGroup.add(hangingApron);
    const apronStrap = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.43, 0.045, 0.085)),
      matChrome
    );
    apronStrap.position.set(0, 1.32, 0);
    apronRackGroup.add(apronStrap);
    // Thyroid collar & protective glasses hanging cleanly on side hook
    const thyroidCollarHang = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.08, 0.025, 8, 16, Math.PI * 1.4)),
      matVibrantAmber
    );
    thyroidCollarHang.position.set(0.24, 1.38, 0.03);
    thyroidCollarHang.rotation.z = Math.PI * 0.8;
    apronRackGroup.add(thyroidCollarHang);
    scene.add(apronRackGroup);

    // Second Framed Anatomical Positioning Poster on Left Wall (x = -5.29, z = -1.15)
    const leftPosterFrame = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.045, 0.92, 1.2)),
      matTrim
    );
    leftPosterFrame.position.set(-5.29, 2.02, -1.15);
    scene.add(leftPosterFrame);
    const leftPosterFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.12, 0.82)),
      track(
        new THREE.MeshStandardMaterial({
          map: wallChartTex,
          emissiveMap: wallChartTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.24,
          roughness: 0.35,
        })
      )
    );
    leftPosterFace.rotation.y = Math.PI / 2;
    leftPosterFace.position.set(-5.26, 2.02, -1.15);
    scene.add(leftPosterFace);

    // Rolling Multi-Drawer Colored Medical Supply & Emergency Crash Cart (x = 6.62, z = -2.65)
    const crashCartGroup = new THREE.Group();
    crashCartGroup.position.set(6.62, 0, -2.65);
    crashCartGroup.rotation.y = -Math.PI / 2 - 0.15;
    const cartFrame = new THREE.Mesh(
      track(createRoundedBoxGeo(0.68, 0.84, 0.48, 0.035, 0.012)),
      matClinicalWhite
    );
    cartFrame.position.y = 0.5;
    cartFrame.castShadow = true;
    crashCartGroup.add(cartFrame);
    const cartTopTray = new THREE.Mesh(
      track(createRoundedSlabGeo(0.73, 0.045, 0.53, 0.035, 0.01)),
      matTrim
    );
    cartTopTray.position.y = 0.93;
    crashCartGroup.add(cartTopTray);
    const cartHandleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.93, 0.14),
      new THREE.Vector3(-0.42, 0.98, 0.14),
      new THREE.Vector3(-0.42, 0.98, -0.14),
      new THREE.Vector3(-0.34, 0.93, -0.14),
    ]);
    const cartHandle = new THREE.Mesh(
      track(new THREE.TubeGeometry(cartHandleCurve, 12, 0.013, 8, false)),
      matChrome
    );
    crashCartGroup.add(cartHandle);
    [
      [-0.28, -0.18],
      [0.28, -0.18],
      [-0.28, 0.18],
      [0.28, 0.18],
    ].forEach(([cx, cz]) => {
      const wheel = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.045, 0.045, 0.032, 16)),
        matDarkPad
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(cx, 0.045, cz);
      crashCartGroup.add(wheel);
    });
    const drawerMats = [
      matVibrantBlue,
      matVibrantEmerald,
      matVibrantAmber,
      matVibrantCoral,
    ];
    drawerMats.forEach((dMat, idx) => {
      const dy = 0.78 - idx * 0.17;
      const drawer = new THREE.Mesh(
        track(createRoundedBoxGeo(0.58, 0.13, 0.032, 0.018, 0.006)),
        dMat
      );
      drawer.position.set(0, dy, 0.245);
      crashCartGroup.add(drawer);
      const pull = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.009, 0.19, 6, 8)),
        matChrome
      );
      pull.rotation.z = Math.PI / 2;
      pull.position.set(0, dy, 0.268);
      crashCartGroup.add(pull);
    });
    const gloveBox = new THREE.Mesh(
      track(createRoundedBoxGeo(0.22, 0.09, 0.13, 0.016, 0.006)),
      matVibrantBlue
    );
    gloveBox.position.set(-0.18, 0.995, 0);
    crashCartGroup.add(gloveBox);
    const sharpsBin = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.088, 0.072, 0.22, 16)),
      matVibrantAmber
    );
    sharpsBin.position.set(0.18, 1.06, -0.04);
    crashCartGroup.add(sharpsBin);
    const sharpsLid = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.095, 0.095, 0.032, 16)),
      matVibrantCoral
    );
    sharpsLid.position.set(0.18, 1.18, -0.04);
    crashCartGroup.add(sharpsLid);
    scene.add(crashCartGroup);

    // Mobile Stainless IV Drip Stand with Dual Sculpted Fluid Bags & Tubes (x = -2.42, z = -1.78)
    const ivStandGroup = new THREE.Group();
    ivStandGroup.position.set(-2.42, 0, -1.78);
    const ivBase = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.22, 0.26, 0.038, 16)),
      matTrim
    );
    ivBase.position.y = 0.03;
    ivStandGroup.add(ivBase);
    const ivPole = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.016, 0.022, 1.92, 12)),
      matChrome
    );
    ivPole.position.y = 0.98;
    ivStandGroup.add(ivPole);
    const ivHookBar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 8)),
      matChrome
    );
    ivHookBar.rotation.z = Math.PI / 2;
    ivHookBar.position.y = 1.92;
    ivStandGroup.add(ivHookBar);
    const salineBag = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.04, 0.11, 8, 12)),
      matVibrantBlue
    );
    salineBag.scale.set(1, 1, 0.55);
    salineBag.position.set(-0.13, 1.76, 0);
    ivStandGroup.add(salineBag);
    const contrastBag = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.038, 0.1, 8, 12)),
      matVibrantAmber
    );
    contrastBag.scale.set(1, 1, 0.55);
    contrastBag.position.set(0.13, 1.78, 0);
    ivStandGroup.add(contrastBag);
    const ivTubeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.13, 1.66, 0),
      new THREE.Vector3(-0.08, 1.38, 0.05),
      new THREE.Vector3(-0.02, 1.05, 0.03),
    ]);
    const ivTube = new THREE.Mesh(
      track(new THREE.TubeGeometry(ivTubeCurve, 10, 0.005, 6, false)),
      matClinicalWhite
    );
    ivStandGroup.add(ivTube);
    scene.add(ivStandGroup);

    // Colorful Oblique Radiolucent Positioning Wedges resting on Cabinet Counter
    const wedgeBlue = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 3)),
      matVibrantBlue
    );
    wedgeBlue.rotation.z = Math.PI / 2;
    wedgeBlue.position.set(6.62, 0.96, -4.46);
    scene.add(wedgeBlue);
    const wedgeEmerald = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 3)),
      matVibrantEmerald
    );
    wedgeEmerald.rotation.z = Math.PI / 2;
    wedgeEmerald.position.set(6.3, 0.95, -4.46);
    scene.add(wedgeEmerald);

    // Non-Slip Surgical Step Stool Beside Examination Table (x = -0.92, z = 0.84)
    const stepStoolGroup = new THREE.Group();
    stepStoolGroup.position.set(-0.92, 0, 0.84);
    const stepPlatform = new THREE.Mesh(
      track(createRoundedSlabGeo(0.44, 0.044, 0.32, 0.04, 0.008)),
      matVibrantEmerald
    );
    stepPlatform.position.y = 0.2;
    stepStoolGroup.add(stepPlatform);
    [
      [-0.17, -0.11],
      [0.17, -0.11],
      [-0.17, 0.11],
      [0.17, 0.11],
    ].forEach(([lx, lz]) => {
      const sLeg = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.015, 0.018, 0.2, 10)),
        matChrome
      );
      sLeg.position.set(lx, 0.1, lz);
      stepStoolGroup.add(sLeg);
    });
    scene.add(stepStoolGroup);

    // Sculpted Ceramic Botanical Planter (x = 6.72, z = -1.55)
    const planterGroup = buildBotanicalPlanter(
      track,
      matClinicalWhite,
      matWarmWood,
      matBaseboard,
      matFoliage,
      sharedPotGeo,
      sharedLeafGeo,
      1.0
    );
    planterGroup.position.set(6.72, 0, -1.55);
    scene.add(planterGroup);

    // =========================================================================
    // 2B. SEPARATE ULTRASOUND SUITE ROOM (غرفة السونار) — x: +1.25..+7.40, z: -9.20..-4.80
    // =========================================================================
    const usRoomGroup = new THREE.Group();
    scene.add(usRoomGroup);

    // Enclosed Ultrasound Suite Perimeter Walls (separate from X-Ray & Waiting rooms)
    const usWestWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 4.3, 4.58)),
      matWall
    );
    usWestWall.position.set(1.25, 2.15, -7.0);
    usRoomGroup.add(usWestWall);

    const usNorthWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(6.35, 4.3, 0.18)),
      matWall
    );
    usNorthWall.position.set(4.32, 2.15, -9.2);
    usNorthWall.receiveShadow = true;
    usRoomGroup.add(usNorthWall);

    const usEastWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 4.3, 4.58)),
      matWall
    );
    usEastWall.position.set(7.4, 2.15, -7.0);
    usEastWall.receiveShadow = true;
    usRoomGroup.add(usEastWall);

    // Calm Clinical Slate-Teal Vinyl Floor Inlay inside Ultrasound Room
    const usFloorInlay = new THREE.Mesh(
      track(new THREE.PlaneGeometry(5.96, 4.22)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x1e3240,
          roughness: 0.42,
          metalness: 0.06,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
    );
    usFloorInlay.rotation.x = -Math.PI / 2;
    usFloorInlay.position.set(4.32, 0.008, -7.0);
    usFloorInlay.receiveShadow = true;
    usRoomGroup.add(usFloorInlay);

    // Calming Teal Clinical Accent Strip & Dado on Ultrasound North Wall
    const usNorthWainscot = new THREE.Mesh(
      track(new THREE.BoxGeometry(6.1, 1.05, 0.04)),
      track(new THREE.MeshStandardMaterial({color: 0x0f766e, roughness: 0.55}))
    );
    usNorthWainscot.position.set(4.32, 0.525, -9.09);
    usRoomGroup.add(usNorthWainscot);

    const usNorthDado = new THREE.Mesh(
      track(new THREE.BoxGeometry(6.1, 0.055, 0.06)),
      matChrome
    );
    usNorthDado.position.set(4.32, 1.07, -9.08);
    usRoomGroup.add(usNorthDado);

    const usNorthLed = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.6, 0.055, 0.04)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x5eead4,
          emissive: 0x14b8a6,
          emissiveIntensity: 0.9,
        })
      )
    );
    usNorthLed.position.set(4.32, 3.45, -9.08);
    usRoomGroup.add(usNorthLed);

    // Soft Dedicated Illumination inside Ultrasound Suite
    if (!isSoftwareGl && !isVeryLowEnd) {
      const usRoomLight = new THREE.PointLight(0xdffbf8, 2.2, 10, 1.5);
      usRoomLight.position.set(4.3, 3.4, -7.0);
      usRoomGroup.add(usRoomLight);
    }

    // Illuminated Overhead Door Plaque: "غرفة السونار · ULTRASOUND SUITE"
    const usSignCanvas = document.createElement('canvas');
    usSignCanvas.width = 512;
    usSignCanvas.height = 128;
    const usSignCtx = usSignCanvas.getContext('2d');
    if (usSignCtx) {
      usSignCtx.fillStyle = '#082f49';
      usSignCtx.fillRect(0, 0, 512, 128);
      usSignCtx.strokeStyle = '#14b8a6';
      usSignCtx.lineWidth = 8;
      usSignCtx.strokeRect(6, 6, 500, 116);
      usSignCtx.fillStyle = '#2dd4bf';
      usSignCtx.font = 'bold 34px system-ui, -apple-system, sans-serif';
      usSignCtx.textAlign = 'center';
      usSignCtx.fillText('غرفة السونار · ULTRASOUND', 256, 56);
      usSignCtx.fillStyle = '#e2e8f0';
      usSignCtx.font = 'bold 22px system-ui, -apple-system, sans-serif';
      usSignCtx.fillText('MULTI-EXAM SONOGRAPHY · $15', 256, 98);
    }
    const usSignTex = track(new THREE.CanvasTexture(usSignCanvas));
    usSignTex.colorSpace = THREE.SRGBColorSpace;
    const usSignMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.48, 0.34, 0.06)),
      track(
        new THREE.MeshStandardMaterial({
          map: usSignTex,
          emissiveMap: usSignTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.72,
          roughness: 0.25,
        })
      )
    );
    usSignMesh.position.set(2.3, 2.68, -4.68);
    usRoomGroup.add(usSignMesh);

    // Swinging Medical Door for Ultrasound Suite (x: 1.70 .. 2.90, z = -4.80)
    const usDoorFrameMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        roughness: 0.36,
        metalness: 0.32,
      })
    );
    [1.7, 2.9].forEach((dx) => {
      const jamb = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.07, 2.44, 0.22)),
        usDoorFrameMat
      );
      jamb.position.set(dx, 1.22, -4.8);
      usRoomGroup.add(jamb);
    });
    const usDoorLintel = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.27, 0.08, 0.22)),
      usDoorFrameMat
    );
    usDoorLintel.position.set(2.3, 2.42, -4.8);
    usRoomGroup.add(usDoorLintel);

    const usDoorPivot = new THREE.Group();
    usDoorPivot.position.set(1.73, 0, -4.8);
    usRoomGroup.add(usDoorPivot);

    const usDoorLeaf = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.14, 2.34, 0.065)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          roughness: 0.34,
          metalness: 0.08,
        })
      )
    );
    usDoorLeaf.position.set(0.57, 1.17, 0);
    usDoorLeaf.castShadow = !isSoftwareGl;
    usDoorLeaf.layers.enable(1);
    usDoorLeaf.userData.action = {
      type: 'ULTRASOUND_DOOR',
    } satisfies SceneTargetAction;
    interactiveMeshes.push(usDoorLeaf);
    usDoorPivot.add(usDoorLeaf);

    const usDoorAccentStripe = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.1, 0.14, 0.075)),
      track(new THREE.MeshStandardMaterial({color: 0x0d9488, roughness: 0.32}))
    );
    usDoorAccentStripe.position.set(0.57, 1.02, 0);
    usDoorPivot.add(usDoorAccentStripe);

    const usDoorWindow = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.36, 0.88, 0.074)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x99f6e4,
          transparent: true,
          opacity: 0.48,
          roughness: 0.12,
          metalness: 0.15,
        })
      )
    );
    usDoorWindow.position.set(0.68, 1.66, 0);
    usDoorPivot.add(usDoorWindow);

    const usDoorHandleFront = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.014, 0.24, 6, 10)),
      matChrome
    );
    usDoorHandleFront.position.set(0.98, 1.06, 0.06);
    usDoorPivot.add(usDoorHandleFront);

    const usDoorHandleBack = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.014, 0.24, 6, 10)),
      matChrome
    );
    usDoorHandleBack.position.set(0.98, 1.06, -0.06);
    usDoorPivot.add(usDoorHandleBack);

    // Ultrasound Examination Bed (Centered at US_BED_X = 5.10, US_BED_Z = -7.45)
    const usBedGroup = new THREE.Group();
    usBedGroup.position.set(US_BED_X, 0, US_BED_Z);
    usRoomGroup.add(usBedGroup);

    const usBedPedestal = new THREE.Mesh(
      track(createRoundedBoxGeo(1.18, 0.66, 0.52, 0.05, 0.014)),
      matClinicalWhite
    );
    usBedPedestal.position.y = 0.34;
    usBedPedestal.castShadow = !isSoftwareGl;
    usBedGroup.add(usBedPedestal);

    const usBedBaseSkirt = new THREE.Mesh(
      track(createRoundedSlabGeo(1.36, 0.07, 0.64, 0.04, 0.01)),
      matTrim
    );
    usBedBaseSkirt.position.y = 0.04;
    usBedGroup.add(usBedBaseSkirt);

    const usBedDeck = new THREE.Mesh(
      track(createRoundedSlabGeo(2.08, 0.08, 0.82, 0.05, 0.012)),
      matTrim
    );
    usBedDeck.position.y = 0.71;
    usBedGroup.add(usBedDeck);

    const usMattressMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        roughness: 0.56,
        metalness: 0.04,
      })
    );
    const usMattress = new THREE.Mesh(
      track(createRoundedSlabGeo(2.02, 0.13, 0.78, 0.055, 0.018)),
      usMattressMat
    );
    usMattress.position.y = 0.815;
    usMattress.receiveShadow = true;
    usBedGroup.add(usMattress);

    // Crisp White Medical Paper Sheet across mattress + Head Pillow (head at -X)
    const usPaperSheet = new THREE.Mesh(
      track(createRoundedSlabGeo(1.72, 0.014, 0.66, 0.02, 0.004)),
      track(new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.85}))
    );
    usPaperSheet.position.set(0.08, 0.885, 0);
    usBedGroup.add(usPaperSheet);

    const usPillow = new THREE.Mesh(
      track(createRoundedSlabGeo(0.36, 0.11, 0.52, 0.05, 0.02)),
      matClinicalWhite
    );
    usPillow.position.set(-0.76, 0.92, 0);
    usBedGroup.add(usPillow);

    // Disposable Paper Roll Holder at Bed Head (-X end)
    const usPaperRoll = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.048, 0.048, 0.64, 16)),
      matClinicalWhite
    );
    usPaperRoll.rotation.x = Math.PI / 2;
    usPaperRoll.position.set(-1.04, 0.76, 0);
    usBedGroup.add(usPaperRoll);

    // =========================================================================
    // 2C. COMPOSITE 3D ULTRASOUND MACHINE CART (جهاز السونار)
    // =========================================================================
    const usMachineGroup = new THREE.Group();
    usMachineGroup.position.set(3.45, 0, -7.12);
    usMachineGroup.rotation.y = 0.42;
    usRoomGroup.add(usMachineGroup);

    const registerUsMachineHit = (mesh: THREE.Mesh) => {
      mesh.layers.enable(1);
      mesh.userData.action = {
        type: 'ULTRASOUND_MACHINE',
      } satisfies SceneTargetAction;
      interactiveMeshes.push(mesh);
    };

    // Wheeled Mobile Base + 4 Medical Casters
    const usCartBase = new THREE.Mesh(
      track(createRoundedSlabGeo(0.68, 0.09, 0.76, 0.06, 0.015)),
      matTrim
    );
    usCartBase.position.y = 0.11;
    usCartBase.castShadow = !isSoftwareGl;
    registerUsMachineHit(usCartBase);
    usMachineGroup.add(usCartBase);

    [
      [-0.25, -0.28],
      [0.25, -0.28],
      [-0.25, 0.28],
      [0.25, 0.28],
    ].forEach(([wx, wz]) => {
      const caster = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.052, 0.052, 0.036, 16)),
        matDarkPad
      );
      caster.rotation.z = Math.PI / 2;
      caster.position.set(wx, 0.052, wz);
      usMachineGroup.add(caster);
    });

    // Sculpted Main Ultrasound Processor Tower
    const usTowerBody = new THREE.Mesh(
      track(createRoundedBoxGeo(0.48, 0.72, 0.56, 0.045, 0.014)),
      matClinicalWhite
    );
    usTowerBody.position.set(0, 0.52, -0.04);
    usTowerBody.castShadow = !isSoftwareGl;
    registerUsMachineHit(usTowerBody);
    usMachineGroup.add(usTowerBody);

    // Teal Trim Accent + Thermal Sonogram Printer Bay on Front Face
    const usFrontAccent = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.42, 0.05, 0.03)),
      track(new THREE.MeshStandardMaterial({color: 0x0d9488, roughness: 0.3}))
    );
    usFrontAccent.position.set(0, 0.76, 0.245);
    usMachineGroup.add(usFrontAccent);

    const usPrinterSlot = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.32, 0.14, 0.04)),
      matDarkPad
    );
    usPrinterSlot.position.set(0, 0.56, 0.24);
    usMachineGroup.add(usPrinterSlot);

    // Ergonomic Slanted Control Deck with Illuminated Keys, TGC Sliders & Glowing Trackball
    const usDeckPivot = new THREE.Group();
    usDeckPivot.position.set(0, 0.94, 0.1);
    usDeckPivot.rotation.x = 0.18;
    usMachineGroup.add(usDeckPivot);

    const usDeckBase = new THREE.Mesh(
      track(createRoundedSlabGeo(0.66, 0.09, 0.52, 0.045, 0.012)),
      matClinicalWhite
    );
    registerUsMachineHit(usDeckBase);
    usDeckPivot.add(usDeckBase);

    // Procedural Ultrasound Keyboard & Controls Texture
    const usKeysCanvas = document.createElement('canvas');
    usKeysCanvas.width = 256;
    usKeysCanvas.height = 192;
    const ukCtx = usKeysCanvas.getContext('2d');
    if (ukCtx) {
      ukCtx.fillStyle = '#0f172a';
      ukCtx.fillRect(0, 0, 256, 192);
      // TGC slider grooves on right
      for (let i = 0; i < 6; i++) {
        ukCtx.fillStyle = '#334155';
        ukCtx.fillRect(178, 18 + i * 22, 62, 6);
        ukCtx.fillStyle = '#2dd4bf';
        ukCtx.fillRect(198 + ((i * 7) % 24), 15 + i * 22, 12, 12);
      }
      // Illuminated mode buttons
      ['B-MODE', 'FREEZE', 'GAIN', 'DEPTH'].forEach((lbl, idx) => {
        ukCtx.fillStyle = idx === 0 ? '#0d9488' : '#1e293b';
        ukCtx.fillRect(14 + idx * 38, 16, 32, 24);
        ukCtx.strokeStyle = '#38bdf8';
        ukCtx.lineWidth = 1.5;
        ukCtx.strokeRect(14 + idx * 38, 16, 32, 24);
        ukCtx.fillStyle = '#e2e8f0';
        ukCtx.font = 'bold 7px monospace';
        ukCtx.textAlign = 'center';
        ukCtx.fillText(lbl, 30 + idx * 38, 31);
      });
      // QWERTY backlit mini keys at bottom
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 10; c++) {
          ukCtx.fillStyle = '#1e293b';
          ukCtx.fillRect(14 + c * 15, 118 + r * 18, 12, 13);
        }
      }
    }
    const usKeysTex = track(new THREE.CanvasTexture(usKeysCanvas));
    usKeysTex.colorSpace = THREE.SRGBColorSpace;
    const usDeckPanel = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.58, 0.42)),
      track(
        new THREE.MeshStandardMaterial({
          map: usKeysTex,
          emissiveMap: usKeysTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.45,
          roughness: 0.35,
        })
      )
    );
    usDeckPanel.rotation.x = -Math.PI / 2;
    usDeckPanel.position.y = 0.048;
    usDeckPivot.add(usDeckPanel);

    // Central Backlit Trackball Sphere
    const usTrackball = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.036, 16, 12)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.65,
          roughness: 0.18,
          metalness: 0.2,
        })
      )
    );
    usTrackball.position.set(-0.04, 0.056, 0.02);
    usDeckPivot.add(usTrackball);

    // Articulated Monitor Arm + Widescreen Live B-Mode Sonogram Display
    const usArmPost = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.034, 0.04, 0.44, 14)),
      matChrome
    );
    usArmPost.position.set(0, 1.18, -0.14);
    usMachineGroup.add(usArmPost);

    const usMonitorBezel = new THREE.Mesh(
      track(createRoundedBoxGeo(0.72, 0.48, 0.055, 0.03, 0.008)),
      matDarkPad
    );
    usMonitorBezel.position.set(0, 1.5, -0.08);
    usMonitorBezel.rotation.x = -0.08;
    registerUsMachineHit(usMonitorBezel);
    usMachineGroup.add(usMonitorBezel);

    // Procedural Live B-Mode Ultrasound Sonogram Texture for 3D Monitor
    const usScreenCanvas = document.createElement('canvas');
    usScreenCanvas.width = 512;
    usScreenCanvas.height = 360;
    const usCtx = usScreenCanvas.getContext('2d');
    if (usCtx) {
      usCtx.fillStyle = '#020617';
      usCtx.fillRect(0, 0, 512, 360);
      // Top clinical bar
      usCtx.fillStyle = '#0f172a';
      usCtx.fillRect(0, 0, 512, 34);
      usCtx.fillStyle = '#2dd4bf';
      usCtx.font = 'bold 16px monospace';
      usCtx.fillText('US B-MODE  |  CONVEX 4.0 MHz  |  DEPTH 15cm', 18, 22);
      // Curved curvilinear sector fan
      usCtx.save();
      usCtx.beginPath();
      usCtx.moveTo(256, 48);
      usCtx.arc(256, 48, 270, Math.PI * 0.24, Math.PI * 0.76);
      usCtx.closePath();
      usCtx.clip();
      const grad = usCtx.createRadialGradient(256, 80, 20, 256, 190, 250);
      grad.addColorStop(0, '#64748b');
      grad.addColorStop(0.35, '#334155');
      grad.addColorStop(0.65, '#1e293b');
      grad.addColorStop(1, '#020617');
      usCtx.fillStyle = grad;
      usCtx.fillRect(40, 48, 432, 300);
      // Subtle anatomical oval silhouette in B-mode sector
      usCtx.fillStyle = 'rgba(148,163,184,0.34)';
      usCtx.beginPath();
      usCtx.ellipse(256, 192, 92, 54, -0.08, 0, Math.PI * 2);
      usCtx.fill();
      usCtx.fillStyle = 'rgba(15,23,42,0.72)';
      usCtx.beginPath();
      usCtx.ellipse(256, 192, 52, 28, -0.08, 0, Math.PI * 2);
      usCtx.fill();
      usCtx.fillStyle = 'rgba(226,232,240,0.65)';
      usCtx.beginPath();
      usCtx.ellipse(256, 192, 24, 12, -0.08, 0, Math.PI * 2);
      usCtx.fill();
      usCtx.restore();
      // Depth scale ticks on right edge
      usCtx.fillStyle = '#38bdf8';
      for (let t = 0; t < 8; t++) {
        usCtx.fillRect(468, 60 + t * 34, 14, 2);
      }
      usCtx.fillStyle = '#94a3b8';
      usCtx.font = '12px monospace';
      usCtx.fillText('GAIN 65%   DR 60dB   RENAL / OB', 18, 344);
    }
    const usMonitorTex = track(new THREE.CanvasTexture(usScreenCanvas));
    usMonitorTex.colorSpace = THREE.SRGBColorSpace;
    const usMonitorMat = track(
      new THREE.MeshStandardMaterial({
        map: usMonitorTex,
        emissiveMap: usMonitorTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.85,
        roughness: 0.16,
      })
    );
    const usMonitorScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.66, 0.42)),
      usMonitorMat
    );
    usMonitorScreen.position.set(0, 1.5, -0.048);
    usMonitorScreen.rotation.x = -0.08;
    registerUsMachineHit(usMonitorScreen);
    usMachineGroup.add(usMonitorScreen);

    // Side Holster + Curvilinear Convex Transducer Probe + Curved Cable + Blue Gel Bottle
    const registerUsToolHit = (
      mesh: THREE.Mesh,
      action: SceneTargetAction
    ) => {
      mesh.layers.enable(1);
      mesh.userData.action = action;
      interactiveMeshes.push(mesh);
    };

    const usHolster = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.042, 0.036, 0.12, 14)),
      matTrim
    );
    usHolster.position.set(0.35, 0.92, 0.08);
    registerUsToolHit(usHolster, {type: 'US_PROBE_HOLSTER'});
    usMachineGroup.add(usHolster);

    const usProbeHandle = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.022, 0.11, 8, 12)),
      matClinicalWhite
    );
    usProbeHandle.position.set(0.35, 1.02, 0.08);
    registerUsToolHit(usProbeHandle, {type: 'US_PROBE_HOLSTER'});
    usMachineGroup.add(usProbeHandle);

    const usProbeHead = new THREE.Mesh(
      track(createRoundedBoxGeo(0.075, 0.04, 0.034, 0.012, 0.005)),
      matDarkPad
    );
    usProbeHead.position.set(0.35, 1.09, 0.08);
    registerUsToolHit(usProbeHead, {type: 'US_PROBE_HOLSTER'});
    usMachineGroup.add(usProbeHead);

    const usProbeGlowMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x2dd4bf,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const usProbeGlowRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.055, 0.076, 22)),
      usProbeGlowMat
    );
    usProbeGlowRing.rotation.x = -Math.PI / 2;
    usProbeGlowRing.position.set(0.35, 0.98, 0.08);
    usMachineGroup.add(usProbeGlowRing);

    const usProbeCableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.35, 0.9, 0.08),
      new THREE.Vector3(0.38, 0.62, 0.16),
      new THREE.Vector3(0.3, 0.42, 0.14),
      new THREE.Vector3(0.24, 0.58, 0.12),
    ]);
    const usProbeCable = new THREE.Mesh(
      track(new THREE.TubeGeometry(usProbeCableCurve, 16, 0.008, 8, false)),
      matDarkPad
    );
    usMachineGroup.add(usProbeCable);

    // Upright Blue Acoustic Ultrasound Gel Bottle on Side Tray
    const usGelBottle = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.036, 0.038, 0.16, 14)),
      matVibrantBlue
    );
    usGelBottle.position.set(-0.34, 0.98, 0.08);
    registerUsToolHit(usGelBottle, {type: 'US_GEL_BOTTLE'});
    usMachineGroup.add(usGelBottle);

    const usGelCap = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.022, 0.055, 12)),
      matClinicalWhite
    );
    usGelCap.position.set(-0.34, 1.085, 0.08);
    registerUsToolHit(usGelCap, {type: 'US_GEL_BOTTLE'});
    usMachineGroup.add(usGelCap);

    const usGelHitBox = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.08, 0.08, 0.25, 10)),
      track(new THREE.MeshBasicMaterial({visible: false}))
    );
    usGelHitBox.position.set(-0.34, 1.01, 0.08);
    registerUsToolHit(usGelHitBox, {type: 'US_GEL_BOTTLE'});
    usMachineGroup.add(usGelHitBox);

    const usGelGlowMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const usGelGlowRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.055, 0.076, 22)),
      usGelGlowMat
    );
    usGelGlowRing.rotation.x = -Math.PI / 2;
    usGelGlowRing.position.set(-0.34, 0.905, 0.08);
    usMachineGroup.add(usGelGlowRing);

    // Rolling Clinician Stool in Ultrasound Room (x = 4.25, z = -6.28)
    const usStoolGroup = new THREE.Group();
    usStoolGroup.position.set(4.25, 0, -6.28);
    const usStoolBase = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.22, 0.25, 0.04, 16)),
      matChrome
    );
    usStoolBase.position.y = 0.05;
    usStoolGroup.add(usStoolBase);
    const usStoolPost = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.028, 0.032, 0.44, 12)),
      matChrome
    );
    usStoolPost.position.y = 0.29;
    usStoolGroup.add(usStoolPost);
    const usStoolSeat = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.2, 0.19, 0.075, 18)),
      usMattressMat
    );
    usStoolSeat.position.y = 0.53;
    usStoolGroup.add(usStoolSeat);
    usRoomGroup.add(usStoolGroup);

    // Framed Ultrasound Clinical Reference Chart on Ultrasound North Wall (x = 4.95, y = 2.02, z = -9.08)
    const usChartFrame = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.38, 0.94, 0.05)),
      matTrim
    );
    usChartFrame.position.set(4.95, 2.02, -9.08);
    usRoomGroup.add(usChartFrame);
    const usChartFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.28, 0.84)),
      track(
        new THREE.MeshStandardMaterial({
          map: usMonitorTex,
          emissiveMap: usMonitorTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.35,
          roughness: 0.3,
        })
      )
    );
    usChartFace.position.set(4.95, 2.02, -9.05);
    usRoomGroup.add(usChartFace);

    // =========================================================================
    // 2A. PATIENT WAITING ROOM (VISIBLE THROUGH CLEAR GLASS DOOR & WINDOWS)
    // =========================================================================
    const waitingRoomGroup = new THREE.Group();

    const buildWaitingPartitionPillar = (xCenter: number, width: number) => {
      const top = new THREE.Mesh(
        track(new THREE.BoxGeometry(width, 4.2, 0.16)),
        matWall
      );
      top.position.set(xCenter, 2.1, -4.8);
      waitingRoomGroup.add(top);

      const bot = new THREE.Mesh(
        track(new THREE.BoxGeometry(width + 0.01, 1.05, 0.18)),
        matWallLower
      );
      bot.position.set(xCenter, 0.525, -4.8);
      waitingRoomGroup.add(bot);
    };

    const buildWaitingGlassPanel = (xStart: number, xEnd: number) => {
      const w = xEnd - xStart;
      const cx = (xStart + xEnd) / 2;

      const knee = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.02, 0.68, 0.17)),
        matWallLower
      );
      knee.position.set(cx, 0.34, -4.8);
      waitingRoomGroup.add(knee);

      const sill = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.02, 0.06, 0.22)),
        matChrome
      );
      sill.position.set(cx, 0.7, -4.8);
      waitingRoomGroup.add(sill);

      const glass = new THREE.Mesh(
        track(new THREE.BoxGeometry(w, 2.08, 0.035)),
        matSuiteWindowGlass
      );
      glass.position.set(cx, 1.76, -4.8);
      waitingRoomGroup.add(glass);

      const headRail = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.02, 0.08, 0.22)),
        matChrome
      );
      headRail.position.set(cx, 2.82, -4.8);
      waitingRoomGroup.add(headRail);

      const upper = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.02, 1.38, 0.16)),
        matWall
      );
      upper.position.set(cx, 3.51, -4.8);
      waitingRoomGroup.add(upper);
    };

    buildWaitingPartitionPillar(-5.075, 0.65); // -5.40 .. -4.75
    buildWaitingGlassPanel(-4.75, -2.95); // Left Waiting Observation Window
    buildWaitingPartitionPillar(-2.875, 0.15); // -2.95 .. -2.80
    // Door opening at x: -2.80 .. -1.45 (width 1.35m)
    buildWaitingPartitionPillar(-1.375, 0.15); // -1.45 .. -1.30
    buildWaitingGlassPanel(-1.3, 0.75); // Right Waiting Observation Window
    buildWaitingPartitionPillar(1.0, 0.5); // +0.75 .. +1.25

    // Door Lintel & Illuminated Waiting Room Sign above Glass Door (facing South into Exam Room)
    const waitingDoorLintel = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.4, 1.75, 0.17)),
      matWall
    );
    waitingDoorLintel.position.set(-2.125, 3.325, -4.8);
    waitingRoomGroup.add(waitingDoorLintel);

    const waitingHeaderBack = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.3, 0.45, 0.045)),
      matChrome
    );
    waitingHeaderBack.position.set(-2.125, 3.18, -4.67);
    waitingRoomGroup.add(waitingHeaderBack);

    const waitingHeaderFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(2.22, 0.39)),
      track(
        new THREE.MeshStandardMaterial({
          map: waitingHeaderTex,
          emissiveMap: waitingHeaderTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.85,
        })
      )
    );
    waitingHeaderFace.position.set(-2.125, 3.18, -4.642);
    waitingRoomGroup.add(waitingHeaderFace);

    // Tempered Clear Glass Door to Waiting Room (hinged at x = -2.80, z = -4.80)
    const waitingDoorPivot = new THREE.Group();
    waitingDoorPivot.position.set(-2.8, 0, -4.8);

    const waitGlassLeaf = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.3, 2.42, 0.045)),
      matSuiteWindowGlass
    );
    waitGlassLeaf.position.set(0.66, 1.22, 0);
    waitGlassLeaf.layers.enable(1);
    waitGlassLeaf.userData.action = {
      type: 'WAITING_DOOR',
    } satisfies SceneTargetAction;
    waitingDoorPivot.add(waitGlassLeaf);
    interactiveMeshes.push(waitGlassLeaf);

    // Chrome perimeter stiles & push bar on glass door
    const waitStileL = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.06, 2.44, 0.065)),
      matChrome
    );
    waitStileL.position.set(0.03, 1.22, 0);
    waitingDoorPivot.add(waitStileL);

    const waitStileR = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.06, 2.44, 0.065)),
      matChrome
    );
    waitStileR.position.set(1.29, 1.22, 0);
    waitingDoorPivot.add(waitStileR);

    const waitBottomRail = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.32, 0.14, 0.068)),
      matChrome
    );
    waitBottomRail.position.set(0.66, 0.07, 0);
    waitingDoorPivot.add(waitBottomRail);

    const waitTopRail = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.32, 0.08, 0.068)),
      matChrome
    );
    waitTopRail.position.set(0.66, 2.4, 0);
    waitingDoorPivot.add(waitTopRail);

    const waitPushBar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.018, 0.018, 0.65, 12)),
      matChrome
    );
    waitPushBar.position.set(1.14, 1.12, 0.055);
    waitingDoorPivot.add(waitPushBar);

    waitingRoomGroup.add(waitingDoorPivot);

    // Waiting Room Enclosure Walls (x: -5.40 .. +1.25, z: -4.80 .. -8.80)
    const waitingEastWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 4.2, 4.15)),
      matWall
    );
    waitingEastWall.position.set(1.25, 2.1, -6.82);
    waitingRoomGroup.add(waitingEastWall);

    const waitingNorthWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(6.8, 4.2, 0.18)),
      matWall
    );
    waitingNorthWall.position.set(-2.08, 2.1, -8.8);
    waitingRoomGroup.add(waitingNorthWall);

    // Warm Inviting Waiting Lounge Wood Slats + TV Display

    [-4.2, -4.04, -3.88, -0.3, -0.14, 0.02].forEach((sx) => {
      const wSlat = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.05, 2.6, 0.04)),
        matWarmWood
      );
      wSlat.position.set(sx, 2.15, -8.68);
      waitingRoomGroup.add(wSlat);
    });

    const waitTvFrame = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.85, 1.05, 0.07)),
      matDarkPad
    );
    waitTvFrame.position.set(-2.12, 2.42, -8.67);
    waitingRoomGroup.add(waitTvFrame);

    const waitTvFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.74, 0.96)),
      track(
        new THREE.MeshStandardMaterial({
          map: waitingTvTex,
          emissiveMap: waitingTvTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.82,
        })
      )
    );
    waitTvFace.position.set(-2.12, 2.42, -8.63);
    waitingRoomGroup.add(waitTvFace);

    // Cushioned Hospital Waiting Bench Row (facing South toward Door so players see seated patients clearly)
    const waitBenchBase = new THREE.Mesh(
      track(createRoundedSlabGeo(3.88, 0.06, 0.5, 0.03, 0.008)),
      matChrome
    );
    waitBenchBase.position.set(-2.1, 0.36, -7.25);
    waitingRoomGroup.add(waitBenchBase);

    [-3.75, -2.1, -0.45].forEach((lx) => {
      const leg = new THREE.Mesh(
        track(createRoundedBoxGeo(0.08, 0.36, 0.44, 0.02, 0.008)),
        matTrim
      );
      leg.position.set(lx, 0.18, -7.25);
      waitingRoomGroup.add(leg);
    });

    const matBenchCushion = track(
      new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        roughness: 0.52,
        metalness: 0.06,
      })
    );
    [-3.35, -2.1, -0.85].forEach((sx) => {
      const seat = new THREE.Mesh(
        track(createRoundedSlabGeo(0.76, 0.1, 0.54, 0.07, 0.018)),
        matBenchCushion
      );
      seat.position.set(sx, 0.43, -7.22);
      waitingRoomGroup.add(seat);

      const back = new THREE.Mesh(
        track(createRoundedBoxGeo(0.76, 0.54, 0.1, 0.07, 0.018)),
        matBenchCushion
      );
      back.position.set(sx, 0.72, -7.45);
      waitingRoomGroup.add(back);
    });

    // Sculpted Reception Check-In Desk on Left Side of Waiting Room
    const receptionBody = new THREE.Mesh(
      track(createRoundedSlabGeo(0.7, 1.02, 1.98, 0.09, 0.012)),
      matClinicalWhite
    );
    receptionBody.position.set(-4.65, 0.51, -6.95);
    waitingRoomGroup.add(receptionBody);

    const receptionTop = new THREE.Mesh(
      track(createRoundedSlabGeo(0.78, 0.055, 2.08, 0.1, 0.014)),
      matWarmWood
    );
    receptionTop.position.set(-4.65, 1.04, -6.95);
    waitingRoomGroup.add(receptionTop);

    // Reception Check-In Kiosk Screen + Colorful Organizer & Brochures
    const recMonStand = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.028, 0.036, 0.26, 12)),
      matChrome
    );
    recMonStand.position.set(-4.62, 1.18, -6.52);
    waitingRoomGroup.add(recMonStand);
    const recMonitor = new THREE.Mesh(
      track(createRoundedBoxGeo(0.042, 0.34, 0.52, 0.02, 0.008)),
      matDarkPad
    );
    recMonitor.position.set(-4.6, 1.38, -6.52);
    waitingRoomGroup.add(recMonitor);
    const recScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.46, 0.29)),
      track(
        new THREE.MeshStandardMaterial({
          map: pcSecondaryTex,
          emissiveMap: pcSecondaryTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.72,
        })
      )
    );
    recScreen.rotation.y = Math.PI / 2;
    recScreen.position.set(-4.576, 1.38, -6.52);
    waitingRoomGroup.add(recScreen);
    const recPenCup = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.042, 0.036, 0.11, 14)),
      matVibrantAmber
    );
    recPenCup.position.set(-4.55, 1.12, -7.2);
    waitingRoomGroup.add(recPenCup);

    // Chilled Water Dispenser Cooler with Sculpted Lathe 5-Gallon Jug (x = -4.78, z = -5.42)
    const coolerGroup = new THREE.Group();
    coolerGroup.position.set(-4.78, 0, -5.42);
    const coolerBody = new THREE.Mesh(
      track(createRoundedSlabGeo(0.38, 0.96, 0.38, 0.06, 0.012)),
      matClinicalWhite
    );
    coolerBody.position.y = 0.48;
    coolerGroup.add(coolerBody);
    const coolerTray = new THREE.Mesh(
      track(createRoundedSlabGeo(0.28, 0.05, 0.13, 0.02, 0.006)),
      matDarkPad
    );
    coolerTray.position.set(0.14, 0.68, 0);
    coolerGroup.add(coolerTray);
    const coolerJug = new THREE.Mesh(
      track(createWaterJugGeo()),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.72,
          roughness: 0.14,
        })
      )
    );
    coolerJug.position.y = 0.95;
    coolerGroup.add(coolerJug);
    waitingRoomGroup.add(coolerGroup);

    // Sculpted Accent Cushions on Waiting Bench + Side Magazine Table
    [-3.35, -0.85].forEach((px, idx) => {
      const cushion = new THREE.Mesh(
        track(createRoundedBoxGeo(0.29, 0.25, 0.11, 0.055, 0.02)),
        idx === 0 ? matVibrantAmber : matVibrantBlue
      );
      cushion.position.set(px, 0.6, -7.33);
      cushion.rotation.z = idx === 0 ? 0.12 : -0.12;
      waitingRoomGroup.add(cushion);
    });
    const waitTable = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.27, 0.21, 0.46, 20)),
      matWarmWood
    );
    waitTable.position.set(0.55, 0.23, -7.15);
    waitingRoomGroup.add(waitTable);
    const magBlue = new THREE.Mesh(
      track(createRoundedSlabGeo(0.2, 0.024, 0.26, 0.012, 0.004)),
      matVibrantBlue
    );
    magBlue.position.set(0.52, 0.475, -7.14);
    magBlue.rotation.y = 0.24;
    waitingRoomGroup.add(magBlue);
    const magCoral = new THREE.Mesh(
      track(createRoundedSlabGeo(0.18, 0.02, 0.24, 0.012, 0.004)),
      matVibrantCoral
    );
    magCoral.position.set(0.57, 0.498, -7.17);
    magCoral.rotation.y = -0.35;
    waitingRoomGroup.add(magCoral);

    // Waiting Room Botanical Plant
    const waitPlant = buildBotanicalPlanter(
      track,
      matClinicalWhite,
      matWarmWood,
      matBaseboard,
      matFoliage,
      sharedPotGeo,
      sharedLeafGeo,
      1.05
    );
    waitPlant.position.set(0.62, 0, -7.95);
    waitingRoomGroup.add(waitPlant);

    scene.add(waitingRoomGroup);

    // Lead-Lined Partition Wall + Observation Window + Swinging Lead Door (Expanded Booth x: -5.40 .. -0.52)
    const boothGroup = new THREE.Group();

    const boothBase = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.84, 0.96, 0.14)),
      matWallLower
    );
    boothBase.position.set(-3.44, 0.48, 2.05);
    boothGroup.add(boothBase);

    const boothBaseboard = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.86, 0.12, 0.17)),
      matBaseboard
    );
    boothBaseboard.position.set(-3.44, 0.06, 2.05);
    boothGroup.add(boothBaseboard);

    const boothSill = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.84, 0.06, 0.2)),
      matChrome
    );
    boothSill.position.set(-3.44, 0.96, 2.05);
    boothGroup.add(boothSill);

    const boothGlass = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.56, 1.28, 0.04)),
      matLeadGlass
    );
    boothGlass.position.set(-3.44, 1.58, 2.05);
    boothGroup.add(boothGlass);

    // Brushed Dark-Titanium Window Mullions
    [-5.22, -3.44, -1.64].forEach((mx) => {
      const mullion = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.06, 1.32, 0.12)),
        matTrim
      );
      mullion.position.set(mx, 1.6, 2.05);
      boothGroup.add(mullion);
    });

    const boothHeader = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.84, 0.14, 0.18)),
      matTrim
    );
    boothHeader.position.set(-3.44, 2.28, 2.05);
    boothGroup.add(boothHeader);

    const boothUpperWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.86, 1.88, 0.16)),
      matWall
    );
    boothUpperWall.position.set(-3.44, 3.28, 2.05);
    boothGroup.add(boothUpperWall);

    // Illuminated Suite Header Sign above Lead-Glass Window
    const suiteSignFrame = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.3, 0.44, 0.04)),
      matTrim
    );
    suiteSignFrame.position.set(-3.44, 2.62, 1.96);
    boothGroup.add(suiteSignFrame);

    const suiteSignFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(2.2, 0.38)),
      track(
        new THREE.MeshStandardMaterial({
          map: suiteHeaderTex,
          emissiveMap: suiteHeaderTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.72,
        })
      )
    );
    suiteSignFace.rotation.y = Math.PI;
    suiteSignFace.position.set(-3.44, 2.62, 1.935);
    boothGroup.add(suiteSignFace);

    // Door Frame & Overhead Warning Beacon (door opening at x: -1.48 to -0.58, z = 2.05)
    const doorLintel = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.15, 2.08, 0.18)),
      matWallLower
    );
    doorLintel.position.set(-1.02, 3.18, 2.05);
    boothGroup.add(doorLintel);

    // Radiation Hazard Plaque Beside Lead Door
    const radHazardSign = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.32, 0.32)),
      track(
        new THREE.MeshStandardMaterial({
          map: radiationSignTex,
          roughness: 0.4,
        })
      )
    );
    radHazardSign.rotation.y = Math.PI;
    radHazardSign.position.set(-1.72, 1.56, 1.96);
    boothGroup.add(radHazardSign);

    const beaconMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.065, 0.08, 0.12, 16)),
      matWarningBeacon
    );
    beaconMesh.position.set(-1.02, 2.38, 2.16);
    boothGroup.add(beaconMesh);

    // Swinging Lead Door Pivot at hinge (-1.48, 0, 2.05)
    const leadDoorPivot = new THREE.Group();
    leadDoorPivot.position.set(-1.48, 0, 2.05);

    const doorSlab = new THREE.Mesh(
      track(createRoundedBoxGeo(0.88, 2.14, 0.08, 0.02, 0.008)),
      matTrim
    );
    doorSlab.position.set(0.44, 1.07, 0);
    doorSlab.castShadow = true;
    doorSlab.layers.enable(1);
    doorSlab.userData.action = {type: 'DOOR'} satisfies SceneTargetAction;
    doorSlab.userData.label = 'انقر لفتح/إغلاق الباب الرصاصي';
    leadDoorPivot.add(doorSlab);
    interactiveMeshes.push(doorSlab);

    const doorKickPlate = new THREE.Mesh(
      track(createRoundedBoxGeo(0.82, 0.24, 0.088, 0.012, 0.005)),
      matChrome
    );
    doorKickPlate.position.set(0.44, 0.13, 0);
    leadDoorPivot.add(doorKickPlate);

    const doorSign = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.44, 0.22)),
      track(new THREE.MeshBasicMaterial({map: doorSignTex}))
    );
    doorSign.position.set(0.44, 1.56, 0.045);
    leadDoorPivot.add(doorSign);

    const doorSignBack = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.44, 0.22)),
      track(new THREE.MeshBasicMaterial({map: doorSignTex}))
    );
    doorSignBack.rotation.y = Math.PI;
    doorSignBack.position.set(0.44, 1.56, -0.045);
    leadDoorPivot.add(doorSignBack);

    const doorHandle = buildDoorLeverHandle(track, matChrome);
    doorHandle.position.set(0.76, 1.02, 0);
    leadDoorPivot.add(doorHandle);

    boothGroup.add(leadDoorPivot);

    // Expanded Control Booth Architecture (x: -7.20 .. -0.52, z: 2.05 .. 7.70)
    const boothNorthExtWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.96, 4.2, 0.18)),
      matWall
    );
    boothNorthExtWall.position.set(-6.3, 2.1, 2.05);
    boothGroup.add(boothNorthExtWall);

    const boothNorthExtWainscot = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.88, 1.05, 0.05)),
      matWallLower
    );
    boothNorthExtWainscot.position.set(-6.26, 0.525, 2.15);
    boothGroup.add(boothNorthExtWainscot);

    const boothNorthExtDado = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.88, 0.055, 0.06)),
      matChrome
    );
    boothNorthExtDado.position.set(-6.26, 1.07, 2.15);
    boothGroup.add(boothNorthExtDado);

    const boothLeftWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 4.2, 5.82)),
      matWall
    );
    boothLeftWall.position.set(-7.2, 2.1, 4.88);
    boothLeftWall.receiveShadow = true;
    boothGroup.add(boothLeftWall);

    const boothLeftWainscot = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.05, 1.05, 5.64)),
      matWallLower
    );
    boothLeftWainscot.position.set(-7.09, 0.525, 4.88);
    boothGroup.add(boothLeftWainscot);

    const boothLeftDado = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.06, 0.055, 5.64)),
      matChrome
    );
    boothLeftDado.position.set(-7.08, 1.07, 4.88);
    boothGroup.add(boothLeftDado);

    const boothLeftBaseboard = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.07, 0.12, 5.66)),
      matBaseboard
    );
    boothLeftBaseboard.position.set(-7.08, 0.06, 4.88);
    boothGroup.add(boothLeftBaseboard);

    const boothLeftLed = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.04, 0.055, 5.2)),
      matLedStrip
    );
    boothLeftLed.position.set(-7.08, 3.45, 4.88);
    boothGroup.add(boothLeftLed);

    // West Booth Diagnostic Wall Lightbox & Acoustic Wood Slats
    const boothWestLightbox = new THREE.Group();
    boothWestLightbox.position.set(-7.07, 2.02, 4.75);
    boothWestLightbox.rotation.y = Math.PI / 2;
    const bwOuter = new THREE.Mesh(
      track(createRoundedBoxGeo(1.76, 0.98, 0.055, 0.04, 0.01)),
      matTrim
    );
    boothWestLightbox.add(bwOuter);
    const bwScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.62, 0.84)),
      track(
        new THREE.MeshStandardMaterial({
          map: wallChartTex,
          emissiveMap: wallChartTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.48,
          roughness: 0.32,
        })
      )
    );
    bwScreen.position.z = 0.032;
    boothWestLightbox.add(bwScreen);
    boothGroup.add(boothWestLightbox);

    [3.15, 3.31, 3.47, 6.05, 6.21, 6.37].forEach((sz) => {
      const bSlat = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.04, 2.55, 0.05)),
        matWarmWood
      );
      bSlat.position.set(-7.09, 2.35, sz);
      boothGroup.add(bSlat);
    });

    // Continuous East Booth Divider Wall separating Control Room from CT Suite (x = -0.52, z: 2.05 .. 7.75)
    const boothSideWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.16, 4.2, 5.7)),
      matWallLower
    );
    boothSideWall.position.set(-0.52, 2.1, 4.9);
    boothGroup.add(boothSideWall);

    const boothSideUpper = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.04, 3.1, 5.58)),
      matWall
    );
    boothSideUpper.position.set(-0.61, 2.65, 4.9);
    boothGroup.add(boothSideUpper);

    const boothSideDado = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.05, 0.055, 5.58)),
      matChrome
    );
    boothSideDado.position.set(-0.61, 1.07, 4.9);
    boothGroup.add(boothSideDado);

    // Expanded Rear Wall aligned flush at z = 7.70 (x: -7.29 .. -0.45)
    const boothBackWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(6.84, 4.2, 0.18)),
      matWall
    );
    boothBackWall.position.set(-3.87, 2.1, 7.7);
    boothBackWall.receiveShadow = true;
    boothGroup.add(boothBackWall);

    const boothBackWainscot = new THREE.Mesh(
      track(new THREE.BoxGeometry(6.66, 1.05, 0.05)),
      matWallLower
    );
    boothBackWainscot.position.set(-3.87, 0.525, 7.59);
    boothGroup.add(boothBackWainscot);

    const boothBackDado = new THREE.Mesh(
      track(new THREE.BoxGeometry(6.66, 0.055, 0.06)),
      matChrome
    );
    boothBackDado.position.set(-3.87, 1.07, 7.58);
    boothGroup.add(boothBackDado);

    const boothBackBaseboard = new THREE.Mesh(
      track(new THREE.BoxGeometry(6.68, 0.12, 0.07)),
      matBaseboard
    );
    boothBackBaseboard.position.set(-3.87, 0.06, 7.58);
    boothGroup.add(boothBackBaseboard);

    const boothBackLed = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.9, 0.055, 0.04)),
      matLedStrip
    );
    boothBackLed.position.set(-3.87, 3.45, 7.58);
    boothGroup.add(boothBackLed);

    [-5.1, -4.94, -4.78, -1.35, -1.19, -1.03].forEach((sx) => {
      const rSlat = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.05, 2.55, 0.04)),
        matWarmWood
      );
      rSlat.position.set(sx, 2.36, 7.59);
      boothGroup.add(rSlat);
    });

    scene.add(boothGroup);

    // =========================================================================
    // 2B. MONUMENTAL DIAGNOSTIC SUITES: GIANT CT & MRI ROOMS + PANORAMIC GLASS
    // =========================================================================
    const diagnosticSuitesGroup = new THREE.Group();

    const buildFullPillar = (xCenter: number, width: number) => {
      const wallSeg = new THREE.Mesh(
        track(new THREE.BoxGeometry(width, 4.2, 0.16)),
        matWall
      );
      wallSeg.position.set(xCenter, 2.1, 2.05);
      wallSeg.receiveShadow = true;
      diagnosticSuitesGroup.add(wallSeg);

      const lowerSeg = new THREE.Mesh(
        track(new THREE.BoxGeometry(width + 0.01, 1.05, 0.18)),
        matWallLower
      );
      lowerSeg.position.set(xCenter, 0.525, 2.05);
      diagnosticSuitesGroup.add(lowerSeg);
    };

    const buildPanoramicWindow = (
      xStart: number,
      xEnd: number,
      accentHex: number
    ) => {
      const w = xEnd - xStart;
      const cx = (xStart + xEnd) / 2;

      const kneeWall = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.02, 0.68, 0.17)),
        matWallLower
      );
      kneeWall.position.set(cx, 0.34, 2.05);
      diagnosticSuitesGroup.add(kneeWall);

      const sillRail = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.02, 0.06, 0.22)),
        matChrome
      );
      sillRail.position.set(cx, 0.7, 2.05);
      diagnosticSuitesGroup.add(sillRail);

      const glassPane = new THREE.Mesh(
        track(new THREE.BoxGeometry(w, 2.08, 0.035)),
        matSuiteWindowGlass
      );
      glassPane.position.set(cx, 1.76, 2.05);
      diagnosticSuitesGroup.add(glassPane);

      const topFrameRail = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.02, 0.08, 0.22)),
        matChrome
      );
      topFrameRail.position.set(cx, 2.82, 2.05);
      diagnosticSuitesGroup.add(topFrameRail);

      const upperHeaderWall = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.02, 1.38, 0.16)),
        matWall
      );
      upperHeaderWall.position.set(cx, 3.51, 2.05);
      diagnosticSuitesGroup.add(upperHeaderWall);

      const glowStripMat = track(
        new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 0.95,
          roughness: 0.2,
        })
      );
      const topAccentBar = new THREE.Mesh(
        track(new THREE.BoxGeometry(w - 0.06, 0.045, 0.05)),
        glowStripMat
      );
      topAccentBar.position.set(cx, 2.79, 1.94);
      diagnosticSuitesGroup.add(topAccentBar);

      const botAccentBar = new THREE.Mesh(
        track(new THREE.BoxGeometry(w - 0.06, 0.038, 0.05)),
        glowStripMat
      );
      botAccentBar.position.set(cx, 0.72, 1.94);
      diagnosticSuitesGroup.add(botAccentBar);
    };

    // Structural Pillars & Giant Panoramic Windows along z = 2.05 (x = -0.52 .. 7.40)
    buildFullPillar(-0.36, 0.32); // West CT pier (-0.52 .. -0.20)
    buildFullPillar(1.09, 0.18); // CT door/window mullion (1.00 .. 1.18)
    buildPanoramicWindow(1.18, 3.32, 0x38bdf8); // Giant CT Window (2.14m wide x 2.08m tall)
    buildFullPillar(3.44, 0.24); // Suite dividing pier (3.32 .. 3.56)
    buildFullPillar(4.85, 0.18); // MRI door/window mullion (4.76 .. 4.94)
    buildPanoramicWindow(4.94, 7.22, 0x10b981); // Giant MRI Window (2.28m wide x 2.08m tall)
    buildFullPillar(7.31, 0.18); // East MRI pier (7.22 .. 7.40)

    // Monumental 4.2m High & 5.65m Deep Enclosure Walls for CT & MRI Suites
    const suitesRearWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(8.1, 4.2, 0.18)),
      matWall
    );
    suitesRearWall.position.set(3.44, 2.1, 7.7);
    diagnosticSuitesGroup.add(suitesRearWall);

    const ctBackGlow = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.4, 0.07, 0.04)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 1.1,
        })
      )
    );
    ctBackGlow.position.set(1.48, 3.45, 7.58);
    diagnosticSuitesGroup.add(ctBackGlow);

    const mriBackGlow = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.4, 0.07, 0.04)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 1.1,
        })
      )
    );
    mriBackGlow.position.set(5.42, 3.45, 7.58);
    diagnosticSuitesGroup.add(mriBackGlow);

    const suitesDividerWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.2, 4.2, 5.75)),
      matWallLower
    );
    suitesDividerWall.position.set(3.44, 2.1, 4.9);
    diagnosticSuitesGroup.add(suitesDividerWall);

    const mriRightWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 4.2, 5.75)),
      matWall
    );
    mriRightWall.position.set(7.4, 2.1, 4.9);
    diagnosticSuitesGroup.add(mriRightWall);

    // Helper to build a grand tall/wide Clinical Suite Door (1.20m wide x 2.45m tall) + huge sign
    const buildSuiteDoor = (opts: {
      hingeX: number;
      centerX: number;
      signCenterX: number;
      actionType: 'CT_DOOR' | 'MRI_DOOR';
      headerTex: THREE.CanvasTexture;
      lockedTex: THREE.CanvasTexture;
      unlockedTex: THREE.CanvasTexture;
      accentColor: number;
    }) => {
      const lintel = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.24, 1.75, 0.17)),
        matWall
      );
      lintel.position.set(opts.centerX, 3.325, 2.05);
      diagnosticSuitesGroup.add(lintel);

      // Giant Overhead Suite Header Sign spanning across Door + Panoramic Window
      const headerBacking = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.55, 0.48, 0.045)),
        matChrome
      );
      headerBacking.position.set(opts.signCenterX, 3.24, 1.93);
      diagnosticSuitesGroup.add(headerBacking);

      const headerFace = new THREE.Mesh(
        track(new THREE.PlaneGeometry(2.46, 0.42)),
        track(
          new THREE.MeshStandardMaterial({
            map: opts.headerTex,
            emissiveMap: opts.headerTex,
            emissive: new THREE.Color(0xffffff),
            emissiveIntensity: 0.85,
          })
        )
      );
      headerFace.rotation.y = Math.PI;
      headerFace.position.set(opts.signCenterX, 3.24, 1.902);
      diagnosticSuitesGroup.add(headerFace);

      const ledMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xef4444,
          emissiveIntensity: 0.95,
          roughness: 0.25,
        })
      );
      const statusLed = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.92, 0.06, 0.06)),
        ledMat
      );
      statusLed.position.set(opts.centerX, 2.52, 1.94);
      diagnosticSuitesGroup.add(statusLed);

      const doorPivot = new THREE.Group();
      doorPivot.position.set(opts.hingeX, 0, 2.05);

      const slab = new THREE.Mesh(
        track(createRoundedBoxGeo(1.18, 2.45, 0.085, 0.024, 0.008)),
        matClinicalWhite
      );
      slab.position.set(0.59, 1.225, 0);
      slab.castShadow = true;
      slab.layers.enable(1);
      slab.userData.action = {type: opts.actionType} satisfies SceneTargetAction;
      doorPivot.add(slab);
      interactiveMeshes.push(slab);

      const windowPane = new THREE.Mesh(
        track(createRoundedBoxGeo(0.32, 0.92, 0.096, 0.04, 0.005)),
        matSuiteWindowGlass
      );
      windowPane.position.set(0.88, 1.62, 0);
      doorPivot.add(windowPane);

      const handle = buildDoorLeverHandle(track, matChrome);
      handle.position.set(1.02, 1.08, 0);
      doorPivot.add(handle);

      const stripe = new THREE.Mesh(
        track(createRoundedBoxGeo(0.075, 2.3, 0.092, 0.02, 0.005)),
        track(
          new THREE.MeshStandardMaterial({
            color: opts.accentColor,
            emissive: opts.accentColor,
            emissiveIntensity: 0.42,
            roughness: 0.35,
          })
        )
      );
      stripe.position.set(0.11, 1.225, 0);
      doorPivot.add(stripe);

      const lockedBadge = new THREE.Mesh(
        track(new THREE.PlaneGeometry(0.76, 0.36)),
        track(
          new THREE.MeshStandardMaterial({
            map: opts.lockedTex,
            emissiveMap: opts.lockedTex,
            emissive: new THREE.Color(0xffffff),
            emissiveIntensity: 0.52,
          })
        )
      );
      lockedBadge.rotation.y = Math.PI;
      lockedBadge.position.set(0.46, 1.72, -0.046);
      doorPivot.add(lockedBadge);

      const unlockedBadge = new THREE.Mesh(
        track(new THREE.PlaneGeometry(0.76, 0.36)),
        track(
          new THREE.MeshStandardMaterial({
            map: opts.unlockedTex,
            emissiveMap: opts.unlockedTex,
            emissive: new THREE.Color(0xffffff),
            emissiveIntensity: 0.52,
          })
        )
      );
      unlockedBadge.rotation.y = Math.PI;
      unlockedBadge.position.set(0.46, 1.72, -0.046);
      unlockedBadge.visible = false;
      doorPivot.add(unlockedBadge);

      diagnosticSuitesGroup.add(doorPivot);
      return {doorPivot, slab, ledMat, lockedBadge, unlockedBadge};
    };

    const ctDoorRig = buildSuiteDoor({
      hingeX: -0.2,
      centerX: 0.4,
      signCenterX: 1.52,
      actionType: 'CT_DOOR',
      headerTex: ctHeaderTex,
      lockedTex: ctLockedBadgeTex,
      unlockedTex: ctUnlockedBadgeTex,
      accentColor: 0x0ea5e9,
    });

    const mriDoorRig = buildSuiteDoor({
      hingeX: 3.56,
      centerX: 4.16,
      signCenterX: 5.38,
      actionType: 'MRI_DOOR',
      headerTex: mriHeaderTex,
      lockedTex: mriLockedBadgeTex,
      unlockedTex: mriUnlockedBadgeTex,
      accentColor: 0x10b981,
    });

    // Monumental CT Suite Interior & Colossal 64-Slice CT Scanner (x ~ 1.48, z ~ 5.25)
    const ctSuiteModel = new THREE.Group();
    ctSuiteModel.position.set(1.48, 0, 5.25);

    const ctGantryBase = new THREE.Mesh(
      track(createRoundedSlabGeo(2.62, 0.28, 1.1, 0.14, 0.02)),
      matTrim
    );
    ctGantryBase.position.set(0, 0.14, 0.42);
    ctSuiteModel.add(ctGantryBase);

    // Colossal Sculpted Gantry Housing Shell + Wide Contoured Bore
    const ctGantryShoulder = new THREE.Mesh(
      track(createRoundedBoxGeo(2.65, 2.42, 0.76, 0.42, 0.045, 8)),
      matClinicalWhite
    );
    ctGantryShoulder.position.set(0, 1.48, 0.46);
    ctSuiteModel.add(ctGantryShoulder);

    const ctGantryBody = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.92, 0.42, 16, 32)),
      matClinicalWhite
    );
    ctGantryBody.position.set(0, 1.5, 0.28);
    ctSuiteModel.add(ctGantryBody);

    const ctMetallicRim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.76, 0.045, 12, 32)),
      matChrome
    );
    ctMetallicRim.position.set(0, 1.5, 0.01);
    ctSuiteModel.add(ctMetallicRim);

    // Bilateral Gantry Control Keypads
    [-0.96, 0.96].forEach((gx) => {
      const keypad = new THREE.Mesh(
        track(createRoundedBoxGeo(0.18, 0.34, 0.055, 0.03, 0.008)),
        matDarkPad
      );
      keypad.position.set(gx, 1.48, 0.06);
      ctSuiteModel.add(keypad);
    });

    const ctBoreInner = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.56, 0.56, 0.92, 24, 1, true)),
      matDarkPad
    );
    ctBoreInner.rotation.x = Math.PI / 2;
    ctBoreInner.position.set(0, 1.5, 0.4);
    ctSuiteModel.add(ctBoreInner);

    const ctBoreGlow = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.64, 0.045, 12, 28)),
      matLedStrip
    );
    ctBoreGlow.position.set(0, 1.5, 0.02);
    ctSuiteModel.add(ctBoreGlow);

    const ctBedPedestal = new THREE.Mesh(
      track(createRoundedSlabGeo(0.7, 0.84, 1.18, 0.14, 0.02)),
      matClinicalWhite
    );
    ctBedPedestal.position.set(0, 0.42, -1.05);
    ctSuiteModel.add(ctBedPedestal);

    const ctCouch = new THREE.Mesh(
      track(createRoundedSlabGeo(0.8, 0.11, 2.78, 0.16, 0.018)),
      matDarkPad
    );
    ctCouch.position.set(0, 0.9, -0.75);
    ctSuiteModel.add(ctCouch);

    const ctCouchTrim = new THREE.Mesh(
      track(createRoundedSlabGeo(0.86, 0.048, 2.74, 0.18, 0.01)),
      matChrome
    );
    ctCouchTrim.position.set(0, 0.84, -0.75);
    ctSuiteModel.add(ctCouchTrim);

    // CT Cobalt/Cyan Gantry Accent Stripe + Dual-Syringe Contrast Power Injector Stand
    const ctAccentArc = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.95, 0.036, 10, 28, Math.PI * 1.1)),
      matVibrantBlue
    );
    ctAccentArc.position.set(0, 1.52, -0.14);
    ctAccentArc.rotation.z = -0.16;
    ctSuiteModel.add(ctAccentArc);
    const injectorStand = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.024, 0.03, 1.28, 10)),
      matChrome
    );
    injectorStand.position.set(-1.02, 0.64, -0.68);
    ctSuiteModel.add(injectorStand);
    const injectorHead = new THREE.Mesh(
      track(createRoundedBoxGeo(0.28, 0.14, 0.22, 0.024, 0.007)),
      matClinicalWhite
    );
    injectorHead.position.set(-0.96, 1.28, -0.68);
    ctSuiteModel.add(injectorHead);
    const injectorSyringeA = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.028, 0.028, 0.22, 10)),
      matVibrantBlue
    );
    injectorSyringeA.rotation.x = Math.PI / 2;
    injectorSyringeA.position.set(-0.91, 1.28, -0.86);
    ctSuiteModel.add(injectorSyringeA);
    const injectorSyringeB = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.028, 0.028, 0.22, 10)),
      matVibrantAmber
    );
    injectorSyringeB.rotation.x = Math.PI / 2;
    injectorSyringeB.position.set(-1.01, 1.28, -0.86);
    ctSuiteModel.add(injectorSyringeB);
    diagnosticSuitesGroup.add(ctSuiteModel);

    // Monumental MRI Suite Interior & Colossal 1.5T Cryogenic MRI (x ~ 5.42, z ~ 5.35)
    const mriSuiteModel = new THREE.Group();
    mriSuiteModel.position.set(5.42, 0, 5.35);

    const mriBase = new THREE.Mesh(
      track(createRoundedSlabGeo(2.58, 0.28, 2.15, 0.14, 0.015)),
      matTrim
    );
    mriBase.position.set(0, 0.14, 0.32);
    mriSuiteModel.add(mriBase);

    const mriTunnel = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.28, 1.28, 2.05, 22, 1, true)),
      matClinicalWhite
    );
    mriTunnel.rotation.x = Math.PI / 2;
    mriTunnel.position.set(0, 1.54, 0.32);
    mriSuiteModel.add(mriTunnel);

    const mriFrontCollar = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.92, 0.38, 14, 28)),
      matClinicalWhite
    );
    mriFrontCollar.position.set(0, 1.54, -0.68);
    mriSuiteModel.add(mriFrontCollar);

    const mriMetallicTrim = new THREE.Mesh(
      track(new THREE.TorusGeometry(1.12, 0.04, 10, 28)),
      matChrome
    );
    mriMetallicTrim.position.set(0, 1.54, -0.68);
    mriSuiteModel.add(mriMetallicTrim);

    const mriBackCollar = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.92, 0.38, 14, 28)),
      matClinicalWhite
    );
    mriBackCollar.position.set(0, 1.54, 1.32);
    mriSuiteModel.add(mriBackCollar);

    const mriBoreLiner = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.58, 0.58, 2.08, 20, 1, true)),
      matDarkPad
    );
    mriBoreLiner.rotation.x = Math.PI / 2;
    mriBoreLiner.position.set(0, 1.54, 0.32);
    mriSuiteModel.add(mriBoreLiner);

    const mriVentStack = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.24, 0.28, 1.65, 18)),
      matChrome
    );
    mriVentStack.position.set(0, 3.38, 0.65);
    mriSuiteModel.add(mriVentStack);

    const mriTealRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.65, 0.048, 14, 40)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 1.05,
          roughness: 0.2,
        })
      )
    );
    mriTealRing.position.set(0, 1.54, -0.76);
    mriSuiteModel.add(mriTealRing);

    const mriCouchPedestal = new THREE.Mesh(
      track(createRoundedBoxGeo(0.68, 0.84, 1.1, 0.08, 0.014)),
      matClinicalWhite
    );
    mriCouchPedestal.position.set(0, 0.42, -1.35);
    mriSuiteModel.add(mriCouchPedestal);

    const mriCouchTop = new THREE.Mesh(
      track(createRoundedSlabGeo(0.78, 0.11, 2.75, 0.06, 0.014)),
      matDarkPad
    );
    mriCouchTop.position.set(0, 0.9, -0.92);
    mriSuiteModel.add(mriCouchTop);

    const mriCouchTrim = new THREE.Mesh(
      track(createRoundedSlabGeo(0.84, 0.045, 2.72, 0.07, 0.008)),
      matChrome
    );
    mriCouchTrim.position.set(0, 0.84, -0.92);
    mriSuiteModel.add(mriCouchTrim);

    // MRI Cryogenic Emerald/Gold Collar Band + RF Head/Knee Coil Rack
    const mriEmeraldArc = new THREE.Mesh(
      track(new THREE.TorusGeometry(1.24, 0.04, 10, 28, Math.PI * 1.2)),
      matVibrantEmerald
    );
    mriEmeraldArc.position.set(0, 1.54, -0.68);
    mriEmeraldArc.rotation.z = -0.3;
    mriSuiteModel.add(mriEmeraldArc);
    const rfCoilStand = new THREE.Mesh(
      track(createRoundedBoxGeo(0.38, 0.82, 0.36, 0.04, 0.01)),
      matTrim
    );
    rfCoilStand.position.set(1.06, 0.41, -0.92);
    mriSuiteModel.add(rfCoilStand);
    const rfHeadCoil = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.14, 0.14, 0.26, 16, 1, true)),
      matVibrantEmerald
    );
    rfHeadCoil.rotation.x = Math.PI / 2;
    rfHeadCoil.position.set(1.06, 0.95, -0.92);
    mriSuiteModel.add(rfHeadCoil);
    diagnosticSuitesGroup.add(mriSuiteModel);

    scene.add(diagnosticSuitesGroup);

    // =========================================================================
    // 3. PROFESSIONAL CONTROL BOOTH WORKSTATION (EXPANDED L-SHAPED SUITE):
    //    CR LASER DIGITIZER + DUAL-MONITOR PACS PC + HF kVp/mAs CONSOLE + RACKS
    // =========================================================================
    const deskTop = new THREE.Mesh(
      track(createRoundedSlabGeo(3.87, 0.065, 0.8, 0.06, 0.012)),
      matWarmWood
    );
    deskTop.position.set(-3.715, 0.865, 2.68);
    deskTop.castShadow = true;
    scene.add(deskTop);

    const deskTrimEdge = new THREE.Mesh(
      track(createRoundedSlabGeo(3.91, 0.025, 0.83, 0.065, 0.006)),
      matTrim
    );
    deskTrimEdge.position.set(-3.715, 0.835, 2.68);
    scene.add(deskTrimEdge);

    // West L-Wing Return Desk (x: -6.08 .. -5.28, z: 2.44 .. 4.92)
    const deskLWingTop = new THREE.Mesh(
      track(createRoundedSlabGeo(0.8, 0.065, 2.48, 0.06, 0.012)),
      matWarmWood
    );
    deskLWingTop.position.set(-5.68, 0.865, 3.68);
    deskLWingTop.castShadow = true;
    scene.add(deskLWingTop);

    const deskLWingTrim = new THREE.Mesh(
      track(createRoundedSlabGeo(0.83, 0.025, 2.52, 0.065, 0.006)),
      matTrim
    );
    deskLWingTrim.position.set(-5.68, 0.835, 3.68);
    scene.add(deskLWingTrim);

    // Desk Modesty Panel & Rounded Pedestals
    const deskModesty = new THREE.Mesh(
      track(createRoundedBoxGeo(3.48, 0.56, 0.05, 0.02, 0.008)),
      matTrim
    );
    deskModesty.position.set(-3.715, 0.54, 2.31);
    scene.add(deskModesty);

    const lWingModesty = new THREE.Mesh(
      track(createRoundedBoxGeo(0.05, 0.56, 2.02, 0.02, 0.008)),
      matTrim
    );
    lWingModesty.position.set(-6.02, 0.54, 3.74);
    scene.add(lWingModesty);

    [
      {lx: -5.68, lz: 2.68},
      {lx: -1.82, lz: 2.68},
      {lx: -5.68, lz: 4.72},
    ].forEach(({lx, lz}) => {
      const leg = new THREE.Mesh(
        track(createRoundedBoxGeo(0.14, 0.82, 0.64, 0.03, 0.01)),
        matTrim
      );
      leg.position.set(lx, 0.41, lz);
      leg.castShadow = true;
      scene.add(leg);

      const legFoot = new THREE.Mesh(
        track(createRoundedSlabGeo(0.18, 0.04, 0.68, 0.035, 0.006)),
        matChrome
      );
      legFoot.position.set(lx, 0.02, lz);
      scene.add(legFoot);
    });

    // Sculpted Executive Swivel Chair at PACS Workstation (x = -3.32, z = 3.22)
    const stoolGroup = new THREE.Group();
    stoolGroup.position.set(-3.32, 0, 3.22);
    const stoolHub = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.055, 0.065, 0.055, 16)),
      matChrome
    );
    stoolHub.position.y = 0.075;
    stoolGroup.add(stoolHub);
    for (let li = 0; li < 5; li++) {
      const ang = (li / 5) * Math.PI * 2;
      const legArm = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.016, 0.02, 0.27, 10)),
        matChrome
      );
      legArm.rotation.z = Math.PI / 2 - 0.14;
      legArm.rotation.y = ang;
      legArm.position.set(Math.cos(ang) * 0.14, 0.055, -Math.sin(ang) * 0.14);
      stoolGroup.add(legArm);

      const caster = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.024, 0.024, 0.028, 12)),
        matDarkPad
      );
      caster.rotation.x = Math.PI / 2;
      caster.rotation.z = ang;
      caster.position.set(Math.cos(ang) * 0.27, 0.024, -Math.sin(ang) * 0.27);
      stoolGroup.add(caster);
    }
    const stoolPiston = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.028, 0.034, 0.4, 14)),
      matDarkPad
    );
    stoolPiston.position.y = 0.27;
    stoolGroup.add(stoolPiston);
    const stoolSeat = new THREE.Mesh(
      track(createRoundedSlabGeo(0.46, 0.075, 0.44, 0.08, 0.016)),
      matDarkPad
    );
    stoolSeat.position.y = 0.49;
    stoolSeat.castShadow = true;
    stoolGroup.add(stoolSeat);
    const stoolBackPost = new THREE.Mesh(
      track(createRoundedBoxGeo(0.065, 0.36, 0.035, 0.01, 0.005)),
      matChrome
    );
    stoolBackPost.position.set(0, 0.65, 0.21);
    stoolGroup.add(stoolBackPost);
    const stoolBack = new THREE.Mesh(
      track(createRoundedBoxGeo(0.42, 0.44, 0.065, 0.08, 0.016)),
      matTrim
    );
    stoolBack.position.set(0, 0.77, 0.21);
    stoolBack.rotation.x = 0.09;
    stoolBack.castShadow = true;
    stoolGroup.add(stoolBack);
    [-0.25, 0.25].forEach((ax) => {
      const armPost = new THREE.Mesh(
        track(createRoundedBoxGeo(0.032, 0.18, 0.04, 0.01, 0.004)),
        matChrome
      );
      armPost.position.set(ax, 0.57, 0.02);
      stoolGroup.add(armPost);
      const armPad = new THREE.Mesh(
        track(createRoundedSlabGeo(0.055, 0.032, 0.25, 0.02, 0.007)),
        matDarkPad
      );
      armPad.position.set(ax, 0.665, 0.01);
      stoolGroup.add(armPad);
    });
    scene.add(stoolGroup);

    // A) SCULPTED CR CASSETTE READER (solid multi-part curved-front digitizer)
    const crReaderGroup = new THREE.Group();
    crReaderGroup.position.set(-4.72, 0.9, 2.66);
    crReaderGroup.rotation.y = 0.42;

    const crPlinth = new THREE.Mesh(
      track(createRoundedSlabGeo(0.46, 0.026, 0.48, 0.026, 0.005)),
      matDarkPad
    );
    crPlinth.position.y = 0.013;
    crReaderGroup.add(crPlinth);

    const crBody = new THREE.Mesh(
      track(createCrChassisGeo(0.44, 0.56, 0.45)),
      matDeviceHousing
    );
    crBody.position.y = 0.038;
    crBody.castShadow = true;
    crBody.receiveShadow = true;
    crBody.layers.enable(1);
    crBody.userData.action = {type: 'CR_READER'} satisfies SceneTargetAction;
    crReaderGroup.add(crBody);
    interactiveMeshes.push(crBody);

    // Distinct Dark Slate Side Armor Plates (proud by 14mm on each side)
    [-0.222, 0.222].forEach((sx) => {
      const sidePanel = new THREE.Mesh(
        track(createRoundedBoxGeo(0.024, 0.37, 0.28, 0.01, 0.004)),
        matDarkPad
      );
      sidePanel.position.set(sx, 0.245, -0.015);
      crReaderGroup.add(sidePanel);
    });

    // Rear Ventilation Grille & Power Inlet Plate
    const crRearVent = new THREE.Mesh(
      track(createRoundedBoxGeo(0.28, 0.22, 0.018, 0.008, 0.003)),
      matDarkPad
    );
    crRearVent.position.set(0, 0.24, -0.228);
    crReaderGroup.add(crRearVent);

    // Multi-Part Horizontal Cassette Intake Frame + Angled Guide Tray
    const crChuteFrameTop = new THREE.Mesh(
      track(createRoundedBoxGeo(0.38, 0.012, 0.034, 0.004, 0.002)),
      matDarkPad
    );
    crChuteFrameTop.position.set(0, 0.354, 0.236);
    crReaderGroup.add(crChuteFrameTop);

    const crChuteFrameBot = new THREE.Mesh(
      track(createRoundedBoxGeo(0.38, 0.014, 0.038, 0.004, 0.002)),
      matDarkPad
    );
    crChuteFrameBot.position.set(0, 0.32, 0.238);
    crReaderGroup.add(crChuteFrameBot);

    [-0.184, 0.184].forEach((px) => {
      const chuteSide = new THREE.Mesh(
        track(createRoundedBoxGeo(0.016, 0.044, 0.034, 0.004, 0.002)),
        matDarkPad
      );
      chuteSide.position.set(px, 0.337, 0.236);
      crReaderGroup.add(chuteSide);
    });

    const crSlotPocket = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.348, 0.022, 0.014)),
      matBaseboard
    );
    crSlotPocket.position.set(0, 0.337, 0.229);
    crReaderGroup.add(crSlotPocket);

    // Protruding Lower Cassette Feed Guide Tray Shelf
    const crFeedTrayPivot = new THREE.Group();
    crFeedTrayPivot.position.set(0, 0.312, 0.246);
    crFeedTrayPivot.rotation.x = 0.24;
    const crFeedTray = new THREE.Mesh(
      track(createRoundedSlabGeo(0.36, 0.012, 0.09, 0.01, 0.003)),
      matTrim
    );
    crFeedTray.position.set(0, 0, 0.036);
    crFeedTrayPivot.add(crFeedTray);
    [-0.17, 0.17].forEach((gx) => {
      const trayGuide = new THREE.Mesh(
        track(createRoundedBoxGeo(0.016, 0.018, 0.088, 0.004, 0.002)),
        matDarkPad
      );
      trayGuide.position.set(gx, 0.008, 0.036);
      crFeedTrayPivot.add(trayGuide);
    });
    crReaderGroup.add(crFeedTrayPivot);

    // Raised Front Status LCD Housing + Anti-Z-Fight Screen ("DIGITIZING CASSETTE...")
    const crLcdBezel = new THREE.Mesh(
      track(createRoundedBoxGeo(0.18, 0.064, 0.028, 0.008, 0.004)),
      matDarkPad
    );
    crLcdBezel.position.set(-0.082, 0.242, 0.232);
    crReaderGroup.add(crLcdBezel);

    const crFaceScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.158, 0.046)),
      track(
        new THREE.MeshStandardMaterial({
          map: crReaderTex,
          emissiveMap: crReaderTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.9,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
    );
    crFaceScreen.position.set(-0.082, 0.242, 0.252);
    crReaderGroup.add(crFaceScreen);

    // Raised Circular Tactile Buttons w/ Dark Collar Bezels
    [0.075, 0.125].forEach((bx) => {
      const btnCollar = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.018, 0.019, 0.016, 18)),
        matDarkPad
      );
      btnCollar.rotation.x = Math.PI / 2;
      btnCollar.position.set(bx, 0.242, 0.231);
      crReaderGroup.add(btnCollar);
    });

    const crEjectBtn = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.013, 0.013, 0.018, 18)),
      matChrome
    );
    crEjectBtn.rotation.x = Math.PI / 2;
    crEjectBtn.position.set(0.075, 0.242, 0.239);
    crReaderGroup.add(crEjectBtn);

    const crLedMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.95,
        roughness: 0.2,
      })
    );
    const crStatusLed = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.013, 0.013, 0.018, 18)),
      crLedMat
    );
    crStatusLed.rotation.x = Math.PI / 2;
    crStatusLed.position.set(0.125, 0.242, 0.239);
    crReaderGroup.add(crStatusLed);

    // White 35x43cm CR Imaging Plate Cassette seated cleanly on the angled feed slot
    const crInsertedCassette = new THREE.Group();
    const crPlateBody = new THREE.Mesh(
      track(createRoundedSlabGeo(0.32, 0.018, 0.34, 0.014, 0.004)),
      matDeviceHousing
    );
    crInsertedCassette.add(crPlateBody);
    const crPlateLabel = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.27, 0.26)),
      track(
        new THREE.MeshStandardMaterial({
          map: crPlateTex,
          roughness: 0.38,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
    );
    crPlateLabel.rotation.x = -Math.PI / 2;
    crPlateLabel.position.y = 0.013;
    crInsertedCassette.add(crPlateLabel);
    [
      [-0.142, 0.152],
      [0.142, 0.152],
    ].forEach(([cx, cz]) => {
      const bumper = new THREE.Mesh(
        track(createRoundedSlabGeo(0.044, 0.024, 0.044, 0.008, 0.003)),
        matTrim
      );
      bumper.position.set(cx, 0, cz);
      crInsertedCassette.add(bumper);
    });
    const crPlateLatch = new THREE.Mesh(
      track(createRoundedBoxGeo(0.064, 0.024, 0.026, 0.006, 0.003)),
      matLedStrip
    );
    crPlateLatch.position.set(0, 0, 0.168);
    crInsertedCassette.add(crPlateLatch);
    crInsertedCassette.position.set(0, 0.326, 0.295);
    crInsertedCassette.rotation.x = 0.24;
    crInsertedCassette.visible = false;
    crReaderGroup.add(crInsertedCassette);

    const crGlowRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.16, 0.22, 24)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
        })
      )
    );
    crGlowRing.position.set(0, 0.337, 0.258);
    crReaderGroup.add(crGlowRing);
    scene.add(crReaderGroup);

    // B) DUAL-MONITOR MEDICAL PACS WORKSTATION + SOLID WHITE/CHARCOAL TOWER (x = -3.48, z = 2.64)
    const clinicPcGroup = new THREE.Group();
    clinicPcGroup.position.set(-3.48, 0.9, 2.64);
    clinicPcGroup.rotation.y = 0.04;

    const pcStandBase = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.105, 0.122, 0.024, 24)),
      matTrim
    );
    pcStandBase.position.set(0.02, 0.012, -0.06);
    clinicPcGroup.add(pcStandBase);

    const pcStandSpine = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.025, 0.03, 0.4, 16)),
      matChrome
    );
    pcStandSpine.position.set(0.02, 0.21, -0.06);
    clinicPcGroup.add(pcStandSpine);

    // Dual-Monitor Articulated Silver VESA Arms & Hubs
    const pcArmHub = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.034, 0.034, 0.055, 16)),
      matTrim
    );
    pcArmHub.position.set(0.02, 0.375, -0.06);
    clinicPcGroup.add(pcArmHub);

    const pcLeftArm = new THREE.Mesh(
      track(createRoundedBoxGeo(0.32, 0.028, 0.03, 0.008, 0.004)),
      matChrome
    );
    pcLeftArm.position.set(-0.12, 0.375, -0.045);
    pcLeftArm.rotation.y = -0.14;
    clinicPcGroup.add(pcLeftArm);

    const pcRightArm = new THREE.Mesh(
      track(createRoundedBoxGeo(0.34, 0.028, 0.03, 0.008, 0.004)),
      matChrome
    );
    pcRightArm.position.set(0.18, 0.37, -0.025);
    pcRightArm.rotation.y = -0.22;
    clinicPcGroup.add(pcRightArm);

    // Left Primary 5MP Landscape Diagnostic Monitor + Top/Side Glare Visor Hood
    const pcPrimaryPivot = new THREE.Group();
    pcPrimaryPivot.position.set(-0.26, 0.38, 0.01);

    const pcVesaLeft = new THREE.Mesh(
      track(createRoundedBoxGeo(0.095, 0.095, 0.048, 0.01, 0.004)),
      matTrim
    );
    pcVesaLeft.position.set(0, 0, -0.028);
    pcPrimaryPivot.add(pcVesaLeft);

    const pcFrame = new THREE.Mesh(
      track(createRoundedBoxGeo(0.64, 0.42, 0.038, 0.016, 0.005)),
      matDarkPad
    );
    pcFrame.castShadow = true;
    pcFrame.layers.enable(1);
    pcFrame.userData.action = {type: 'PC'} satisfies SceneTargetAction;
    pcPrimaryPivot.add(pcFrame);
    interactiveMeshes.push(pcFrame);

    const pcHood = new THREE.Mesh(
      track(createRoundedBoxGeo(0.648, 0.022, 0.076, 0.008, 0.004)),
      matDarkPad
    );
    pcHood.position.set(0, 0.21, 0.02);
    pcPrimaryPivot.add(pcHood);

    [-0.315, 0.315].forEach((hx) => {
      const hoodWing = new THREE.Mesh(
        track(createRoundedBoxGeo(0.018, 0.14, 0.068, 0.004, 0.002)),
        matDarkPad
      );
      hoodWing.position.set(hx, 0.145, 0.018);
      pcPrimaryPivot.add(hoodWing);
    });

    const pcScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.595, 0.375)),
      track(
        new THREE.MeshStandardMaterial({
          map: pcScreenTex,
          emissiveMap: pcScreenTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.92,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
    );
    pcScreen.position.set(0, 0, 0.027);
    pcPrimaryPivot.add(pcScreen);

    const pcPowerLed = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.016, 0.006, 0.008)),
      matLedStrip
    );
    pcPowerLed.position.set(0.265, -0.197, 0.021);
    pcPrimaryPivot.add(pcPowerLed);
    clinicPcGroup.add(pcPrimaryPivot);

    // Right Secondary Landscape RIS Worklist Monitor (angled inward with VESA plate)
    const secMonitorPivot = new THREE.Group();
    secMonitorPivot.position.set(0.34, 0.37, 0.055);
    secMonitorPivot.rotation.y = -0.22;

    const pcVesaRight = new THREE.Mesh(
      track(createRoundedBoxGeo(0.09, 0.09, 0.048, 0.01, 0.004)),
      matTrim
    );
    pcVesaRight.position.set(0, 0, -0.028);
    secMonitorPivot.add(pcVesaRight);

    const secFrame = new THREE.Mesh(
      track(createRoundedBoxGeo(0.54, 0.36, 0.036, 0.014, 0.005)),
      matDarkPad
    );
    secFrame.castShadow = true;
    secFrame.layers.enable(1);
    secFrame.userData.action = {type: 'PC'} satisfies SceneTargetAction;
    secMonitorPivot.add(secFrame);
    interactiveMeshes.push(secFrame);

    const secScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.495, 0.315)),
      track(
        new THREE.MeshStandardMaterial({
          map: pcSecondaryTex,
          emissiveMap: pcSecondaryTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.86,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
    );
    secScreen.position.set(0, 0, 0.026);
    secMonitorPivot.add(secScreen);
    clinicPcGroup.add(secMonitorPivot);

    // Solid Non-Overlapping White-Fascia & Charcoal Workstation Tower on Right
    const pcTower = new THREE.Mesh(
      track(createRoundedBoxGeo(0.215, 0.4, 0.34, 0.016, 0.006)),
      matDarkPad
    );
    pcTower.position.set(0.76, 0.2, 0.01);
    pcTower.castShadow = true;
    pcTower.layers.enable(1);
    pcTower.userData.action = {type: 'PC'} satisfies SceneTargetAction;
    clinicPcGroup.add(pcTower);
    interactiveMeshes.push(pcTower);

    const pcTowerFront = new THREE.Mesh(
      track(createRoundedBoxGeo(0.215, 0.4, 0.044, 0.014, 0.005)),
      matDeviceHousing
    );
    pcTowerFront.position.set(0.76, 0.2, 0.198);
    pcTowerFront.castShadow = true;
    pcTowerFront.layers.enable(1);
    pcTowerFront.userData.action = {type: 'PC'} satisfies SceneTargetAction;
    clinicPcGroup.add(pcTowerFront);
    interactiveMeshes.push(pcTowerFront);

    const pcTowerOptical = new THREE.Mesh(
      track(createRoundedBoxGeo(0.145, 0.028, 0.018, 0.005, 0.002)),
      matChrome
    );
    pcTowerOptical.position.set(0.76, 0.34, 0.224);
    clinicPcGroup.add(pcTowerOptical);

    const pcTowerGlow = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.015, 0.015, 0.018, 16)),
      matLedStrip
    );
    pcTowerGlow.rotation.x = Math.PI / 2;
    pcTowerGlow.position.set(0.815, 0.275, 0.224);
    clinicPcGroup.add(pcTowerGlow);

    [0.06, 0.095, 0.13, 0.165, 0.2].forEach((vy) => {
      const ventBar = new THREE.Mesh(
        track(createRoundedBoxGeo(0.148, 0.014, 0.014, 0.003, 0.001)),
        matDarkPad
      );
      ventBar.position.set(0.76, vy, 0.223);
      clinicPcGroup.add(ventBar);
    });

    // Slim Ergonomic Keyboard + Raised Keybed + Stylus + Mousepad + White Mouse + Barcode Scanner
    const pcKeyboardPivot = new THREE.Group();
    pcKeyboardPivot.position.set(-0.14, 0.008, 0.22);
    pcKeyboardPivot.rotation.x = 0.05;
    const pcKeyboard = new THREE.Mesh(
      track(createRoundedSlabGeo(0.37, 0.016, 0.13, 0.012, 0.003)),
      matTrim
    );
    pcKeyboardPivot.add(pcKeyboard);
    const pcKeycaps = new THREE.Mesh(
      track(createRoundedSlabGeo(0.34, 0.008, 0.104, 0.006, 0.002)),
      matDarkPad
    );
    pcKeycaps.position.y = 0.01;
    pcKeyboardPivot.add(pcKeycaps);
    clinicPcGroup.add(pcKeyboardPivot);

    const pcStylus = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.007, 0.085, 6, 8)),
      matDeviceHousing
    );
    pcStylus.rotation.z = Math.PI / 2;
    pcStylus.rotation.y = 0.22;
    pcStylus.position.set(0.095, 0.011, 0.245);
    clinicPcGroup.add(pcStylus);

    const pcDeskMat = new THREE.Mesh(
      track(createRoundedSlabGeo(0.24, 0.008, 0.2, 0.018, 0.002)),
      matDarkPad
    );
    pcDeskMat.position.set(0.275, 0.004, 0.23);
    clinicPcGroup.add(pcDeskMat);

    const pcMouseGroup = new THREE.Group();
    pcMouseGroup.position.set(0.275, 0.008, 0.23);

    const pcMouseBase = new THREE.Mesh(
      track(createRoundedSlabGeo(0.056, 0.008, 0.098, 0.022, 0.002)),
      matTrim
    );
    pcMouseBase.position.y = 0.004;
    pcMouseGroup.add(pcMouseBase);

    const pcMouse = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.025, 0.044, 10, 14)),
      matDeviceHousing
    );
    pcMouse.rotation.x = Math.PI / 2 - 0.06;
    pcMouse.scale.set(1.04, 1, 0.62);
    pcMouse.position.set(0, 0.014, 0);
    pcMouseGroup.add(pcMouse);

    const pcMouseSeam = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.0025, 0.004, 0.036)),
      matDarkPad
    );
    pcMouseSeam.position.set(0, 0.028, -0.02);
    pcMouseSeam.rotation.x = -0.14;
    pcMouseGroup.add(pcMouseSeam);

    const pcMouseWheel = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0055, 0.0055, 0.007, 12)),
      matDarkPad
    );
    pcMouseWheel.rotation.z = Math.PI / 2;
    pcMouseWheel.position.set(0, 0.029, -0.022);
    pcMouseGroup.add(pcMouseWheel);
    clinicPcGroup.add(pcMouseGroup);

    // Desktop Barcode / Patient ID Scanner Stand
    const micBase = new THREE.Mesh(
      track(createRoundedSlabGeo(0.098, 0.024, 0.105, 0.014, 0.004)),
      matDarkPad
    );
    micBase.position.set(0.5, 0.012, 0.22);
    clinicPcGroup.add(micBase);
    const micStem = new THREE.Mesh(
      track(createRoundedBoxGeo(0.028, 0.125, 0.026, 0.008, 0.003)),
      matDeviceHousing
    );
    micStem.rotation.x = 0.24;
    micStem.position.set(0.5, 0.078, 0.208);
    clinicPcGroup.add(micStem);
    const micHead = new THREE.Mesh(
      track(createRoundedBoxGeo(0.048, 0.044, 0.078, 0.01, 0.004)),
      matDarkPad
    );
    micHead.rotation.x = 0.36;
    micHead.position.set(0.5, 0.142, 0.226);
    clinicPcGroup.add(micHead);
    const micScanLens = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.032, 0.006, 0.016)),
      matLedStrip
    );
    micScanLens.rotation.x = 0.36;
    micScanLens.position.set(0.5, 0.122, 0.248);
    clinicPcGroup.add(micScanLens);

    scene.add(clinicPcGroup);

    // C) SCULPTED HF X-RAY kVp/mAs GENERATOR CONSOLE (solid non-clipped multi-part assembly)
    const xrayConsoleGroup = new THREE.Group();
    xrayConsoleGroup.position.set(-2.22, 0.9, 2.66);
    xrayConsoleGroup.rotation.y = -0.22;

    // 4 Corner Rubber Feet lifting chassis 12mm cleanly above desk
    [
      [-0.26, -0.14],
      [0.26, -0.14],
      [-0.26, 0.14],
      [0.26, 0.14],
    ].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.015, 0.018, 0.016, 14)),
        matDarkPad
      );
      foot.position.set(fx, 0.008, fz);
      xrayConsoleGroup.add(foot);
    });

    const consoleBox = new THREE.Mesh(
      track(createConsoleChassisGeo(0.62, 0.118, 0.178, 0.38)),
      matDeviceHousing
    );
    consoleBox.position.y = 0.024;
    consoleBox.castShadow = true;
    consoleBox.receiveShadow = true;
    consoleBox.layers.enable(1);
    consoleBox.userData.action = {type: 'CONSOLE'} satisfies SceneTargetAction;
    xrayConsoleGroup.add(consoleBox);
    interactiveMeshes.push(consoleBox);

    // Brushed Silver Side Accent Rails (clearly proud of +/-0.310 walls)
    [-0.316, 0.316].forEach((sx) => {
      const sideBar = new THREE.Mesh(
        track(createRoundedBoxGeo(0.024, 0.068, 0.31, 0.008, 0.003)),
        matChrome
      );
      sideBar.position.set(sx, 0.095, 0.01);
      xrayConsoleGroup.add(sideBar);
    });

    // Subtle Cyan Indicator Stripe on Front Slope
    const consoleAccentLine = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.11, 0.006, 0.012)),
      matLedStrip
    );
    consoleAccentLine.position.set(-0.1, 0.168, 0.142);
    consoleAccentLine.rotation.x = 0.35;
    xrayConsoleGroup.add(consoleAccentLine);

    // Display Support Hinge Plinth + Tilted Upstanding Dual-Card Digital Display
    const consoleDisplayMount = new THREE.Mesh(
      track(createRoundedBoxGeo(0.24, 0.036, 0.052, 0.008, 0.003)),
      matTrim
    );
    consoleDisplayMount.position.set(-0.045, 0.214, -0.028);
    xrayConsoleGroup.add(consoleDisplayMount);

    const consoleDisplayPivot = new THREE.Group();
    consoleDisplayPivot.position.set(-0.045, 0.305, -0.045);
    consoleDisplayPivot.rotation.x = -0.42;

    const consoleBezel = new THREE.Mesh(
      track(createRoundedBoxGeo(0.41, 0.195, 0.028, 0.014, 0.005)),
      matDarkPad
    );
    consoleBezel.castShadow = true;
    consoleDisplayPivot.add(consoleBezel);

    const consoleScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.38, 0.168)),
      track(
        new THREE.MeshStandardMaterial({
          map: consoleTex,
          emissiveMap: consoleTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.9,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
    );
    consoleScreen.position.set(0, 0, 0.022);
    consoleDisplayPivot.add(consoleScreen);
    xrayConsoleGroup.add(consoleDisplayPivot);

    // Silver Rotary Selector Dial seated perpendicular on front slope (100% above deck)
    const knobPivot = new THREE.Group();
    knobPivot.position.set(0.148, 0.181, 0.105);
    knobPivot.rotation.x = 0.35;
    const knobCollar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.024, 0.026, 0.008, 20)),
      matDarkPad
    );
    knobCollar.position.y = 0.002;
    knobPivot.add(knobCollar);
    const knobDial = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.019, 0.021, 0.024, 20)),
      matChrome
    );
    knobDial.position.y = 0.015;
    knobPivot.add(knobDial);
    xrayConsoleGroup.add(knobPivot);

    // Yellow Protective Guard Ring + Red Mushroom Expose Pushbutton (100% above deck)
    const exposeBtnPivot = new THREE.Group();
    exposeBtnPivot.position.set(0.205, 0.202, 0.045);
    exposeBtnPivot.rotation.x = 0.35;

    const exposeGuardRing = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.036, 0.042, 0.024, 24)),
      matVibrantAmber
    );
    exposeGuardRing.position.y = 0.01;
    exposeBtnPivot.add(exposeGuardRing);

    const exposeSwitch = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.025, 0.021, 0.028, 24)),
      matVibrantCoral
    );
    exposeSwitch.position.y = 0.028;
    exposeBtnPivot.add(exposeSwitch);

    const exposeCap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.025, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      matVibrantCoral
    );
    exposeCap.scale.set(1, 0.36, 1);
    exposeCap.position.y = 0.041;
    exposeBtnPivot.add(exposeCap);
    xrayConsoleGroup.add(exposeBtnPivot);

    // Right Strain-Relief Gland + Continuous 6-Turn Helical Cord -> White Handswitch Wand
    const cordGland = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.013, 0.015, 0.024, 14)),
      matDarkPad
    );
    cordGland.rotation.z = Math.PI / 2;
    cordGland.position.set(0.332, 0.095, 0.03);
    xrayConsoleGroup.add(cordGland);

    const helixPts: THREE.Vector3[] = [];
    const helixSteps = 84;
    for (let i = 0; i <= helixSteps; i++) {
      const t = i / helixSteps;
      const env = Math.sin(t * Math.PI);
      const angle = t * Math.PI * 2 * 6;
      const arcX = 0.342 + (0.362 - 0.342) * t + env * 0.06;
      const arcY = 0.095 + (0.024 - 0.095) * t + Math.sin(angle) * 0.02 * env;
      const arcZ = 0.03 + (0.088 - 0.03) * t + Math.cos(angle) * 0.02 * env;
      helixPts.push(new THREE.Vector3(arcX, arcY, arcZ));
    }
    const coiledCordCurve = new THREE.CatmullRomCurve3(helixPts);
    const coiledCord = new THREE.Mesh(
      track(new THREE.TubeGeometry(coiledCordCurve, 72, 0.0068, 8, false)),
      matBellows
    );
    xrayConsoleGroup.add(coiledCord);

    const handTriggerGroup = new THREE.Group();
    handTriggerGroup.position.set(0.362, 0.024, 0.125);
    handTriggerGroup.rotation.y = 0.18;

    const handTrigger = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.022, 0.095, 8, 14)),
      matDeviceHousing
    );
    handTrigger.rotation.x = Math.PI / 2;
    handTrigger.layers.enable(1);
    handTrigger.userData.action = {type: 'CONSOLE'} satisfies SceneTargetAction;
    handTriggerGroup.add(handTrigger);
    interactiveMeshes.push(handTrigger);

    const handTriggerBoot = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.014, 0.018, 0.02, 12)),
      matDarkPad
    );
    handTriggerBoot.rotation.x = Math.PI / 2;
    handTriggerBoot.position.z = -0.056;
    handTriggerGroup.add(handTriggerBoot);

    const handTriggerBtnCollar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.018, 0.02, 0.008, 14)),
      matDarkPad
    );
    handTriggerBtnCollar.position.set(0, 0.02, 0.018);
    handTriggerGroup.add(handTriggerBtnCollar);

    const handTriggerBtn = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.015, 0.016, 0.016, 16)),
      matVibrantAmber
    );
    handTriggerBtn.position.set(0, 0.028, 0.018);
    handTriggerGroup.add(handTriggerBtn);
    xrayConsoleGroup.add(handTriggerGroup);

    scene.add(xrayConsoleGroup);

    // Control Booth Extra Details: Emergency Cutoff Box, Protocol Binders on L-Wing, Mug w/ Handle
    const eStopWallBox = new THREE.Mesh(
      track(createRoundedBoxGeo(0.14, 0.18, 0.07, 0.02, 0.007)),
      matVibrantAmber
    );
    eStopWallBox.position.set(-1.68, 1.38, 2.15);
    scene.add(eStopWallBox);
    const eStopMushroom = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.036, 0.036, 0.045, 16)),
      matVibrantCoral
    );
    eStopMushroom.rotation.x = Math.PI / 2;
    eStopMushroom.position.set(-1.68, 1.38, 2.195);
    scene.add(eStopMushroom);

    const binderConfigs = [
      {z: 4.35, mat: matVibrantBlue},
      {z: 4.43, mat: matVibrantEmerald},
      {z: 4.51, mat: matVibrantAmber},
    ];
    binderConfigs.forEach((b) => {
      const binder = new THREE.Mesh(
        track(createRoundedBoxGeo(0.24, 0.3, 0.052, 0.01, 0.004)),
        b.mat
      );
      binder.position.set(-5.72, 1.05, b.z);
      scene.add(binder);
    });
    const boothMug = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.038, 0.034, 0.09, 16)),
      matVibrantBlue
    );
    boothMug.position.set(-5.52, 0.945, 3.85);
    scene.add(boothMug);
    const boothMugHandle = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.024, 0.006, 8, 14, Math.PI)),
      matVibrantBlue
    );
    boothMugHandle.rotation.z = -Math.PI / 2;
    boothMugHandle.position.set(-5.482, 0.945, 3.85);
    scene.add(boothMugHandle);

    // EXPANDED BOOTH FURNISHINGS:
    // 1) PACS Medical Server & UPS Rack in SW Corner (x = -6.38, z = 7.08)
    const serverRackGroup = new THREE.Group();
    serverRackGroup.position.set(-6.38, 0, 7.08);
    const rackChassis = new THREE.Mesh(
      track(createRoundedBoxGeo(0.76, 1.92, 0.68, 0.04, 0.012)),
      matDarkPad
    );
    rackChassis.position.y = 0.96;
    rackChassis.castShadow = true;
    serverRackGroup.add(rackChassis);
    const rackGlassDoor = new THREE.Mesh(
      track(createRoundedBoxGeo(0.64, 1.56, 0.02, 0.02, 0.004)),
      matLeadGlass
    );
    rackGlassDoor.position.set(0, 1.04, -0.345);
    serverRackGroup.add(rackGlassDoor);
    [0.58, 0.86, 1.14, 1.42].forEach((by, bi) => {
      const blade = new THREE.Mesh(
        track(createRoundedBoxGeo(0.6, 0.14, 0.04, 0.012, 0.004)),
        matTrim
      );
      blade.position.set(0, by, -0.32);
      serverRackGroup.add(blade);
      const bladeLed = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.012, 8, 8)),
        bi % 2 === 0 ? matLedStrip : matVibrantEmerald
      );
      bladeLed.position.set(0.22, by, -0.34);
      serverRackGroup.add(bladeLed);
    });
    const upsBattery = new THREE.Mesh(
      track(createRoundedBoxGeo(0.68, 0.28, 0.62, 0.03, 0.008)),
      matTrim
    );
    upsBattery.position.set(0, 0.18, -0.02);
    serverRackGroup.add(upsBattery);
    scene.add(serverRackGroup);

    // 2) Rear Clinical Storage Credenza + Framed Wall Diagnostic Chart (x = -2.85, z = 7.22)
    const credenzaGroup = new THREE.Group();
    credenzaGroup.position.set(-2.85, 0, 7.22);
    const credenzaBase = new THREE.Mesh(
      track(createRoundedBoxGeo(2.38, 0.82, 0.56, 0.04, 0.012)),
      matClinicalWhite
    );
    credenzaBase.position.y = 0.41;
    credenzaBase.castShadow = true;
    credenzaGroup.add(credenzaBase);
    const credenzaTop = new THREE.Mesh(
      track(createRoundedSlabGeo(2.44, 0.055, 0.62, 0.05, 0.012)),
      matWarmWood
    );
    credenzaTop.position.y = 0.845;
    credenzaTop.castShadow = true;
    credenzaGroup.add(credenzaTop);
    [-0.76, 0, 0.76].forEach((cx) => {
      const doorFront = new THREE.Mesh(
        track(createRoundedBoxGeo(0.7, 0.68, 0.024, 0.018, 0.005)),
        matTrim
      );
      doorFront.position.set(cx, 0.41, -0.285);
      credenzaGroup.add(doorFront);
      const handleBar = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.009, 0.009, 0.16, 10)),
        matChrome
      );
      handleBar.position.set(cx + 0.24, 0.46, -0.305);
      credenzaGroup.add(handleBar);
    });
    const labelPrinter = new THREE.Mesh(
      track(createRoundedBoxGeo(0.36, 0.18, 0.28, 0.024, 0.006)),
      matClinicalWhite
    );
    labelPrinter.position.set(0.65, 0.96, -0.04);
    credenzaGroup.add(labelPrinter);
    const printerTray = new THREE.Mesh(
      track(createRoundedSlabGeo(0.28, 0.022, 0.14, 0.012, 0.004)),
      matDarkPad
    );
    printerTray.position.set(0.65, 0.9, -0.22);
    credenzaGroup.add(printerTray);
    scene.add(credenzaGroup);

    const rearBoothLightbox = new THREE.Group();
    rearBoothLightbox.position.set(-2.85, 2.02, 7.56);
    rearBoothLightbox.rotation.y = Math.PI;
    const rbOuter = new THREE.Mesh(
      track(createRoundedBoxGeo(1.76, 0.98, 0.055, 0.04, 0.01)),
      matTrim
    );
    rearBoothLightbox.add(rbOuter);
    const rbScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.62, 0.84)),
      track(
        new THREE.MeshStandardMaterial({
          map: wallChartTex,
          emissiveMap: wallChartTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.48,
          roughness: 0.32,
        })
      )
    );
    rbScreen.position.z = 0.032;
    rearBoothLightbox.add(rbScreen);
    scene.add(rearBoothLightbox);

    // 3) Wall-Mounted Fire Extinguisher on East Booth Wall (x = -0.68, z = 4.25)
    const extinguisherGroup = new THREE.Group();
    extinguisherGroup.position.set(-0.68, 1.05, 4.25);
    const extCanister = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.068, 0.072, 0.44, 18)),
      matVibrantCoral
    );
    extCanister.castShadow = true;
    extinguisherGroup.add(extCanister);
    const extDome = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.068, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
      matVibrantCoral
    );
    extDome.position.y = 0.22;
    extinguisherGroup.add(extDome);
    const extValve = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.02, 0.025, 0.075, 12)),
      matChrome
    );
    extValve.position.y = 0.305;
    extinguisherGroup.add(extValve);
    const extGauge = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.018, 0.018, 0.015, 12)),
      matClinicalWhite
    );
    extGauge.rotation.z = Math.PI / 2;
    extGauge.position.set(-0.028, 0.31, 0);
    extinguisherGroup.add(extGauge);
    const extBracket = new THREE.Mesh(
      track(createRoundedBoxGeo(0.04, 0.32, 0.08, 0.01, 0.004)),
      matTrim
    );
    extBracket.position.set(0.055, 0.02, 0);
    extinguisherGroup.add(extBracket);
    const extHoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.31, 0.025),
      new THREE.Vector3(-0.04, 0.24, 0.08),
      new THREE.Vector3(-0.06, 0.04, 0.07),
      new THREE.Vector3(-0.05, -0.16, 0.05),
    ]);
    const extHose = new THREE.Mesh(
      track(new THREE.TubeGeometry(extHoseCurve, 14, 0.011, 8, false)),
      matBellows
    );
    extinguisherGroup.add(extHose);
    scene.add(extinguisherGroup);

    // 4) SW Booth Botanical Planter (x = -6.58, z = 5.65)
    const boothPlant = buildBotanicalPlanter(
      track,
      matClinicalWhite,
      matWarmWood,
      matBaseboard,
      matFoliage,
      sharedPotGeo,
      sharedLeafGeo,
      0.95
    );
    boothPlant.position.set(-6.58, 0, 5.65);
    scene.add(boothPlant);

    // =========================================================================
    // 4. CASSETTE STORAGE RACK INSIDE EXAM ROOM (Clickable to pick up Cassette!)
    // =========================================================================
    const rackGroup = new THREE.Group();
    rackGroup.position.set(-3.2, 0, -1.55);

    const rackPlinth = new THREE.Mesh(
      track(createRoundedSlabGeo(0.76, 0.08, 0.48, 0.036, 0.008)),
      matBaseboard
    );
    rackPlinth.position.y = 0.04;
    rackGroup.add(rackPlinth);

    const rackCabinet = new THREE.Mesh(
      track(createRoundedBoxGeo(0.74, 0.78, 0.46, 0.036, 0.01)),
      matTrim
    );
    rackCabinet.position.y = 0.45;
    rackCabinet.castShadow = true;
    rackGroup.add(rackCabinet);

    // Vertical cassette divider slots + 3 color-coded spare CR plates inside front bay
    [-0.18, 0, 0.18].forEach((rx) => {
      const divider = new THREE.Mesh(
        track(createRoundedBoxGeo(0.016, 0.42, 0.02, 0.004, 0.002)),
        matChrome
      );
      divider.position.set(rx, 0.52, 0.235);
      rackGroup.add(divider);
    });
    [
      {x: -0.25, mat: matVibrantBlue},
      {x: -0.09, mat: matVibrantEmerald},
      {x: 0.09, mat: matVibrantAmber},
    ].forEach((sc) => {
      const sparePlate = new THREE.Mesh(
        track(createRoundedBoxGeo(0.026, 0.38, 0.34, 0.012, 0.004)),
        sc.mat
      );
      sparePlate.position.set(sc.x, 0.51, 0.12);
      rackGroup.add(sparePlate);
    });
    const wipesCanister = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.048, 0.048, 0.16, 14)),
      matVibrantBlue
    );
    wipesCanister.position.set(0.28, 0.96, -0.14);
    rackGroup.add(wipesCanister);

    const rackTop = new THREE.Mesh(
      track(createRoundedSlabGeo(0.8, 0.045, 0.52, 0.045, 0.01)),
      matClinicalWhite
    );
    rackTop.position.y = 0.86;
    rackGroup.add(rackTop);

    const rackCassette = buildCassetteMesh(
      track,
      matCassetteBody,
      matCassetteEdge,
      matLedStrip
    );
    rackCassette.position.set(0, 0.9, 0);
    rackGroup.add(rackCassette);

    const rackHitbox = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.78, 0.45, 0.55)),
      track(new THREE.MeshBasicMaterial({visible: false}))
    );
    rackHitbox.position.set(0, 1.0, 0);
    rackHitbox.layers.set(1);
    rackHitbox.userData.action = {
      type: 'CASSETTE_RACK',
    } satisfies SceneTargetAction;
    rackHitbox.userData.label = 'انقر لأخذ كاسيت الأشعة بيدك';
    rackGroup.add(rackHitbox);
    interactiveMeshes.push(rackHitbox);

    const rackGlowRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.25, 0.31, 28)),
      track(matHighlightGlow.clone())
    );
    rackGlowRing.rotation.x = -Math.PI / 2;
    rackGlowRing.position.set(0, 0.93, 0);
    rackGroup.add(rackGlowRing);
    scene.add(rackGroup);

    // =========================================================================
    // 5. MOTORIZED EXAMINATION TABLE + UNDER-TABLE BUCKY TRAY
    // =========================================================================
    const tableContactShadow = new THREE.Mesh(
      track(new THREE.PlaneGeometry(3.4, 1.8)),
      track(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
        })
      )
    );
    tableContactShadow.rotation.x = -Math.PI / 2;
    tableContactShadow.position.y = 0.012;
    scene.add(tableContactShadow);

    const tableBaseGroup = new THREE.Group();
    const tableFoot = new THREE.Mesh(
      track(createRoundedSlabGeo(1.48, 0.09, 0.92, 0.16, 0.016)),
      matTrim
    );
    tableFoot.position.y = 0.045;
    tableFoot.castShadow = true;
    tableBaseGroup.add(tableFoot);

    const tableFootSkirt = new THREE.Mesh(
      track(createRoundedSlabGeo(1.52, 0.03, 0.96, 0.18, 0.008)),
      matChrome
    );
    tableFootSkirt.position.y = 0.095;
    tableBaseGroup.add(tableFootSkirt);

    // Dual Motorized Foot Control Pedal Bar on Front Floor Edge
    [-0.18, 0.18].forEach((px) => {
      const pedal = new THREE.Mesh(
        track(createRoundedSlabGeo(0.24, 0.035, 0.14, 0.025, 0.006)),
        matDarkPad
      );
      pedal.position.set(px, 0.025, 0.54);
      pedal.rotation.x = 0.18;
      tableBaseGroup.add(pedal);
    });

    const hydraulicPedestal = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.28, 0.34, 0.66, 22)),
      matClinicalWhite
    );
    hydraulicPedestal.position.y = 0.42;
    hydraulicPedestal.castShadow = true;
    tableBaseGroup.add(hydraulicPedestal);

    // Sculpted Hydraulic Accordion Bellows Ribs around Column
    [0.24, 0.38, 0.52].forEach((by) => {
      const rib = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.32, 0.028, 10, 26)),
        matBellows
      );
      rib.rotation.x = Math.PI / 2;
      rib.position.y = by;
      tableBaseGroup.add(rib);
    });

    const buckyHousing = new THREE.Mesh(
      track(createRoundedSlabGeo(2.58, 0.095, 0.94, 0.08, 0.012)),
      matTrim
    );
    buckyHousing.position.y = 0.77;
    buckyHousing.castShadow = true;
    tableBaseGroup.add(buckyHousing);

    // Full-Length Chrome Bucky Guide Rails underneath the Tabletop
    [-0.36, 0.36].forEach((rz) => {
      const buckyRail = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.016, 0.016, 2.38, 12)),
        matChrome
      );
      buckyRail.rotation.z = Math.PI / 2;
      buckyRail.position.set(0, 0.825, rz);
      tableBaseGroup.add(buckyRail);
    });
    scene.add(tableBaseGroup);

    // Sliding Under-Table Bucky Cassette Tray + Synchronized Carriage
    const tableBuckyDrawerGroup = new THREE.Group();
    tableBuckyDrawerGroup.position.set(-0.3, 0.815, 0.44);

    const drawerFrame = new THREE.Mesh(
      track(createRoundedSlabGeo(0.54, 0.048, 0.52, 0.032, 0.008)),
      matChrome
    );
    tableBuckyDrawerGroup.add(drawerFrame);

    // Carbon-grid insert pad + stainless spring clamp jaws on Table Bucky Tray
    const drawerCarbonBed = new THREE.Mesh(
      track(createRoundedSlabGeo(0.46, 0.012, 0.46, 0.02, 0.003)),
      matDarkPad
    );
    drawerCarbonBed.position.y = 0.024;
    tableBuckyDrawerGroup.add(drawerCarbonBed);

    [-0.22, 0.22].forEach((jx) => {
      const clampJaw = new THREE.Mesh(
        track(createRoundedBoxGeo(0.032, 0.026, 0.28, 0.006, 0.003)),
        matTrim
      );
      clampJaw.position.set(jx, 0.03, 0);
      tableBuckyDrawerGroup.add(clampJaw);
    });

    // Ergonomic Front Handle + Glowing Teal/Cyan Alignment Marker & Lock LEDs on Bucky Tray
    const drawerHandle = new THREE.Mesh(
      track(createRoundedBoxGeo(0.34, 0.036, 0.045, 0.012, 0.005)),
      matTrim
    );
    drawerHandle.position.set(0, 0, 0.28);
    tableBuckyDrawerGroup.add(drawerHandle);

    const drawerAlignLed = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, 0.016, 0.016)),
      matLedStrip
    );
    drawerAlignLed.position.set(0, 0.022, 0.285);
    tableBuckyDrawerGroup.add(drawerAlignLed);

    const drawerReadyDot = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.024, 0.014, 0.016)),
      matVibrantEmerald
    );
    drawerReadyDot.position.set(0.18, 0.022, 0.285);
    tableBuckyDrawerGroup.add(drawerReadyDot);

    const tableInsertedCassette = buildCassetteMesh(
      track,
      matCassetteBody,
      matCassetteEdge,
      matLedStrip
    );
    tableInsertedCassette.position.set(0, 0.028, 0);
    tableInsertedCassette.visible = false;
    tableBuckyDrawerGroup.add(tableInsertedCassette);

    const tableBuckyGlow = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.48, 0.48)),
      track(matHighlightGlow.clone())
    );
    tableBuckyGlow.rotation.x = -Math.PI / 2;
    tableBuckyGlow.position.set(0, 0.036, 0.02);
    tableBuckyDrawerGroup.add(tableBuckyGlow);

    const tableBuckyHitbox = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.8, 0.35, 0.78)),
      track(new THREE.MeshBasicMaterial({visible: false}))
    );
    tableBuckyHitbox.position.set(0, 0.04, 0.12);
    tableBuckyHitbox.layers.set(1);
    tableBuckyHitbox.userData.action = {
      type: 'TABLE_BUCKY',
    } satisfies SceneTargetAction;
    tableBuckyHitbox.userData.label = 'انقر لإدخال الكاسيت داخل درج الطاولة';
    tableBuckyDrawerGroup.add(tableBuckyHitbox);
    interactiveMeshes.push(tableBuckyHitbox);
    scene.add(tableBuckyDrawerGroup);

    const slidingTableGroup = new THREE.Group();
    // Side clinical white table rails + brushed steel accessory side bars
    [-0.4, 0.4].forEach((tz) => {
      const sideRail = new THREE.Mesh(
        track(createRoundedBoxGeo(2.75, 0.065, 0.08, 0.018, 0.008)),
        matClinicalWhite
      );
      sideRail.position.set(0, 0.885, tz);
      sideRail.castShadow = true;
      slidingTableGroup.add(sideRail);

      const accessoryBar = new THREE.Mesh(
        track(createRoundedBoxGeo(2.5, 0.02, 0.018, 0.006, 0.003)),
        matChrome
      );
      accessoryBar.position.set(0, 0.885, tz + (tz > 0 ? 0.055 : -0.055));
      slidingTableGroup.add(accessoryBar);
    });

    // Red emergency stop tab on front accessory rail
    const eStopBtn = new THREE.Mesh(
      track(createRoundedBoxGeo(0.08, 0.032, 0.025, 0.008, 0.004)),
      track(new THREE.MeshStandardMaterial({color: 0xdc2626, roughness: 0.35}))
    );
    eStopBtn.position.set(1.12, 0.885, 0.455);
    slidingTableGroup.add(eStopBtn);

    const tabletop = new THREE.Mesh(
      track(createRoundedSlabGeo(2.72, 0.055, 0.72, 0.06, 0.01)),
      matRadiolucentDeck
    );
    tabletop.position.y = 0.885;
    tabletop.receiveShadow = true;
    slidingTableGroup.add(tabletop);

    const cushionPad = new THREE.Mesh(
      track(createRoundedSlabGeo(2.58, 0.028, 0.66, 0.05, 0.006)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x162230,
          roughness: 0.55,
          metalness: 0.1,
          transparent: true,
          opacity: 0.78,
        })
      )
    );
    cushionPad.position.y = 0.928;
    cushionPad.receiveShadow = true;
    slidingTableGroup.add(cushionPad);

    const pillow = new THREE.Mesh(
      track(createErgonomicPillowGeo(0.44, 0.088, 0.32)),
      matClinicalWhite
    );
    pillow.rotation.y = Math.PI / 2;
    pillow.position.set(-1.02, 0.975, 0);
    slidingTableGroup.add(pillow);

    // 45° Radiolucent Positioning Wedge Cushion for Table Oblique Projections (RPO / LPO)
    const wedgeShape = new THREE.Shape();
    wedgeShape.moveTo(0, 0);
    wedgeShape.lineTo(0.24, 0);
    wedgeShape.lineTo(0.24, 0.155);
    wedgeShape.closePath();
    const wedgeGeo = track(
      new THREE.ExtrudeGeometry(wedgeShape, {
        depth: 0.56,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 2,
      })
    );
    wedgeGeo.translate(0, 0, -0.28);
    const obliqueWedgeMesh = new THREE.Mesh(
      wedgeGeo,
      track(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          roughness: 0.65,
          metalness: 0.04,
        })
      )
    );
    obliqueWedgeMesh.position.set(-0.22, 0.942, 0);
    obliqueWedgeMesh.visible = false;
    obliqueWedgeMesh.castShadow = !isLowPower;
    slidingTableGroup.add(obliqueWedgeMesh);
    scene.add(slidingTableGroup);

    // =========================================================================
    // 6. UPRIGHT WALL BUCKY STAND + WALL CASSETTE SLOT
    // =========================================================================
    const wallBuckyGroup = new THREE.Group();
    wallBuckyGroup.position.set(ERECT_STAND_X, 0, ERECT_Z);

    const footPlatform = new THREE.Mesh(
      track(createRoundedSlabGeo(0.8, 0.045, 0.82, 0.06, 0.01)),
      matTrim
    );
    footPlatform.position.set(-0.46, 0.022, 0);
    wallBuckyGroup.add(footPlatform);

    const footMat = new THREE.Mesh(
      track(createRoundedSlabGeo(0.68, 0.012, 0.68, 0.04, 0.004)),
      matDarkPad
    );
    footMat.position.set(-0.46, 0.048, 0);
    wallBuckyGroup.add(footMat);

    const standColumn = new THREE.Mesh(
      track(createRoundedBoxGeo(0.18, 2.28, 0.24, 0.032, 0.01)),
      matClinicalWhite
    );
    standColumn.position.set(0.12, 1.15, 0);
    standColumn.castShadow = true;
    wallBuckyGroup.add(standColumn);

    const standGuideTrack = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.03, 2.18, 0.08)),
      matChrome
    );
    standGuideTrack.position.set(0.025, 1.15, 0);
    wallBuckyGroup.add(standGuideTrack);

    // Calibrated Aluminum cm Height Ruler Strip + Top Counterweight Pulley Wheel
    const standRulerStrip = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.055, 2.05)),
      track(
        new THREE.MeshStandardMaterial({
          map: verticalRulerTex,
          roughness: 0.35,
        })
      )
    );
    standRulerStrip.rotation.y = -Math.PI / 2;
    standRulerStrip.position.set(0.028, 1.15, 0.075);
    wallBuckyGroup.add(standRulerStrip);

    const standTopCap = new THREE.Mesh(
      track(createRoundedBoxGeo(0.22, 0.07, 0.28, 0.03, 0.008)),
      matTrim
    );
    standTopCap.position.set(0.12, 2.31, 0);
    wallBuckyGroup.add(standTopCap);

    const erectBuckyCarriage = new THREE.Group();
    erectBuckyCarriage.position.set(-0.08, 1.28, 0);

    const detectorHousing = new THREE.Mesh(
      track(createRoundedBoxGeo(0.1, 0.58, 0.56, 0.035, 0.01)),
      matClinicalWhite
    );
    detectorHousing.castShadow = true;
    erectBuckyCarriage.add(detectorHousing);

    const detectorBezel = new THREE.Mesh(
      track(createRoundedBoxGeo(0.02, 0.54, 0.52, 0.028, 0.006)),
      matTrim
    );
    detectorBezel.position.x = -0.044;
    erectBuckyCarriage.add(detectorBezel);

    // Top Cassette Lock Handle + Side Status LED Strip + Bilateral Alignment Pads
    const wallCassetteLock = new THREE.Mesh(
      track(createRoundedBoxGeo(0.04, 0.04, 0.24, 0.01, 0.004)),
      matChrome
    );
    wallCassetteLock.position.set(0.01, 0.295, 0.16);
    erectBuckyCarriage.add(wallCassetteLock);

    const wallStatusLed = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.025, 0.22, 0.018)),
      matLedStrip
    );
    wallStatusLed.position.set(-0.048, 0.14, 0.275);
    erectBuckyCarriage.add(wallStatusLed);

    [-0.22, 0.22].forEach((pz) => {
      const bolster = new THREE.Mesh(
        track(createRoundedBoxGeo(0.025, 0.36, 0.04, 0.01, 0.004)),
        matVibrantBlue
      );
      bolster.position.set(-0.052, 0, pz);
      erectBuckyCarriage.add(bolster);
    });

    // Ergonomic Molded Chin-Rest Pad on Top of Wall Detector
    const chinRestPad = new THREE.Mesh(
      track(createRoundedSlabGeo(0.11, 0.035, 0.22, 0.025, 0.007)),
      matDarkPad
    );
    chinRestPad.position.set(-0.02, 0.305, 0);
    erectBuckyCarriage.add(chinRestPad);

    const detectorFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.48, 0.5)),
      track(
        new THREE.MeshStandardMaterial({
          map: detectorTex,
          emissiveMap: detectorTex,
          emissive: new THREE.Color(0x38bdf8),
          emissiveIntensity: 0.42,
        })
      )
    );
    detectorFace.rotation.y = -Math.PI / 2;
    detectorFace.position.x = -0.056;
    erectBuckyCarriage.add(detectorFace);

    // Cassette inserted upright into Wall Bucky
    const wallInsertedCassette = buildCassetteMesh(
      track,
      matCassetteBody,
      matCassetteEdge,
      matLedStrip
    );
    wallInsertedCassette.rotation.z = Math.PI / 2;
    wallInsertedCassette.position.set(-0.025, 0, 0);
    wallInsertedCassette.visible = false;
    erectBuckyCarriage.add(wallInsertedCassette);

    const wallBuckyGlow = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.48, 0.5)),
      track(matHighlightGlow.clone())
    );
    wallBuckyGlow.rotation.y = -Math.PI / 2;
    wallBuckyGlow.position.set(-0.064, 0, 0);
    erectBuckyCarriage.add(wallBuckyGlow);

    const wallBuckyHitbox = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.35, 0.65, 0.65)),
      track(new THREE.MeshBasicMaterial({visible: false}))
    );
    wallBuckyHitbox.position.set(-0.08, 0, 0);
    wallBuckyHitbox.layers.set(1);
    wallBuckyHitbox.userData.action = {
      type: 'WALL_BUCKY',
    } satisfies SceneTargetAction;
    wallBuckyHitbox.userData.label =
      'انقر لوضع الكاسيت داخل الحامل الواقف (البكي)';
    erectBuckyCarriage.add(wallBuckyHitbox);
    interactiveMeshes.push(wallBuckyHitbox);

    [-0.31, 0.31].forEach((hz) => {
      const grip = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.018, 0.018, 0.38, 12)),
        matChrome
      );
      grip.position.set(-0.07, 0.05, hz);
      erectBuckyCarriage.add(grip);
    });

    wallBuckyGroup.add(erectBuckyCarriage);
    scene.add(wallBuckyGroup);

    // =========================================================================
    // 7. DETAILED ARTICULATED 3D PATIENT RIG (REALISTIC MEN / WOMEN / CHILDREN)
    // =========================================================================
    const sharedAnatomyMaps = getSharedAnatomyMaps(texAniso);
    const matPatientSkin = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdba88a,
        roughness: 0.56,
        metalness: 0.0,
        sheen: 0.3,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color(0xf6b89e),
        bumpMap: sharedAnatomyMaps.skinBump,
        bumpScale: 0.0022,
      })
    );
    const matPatientHeadFace = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.56,
        metalness: 0.0,
        sheen: 0.28,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color(0xf6b89e),
        bumpMap: sharedAnatomyMaps.skinBump,
        bumpScale: 0.002,
      })
    );
    const matPatientTop = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.84,
        metalness: 0.0,
        sheen: 0.42,
        sheenRoughness: 0.85,
        sheenColor: new THREE.Color(0xdbe4ef),
        bumpMap: sharedAnatomyMaps.fabricBump,
        bumpScale: 0.0038,
      })
    );
    const matPatientTopSolid = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.85,
        metalness: 0.0,
        sheen: 0.4,
        sheenRoughness: 0.86,
        sheenColor: new THREE.Color(0xdbe4ef),
        bumpMap: sharedAnatomyMaps.fabricBump,
        bumpScale: 0.0036,
      })
    );
    const matPatientSleeve = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.85,
        metalness: 0.0,
        sheen: 0.4,
        sheenRoughness: 0.86,
        sheenColor: new THREE.Color(0xdbe4ef),
        bumpMap: sharedAnatomyMaps.fabricBump,
        bumpScale: 0.0036,
      })
    );
    const matPatientForearmSleeve = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.85,
        metalness: 0.0,
        sheen: 0.4,
        sheenRoughness: 0.86,
        sheenColor: new THREE.Color(0xdbe4ef),
        bumpMap: sharedAnatomyMaps.fabricBump,
        bumpScale: 0.0036,
      })
    );
    const matPatientAccent = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x93c5fd,
        roughness: 0.78,
        metalness: 0.02,
        sheen: 0.32,
        sheenRoughness: 0.82,
        bumpMap: sharedAnatomyMaps.fabricBump,
        bumpScale: 0.003,
      })
    );
    const matPatientBottom = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.86,
        metalness: 0.0,
        sheen: 0.34,
        sheenRoughness: 0.88,
        sheenColor: new THREE.Color(0xcbd5e1),
        bumpMap: sharedAnatomyMaps.fabricBump,
        bumpScale: 0.0042,
      })
    );
    const matPatientHair = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.46,
        metalness: 0.04,
        sheen: 0.56,
        sheenRoughness: 0.48,
        sheenColor: new THREE.Color(0x9ea8b8),
        bumpMap: sharedAnatomyMaps.hairBump,
        bumpScale: 0.0045,
      })
    );
    const matPatientHairSecondary = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x9aa2ad,
        roughness: 0.48,
        metalness: 0.04,
        sheen: 0.52,
        sheenRoughness: 0.5,
        bumpMap: sharedAnatomyMaps.hairBump,
        bumpScale: 0.004,
      })
    );
    const matPatientHairAccessory = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf2b5bf,
        roughness: 0.45,
        metalness: 0.04,
        sheen: 0.6,
        sheenRoughness: 0.5,
      })
    );
    const matGlassesRectFrame = track(
      new THREE.MeshStandardMaterial({
        color: 0x161a22,
        roughness: 0.22,
        metalness: 0.42,
      })
    );
    const matGlassesRoundFrame = track(
      new THREE.MeshStandardMaterial({
        color: 0x263248,
        roughness: 0.24,
        metalness: 0.36,
      })
    );
    const matGlassesLens = track(
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        roughness: 0.06,
        metalness: 0.16,
        transparent: true,
        opacity: 0.24,
      })
    );
    const matPatientHijab = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf1f5f9,
        roughness: 0.76,
        metalness: 0.0,
        sheen: 0.55,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color(0xffffff),
        bumpMap: sharedAnatomyMaps.fabricBump,
        bumpScale: 0.0024,
      })
    );
    const matPatientHijabTrim = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        roughness: 0.78,
        metalness: 0.0,
        sheen: 0.42,
        sheenRoughness: 0.8,
        bumpMap: sharedAnatomyMaps.fabricBump,
        bumpScale: 0.0024,
      })
    );
    const matPatientEyeWhite = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf7f4f0,
        roughness: 0.14,
        metalness: 0.0,
        clearcoat: 0.85,
        clearcoatRoughness: 0.08,
      })
    );
    const matPatientIris = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x4e321b,
        map: sharedAnatomyMaps.irisMap,
        roughness: 0.16,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      })
    );
    const matEyeCatchlight = track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
      })
    );
    const matEyelash = track(
      new THREE.MeshStandardMaterial({
        color: 0x161210,
        roughness: 0.55,
        metalness: 0.02,
      })
    );
    const matEarringPearl = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf7eed8,
        roughness: 0.18,
        metalness: 0.35,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
      })
    );
    const matPatientLips = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xb56862,
        roughness: 0.38,
        metalness: 0.0,
        clearcoat: 0.25,
        clearcoatRoughness: 0.35,
        sheen: 0.2,
        sheenRoughness: 0.65,
      })
    );
    const matPatientBelt = track(
      new THREE.MeshStandardMaterial({
        color: 0x182232,
        roughness: 0.4,
        metalness: 0.18,
      })
    );
    const matPatientShoeUpper = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x334155,
        roughness: 0.42,
        metalness: 0.08,
        clearcoat: 0.16,
        clearcoatRoughness: 0.45,
      })
    );
    const matPatientShoeAccent = track(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.45,
        metalness: 0.1,
      })
    );
    const matPatientShoeSole = track(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.54,
        metalness: 0.03,
      })
    );
    const matPatientPupil = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x06080d,
        roughness: 0.08,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
      })
    );

    const patientWorldAnchor = new THREE.Group();
    const patientLocalBody = new THREE.Group();
    patientWorldAnchor.add(patientLocalBody);
    scene.add(patientWorldAnchor);

    // Pelvis & Lower Hip Base
    const pPelvis = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.142, 0.145, 8, 14)),
      matPatientBottom
    );
    pPelvis.rotation.z = Math.PI / 2;
    pPelvis.scale.set(1, 1.04, 0.78);
    pPelvis.position.set(0, -0.04, 0);
    patientLocalBody.add(pPelvis);

    // Waistband Belt / Sash + Chrome Buckle
    const pBelt = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.153, 0.156, 0.04, 14)),
      matPatientBelt
    );
    pBelt.scale.set(1.06, 1, 0.76);
    pBelt.position.set(0, 0.048, 0.002);
    patientLocalBody.add(pBelt);

    const pBeltBuckle = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.05, 0.034, 0.022)),
      matChrome
    );
    pBeltBuckle.position.set(0, 0.048, 0.121);
    patientLocalBody.add(pBeltBuckle);

    // Flared tunic / blouse hem for female patients
    const pTunicSkirt = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.158, 0.222, 0.3, 14)),
      matPatientTop
    );
    pTunicSkirt.scale.set(1.12, 1, 0.82);
    pTunicSkirt.position.set(0, -0.06, 0);
    pTunicSkirt.visible = false;
    patientLocalBody.add(pTunicSkirt);

    // Articulated Spine / Upper Torso Pivot (supports realistic breathing pitch, walking lean & speech posture)
    const pSpinePivot = new THREE.Group();
    pSpinePivot.position.set(0, 0.05, 0);
    patientLocalBody.add(pSpinePivot);

    const pAbdomen = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.138, 0.17, 8, 14)),
      matPatientTopSolid
    );
    pAbdomen.scale.set(1.1, 1, 0.78);
    pAbdomen.position.set(0, 0.07, 0);
    pSpinePivot.add(pAbdomen);

    // Gentle Sculpted Pregnant Abdomen Contour (visible only for Obstetric Ultrasound patients)
    const pPregnantBelly = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.145, 16, 14)),
      matPatientTopSolid
    );
    pPregnantBelly.scale.set(1.04, 1.12, 0.88);
    pPregnantBelly.position.set(0, 0.055, 0.095);
    pPregnantBelly.visible = false;
    pSpinePivot.add(pPregnantBelly);

    // Exposed-Belly Ultrasound Details (Rolled-Up Shirt Hem, Subtle Navel, Clinical Pelvic Drape & Glossy Acoustic Gel)
    const pShirtRolledHem = new THREE.Group();
    pShirtRolledHem.position.set(0, 0.2, 0.012);
    pShirtRolledHem.visible = false;
    const pShirtHemFold = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.145, 0.024, 10, 22)),
      matPatientTopSolid
    );
    pShirtHemFold.rotation.x = Math.PI / 2;
    pShirtHemFold.scale.set(1.16, 0.86, 0.9);
    pShirtRolledHem.add(pShirtHemFold);
    const pShirtHemTrim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.144, 0.011, 8, 20)),
      matPatientAccent
    );
    pShirtHemTrim.rotation.x = Math.PI / 2;
    pShirtHemTrim.position.y = -0.016;
    pShirtHemTrim.scale.set(1.15, 0.85, 0.9);
    pShirtRolledHem.add(pShirtHemTrim);
    pSpinePivot.add(pShirtRolledHem);

    const matNavelShade = track(
      new THREE.MeshStandardMaterial({
        color: 0x9c6e55,
        roughness: 0.78,
        metalness: 0.0,
      })
    );
    const pNavel = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.012, 10, 8)),
      matNavelShade
    );
    pNavel.scale.set(1.0, 1.25, 0.35);
    pNavel.position.set(0, 0.052, 0.111);
    pNavel.visible = false;
    pSpinePivot.add(pNavel);

    const matUsDrapeSheet = track(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        roughness: 0.86,
        metalness: 0.0,
      })
    );
    const matUsDrapeCuff = track(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.82,
        metalness: 0.0,
      })
    );
    const pUsLowerDrape = new THREE.Group();
    pUsLowerDrape.position.set(0, -0.045, 0.008);
    pUsLowerDrape.visible = false;
    const drapeWrap = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.168, 0.176, 0.16, 16)),
      matUsDrapeSheet
    );
    drapeWrap.scale.set(1.12, 1, 0.86);
    pUsLowerDrape.add(drapeWrap);
    const drapeTopFold = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.158, 0.018, 8, 20)),
      matUsDrapeCuff
    );
    drapeTopFold.rotation.x = Math.PI / 2;
    drapeTopFold.position.y = 0.075;
    drapeTopFold.scale.set(1.12, 0.86, 0.9);
    pUsLowerDrape.add(drapeTopFold);
    patientLocalBody.add(pUsLowerDrape);

    const matUsGel = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        emissive: 0x0284c7,
        emissiveIntensity: 0.14,
        roughness: 0.08,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      })
    );
    const pUsGelGroup = new THREE.Group();
    pUsGelGroup.position.set(0, 0.068, 0.116);
    pUsGelGroup.visible = false;
    [
      {x: 0, y: 0, z: 0, sx: 0.062, sy: 0.048, sz: 0.014},
      {x: 0.036, y: 0.022, z: -0.003, sx: 0.036, sy: 0.028, sz: 0.011},
      {x: -0.034, y: -0.018, z: -0.003, sx: 0.038, sy: 0.03, sz: 0.011},
    ].forEach((blob) => {
      const gMesh = new THREE.Mesh(
        track(new THREE.SphereGeometry(1, 14, 10)),
        matUsGel
      );
      gMesh.position.set(blob.x, blob.y, blob.z);
      gMesh.scale.set(blob.sx, blob.sy, blob.sz);
      pUsGelGroup.add(gMesh);
    });
    pSpinePivot.add(pUsGelGroup);

    // Guided 3D Ultrasound Target Marker on Patient's Body (Shows exact spot for gel & probe)
    const pUsTargetRingGroup = new THREE.Group();
    pUsTargetRingGroup.visible = false;
    const matUsTargetOuter = track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const matUsTargetFill = track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const usTargetOuterRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.03, 0.039, 28)),
      matUsTargetOuter
    );
    pUsTargetRingGroup.add(usTargetOuterRing);
    const usTargetInnerRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.011, 0.015, 24)),
      matUsTargetOuter
    );
    usTargetInnerRing.position.z = 0.002;
    pUsTargetRingGroup.add(usTargetInnerRing);
    const usTargetCenterDot = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.0045, 14)),
      matUsTargetOuter
    );
    usTargetCenterDot.position.z = 0.003;
    pUsTargetRingGroup.add(usTargetCenterDot);
    const usTargetFillDisc = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.03, 24)),
      matUsTargetFill
    );
    usTargetFillDisc.position.z = -0.001;
    pUsTargetRingGroup.add(usTargetFillDisc);
    const usTargetHitMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.072, 0.072, 0.04, 14)),
      track(new THREE.MeshBasicMaterial({visible: false}))
    );
    usTargetHitMesh.rotation.x = Math.PI / 2;
    usTargetHitMesh.position.z = 0.012;
    usTargetHitMesh.layers.enable(1);
    usTargetHitMesh.userData.action = {
      type: 'US_TARGET_SPOT',
    } satisfies SceneTargetAction;
    interactiveMeshes.push(usTargetHitMesh);
    pUsTargetRingGroup.add(usTargetHitMesh);
    pSpinePivot.add(pUsTargetRingGroup);

    // Contoured Anatomical Skin Touch Surface for Direct Hand-Held Probe Dragging (Neck to Pelvis)
    const usBodyTouchGeo = track(new THREE.PlaneGeometry(0.28, 0.6, 12, 18));
    const touchPosAttr = usBodyTouchGeo.attributes.position;
    for (let vi = 0; vi < touchPosAttr.count; vi++) {
      const vx = touchPosAttr.getX(vi);
      const vyRaw = touchPosAttr.getY(vi);
      const ly = 0.16 + vyRaw;
      let vz = 0.112;
      if (ly > 0.35) {
        vz = 0.078;
      } else if (ly > 0.21) {
        vz =
          Math.sqrt(Math.max(0.08, 1 - Math.min(0.92, (vx / 0.17) ** 2))) *
          0.132;
      } else {
        vz =
          0.11 *
          Math.sqrt(Math.max(0.18, 1 - Math.min(0.9, (vx / 0.155) ** 2)));
      }
      touchPosAttr.setZ(vi, vz + 0.006);
    }
    usBodyTouchGeo.computeVertexNormals();
    const usBodyTouchMesh = new THREE.Mesh(
      usBodyTouchGeo,
      track(new THREE.MeshBasicMaterial({visible: false, side: THREE.DoubleSide}))
    );
    usBodyTouchMesh.position.set(0, 0.16, 0);
    pSpinePivot.add(usBodyTouchMesh);

    // Live 3D Hand-Aiming Reticle shown on skin while technician aims/slides the probe
    const matUsHoverReticle = track(
      new THREE.MeshBasicMaterial({
        color: 0x2dd4bf,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const pUsHoverReticle = new THREE.Group();
    pUsHoverReticle.visible = false;
    const hoverRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.017, 0.022, 22)),
      matUsHoverReticle
    );
    pUsHoverReticle.add(hoverRing);
    const hoverDot = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.004, 12)),
      matUsHoverReticle
    );
    hoverDot.position.z = 0.001;
    pUsHoverReticle.add(hoverDot);
    pSpinePivot.add(pUsHoverReticle);

    // 3D Live-Sliding Ultrasound Probe + Articulated Gloved Hand on Patient's Skin
    const pPlacedUsProbeGroup = new THREE.Group();
    pPlacedUsProbeGroup.visible = false;
    const matPlacedProbeTip = track(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const placedProbeTipRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.018, 0.025, 24)),
      matPlacedProbeTip
    );
    placedProbeTipRing.position.z = 0.003;
    pPlacedUsProbeGroup.add(placedProbeTipRing);
    const placedProbeFoot = new THREE.Mesh(
      track(createRoundedBoxGeo(0.068, 0.028, 0.032, 0.009, 0.004)),
      matDarkPad
    );
    placedProbeFoot.position.z = 0.014;
    pPlacedUsProbeGroup.add(placedProbeFoot);
    const matPlacedProbeCollar = track(
      new THREE.MeshStandardMaterial({
        color: 0x14b8a6,
        emissive: 0x0f766e,
        emissiveIntensity: 0.55,
        roughness: 0.25,
      })
    );
    const placedProbeCollar = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.022, 0.005, 8, 16)),
      matPlacedProbeCollar
    );
    placedProbeCollar.position.z = 0.034;
    pPlacedUsProbeGroup.add(placedProbeCollar);
    const placedProbeShaft = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.02, 0.105, 8, 12)),
      matClinicalWhite
    );
    placedProbeShaft.rotation.x = Math.PI / 2;
    placedProbeShaft.position.z = 0.088;
    pPlacedUsProbeGroup.add(placedProbeShaft);
    // Articulated Gloved Technician Hand & Wrist Gripping the Probe Handle
    const placedHandGrip = new THREE.Group();
    const placedPalm = new THREE.Mesh(
      track(createRoundedBoxGeo(0.056, 0.048, 0.066, 0.014, 0.004)),
      matGloveBlue
    );
    placedPalm.position.set(0.026, -0.006, 0.095);
    placedHandGrip.add(placedPalm);
    const placedThumb = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.0105, 0.038, 6, 8)),
      matGloveBlue
    );
    placedThumb.rotation.set(0.25, 0.35, 0.82);
    placedThumb.position.set(-0.012, 0.019, 0.082);
    placedHandGrip.add(placedThumb);
    [-0.016, -0.005, 0.006, 0.017].forEach((fy, idx) => {
      const fMesh = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.0082, 0.036, 6, 8)),
        matGloveBlue
      );
      fMesh.rotation.set(0.15, 0.12, Math.PI / 2 - 0.35);
      fMesh.position.set(-0.004, fy - 0.01, 0.072 + idx * 0.015);
      placedHandGrip.add(fMesh);
    });
    const placedWrist = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.027, 0.055, 8, 12)),
      matGloveBlue
    );
    placedWrist.rotation.set(0.32, 0, -Math.PI / 2 + 0.25);
    placedWrist.position.set(0.074, -0.018, 0.118);
    placedHandGrip.add(placedWrist);
    const placedCoatSleeve = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.034, 0.14, 8, 12)),
      matCoatWhite
    );
    placedCoatSleeve.rotation.set(0.32, 0, -Math.PI / 2 + 0.25);
    placedCoatSleeve.position.set(0.155, -0.034, 0.146);
    placedHandGrip.add(placedCoatSleeve);
    pPlacedUsProbeGroup.add(placedHandGrip);
    const placedProbeCord = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 8)),
      matDarkPad
    );
    placedProbeCord.rotation.x = Math.PI / 2 + 0.35;
    placedProbeCord.position.set(0, -0.024, 0.195);
    pPlacedUsProbeGroup.add(placedProbeCord);
    pSpinePivot.add(pPlacedUsProbeGroup);

    // Helper: Map normalized Ultrasound body coords (nx, ny in [-1, 1]) onto exact curved skin surface of pSpinePivot
    const computeUsTorsoSurface = (
      nx: number,
      ny: number,
      outPos: THREE.Vector3
    ) => {
      const info = patientAppearanceRef.current;
      const isFemale = info.gender === 'F';
      const isPregnant = Boolean(info.isPregnant);
      const lx = THREE.MathUtils.clamp(nx, -0.95, 0.95) * 0.115;
      const ly = 0.16 + THREE.MathUtils.clamp(ny, -0.95, 0.95) * 0.28;
      let lz = 0.112;
      if (ly > 0.35) {
        lz = 0.078;
      } else if (ly > 0.21) {
        lz =
          Math.sqrt(Math.max(0.08, 1 - Math.min(0.92, (lx / 0.17) ** 2))) *
          0.132;
      } else {
        const baseZ =
          (isFemale ? 0.102 : 0.114) *
          Math.sqrt(Math.max(0.18, 1 - Math.min(0.9, (lx / 0.155) ** 2)));
        let pregZ = 0;
        if (isPregnant) {
          const dPreg = Math.hypot(lx / 0.15, (ly - 0.055) / 0.16);
          if (dPreg < 1) {
            pregZ = 0.095 + Math.sqrt(1 - dPreg * dPreg) * 0.128;
          }
        }
        lz = Math.max(baseZ, pregZ);
      }
      outPos.set(lx, ly, lz);
    };
    const _usTargetSurfTmp = new THREE.Vector3();
    const _usProbeSurfTmp = new THREE.Vector3();

    // Sculpted Ribcage + Shoulder Clavicle Bridge
    const pChestGroup = new THREE.Group();
    pChestGroup.position.set(0, 0.29, 0.01);
    pSpinePivot.add(pChestGroup);

    const pChest = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.165, 0.21, 10, 16)),
      matPatientTop
    );
    pChest.scale.set(1.18, 1, 0.78);
    pChest.castShadow = !isLowPower;
    pChestGroup.add(pChest);

    const pClavicleBridge = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.066, 0.34, 10, 16)),
      matPatientTopSolid
    );
    pClavicleBridge.rotation.z = Math.PI / 2;
    pClavicleBridge.scale.set(0.85, 1, 0.72);
    pClavicleBridge.position.set(0, 0.115, -0.005);
    pClavicleBridge.castShadow = true;
    pChestGroup.add(pClavicleBridge);

    // Sculpted 3D Ribbed Crewneck Collar Ring (for knit crewneck sweaters)
    const pCrewNeckRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.074, 0.016, 10, 22)),
      matPatientTopSolid
    );
    pCrewNeckRing.rotation.x = Math.PI / 2 + 0.12;
    pCrewNeckRing.position.set(0, 0.184, 0.006);
    pCrewNeckRing.visible = false;
    pChestGroup.add(pCrewNeckRing);

    // Tailored Collar + Placket + Buttons + Chest Pocket + Pen Clip (toggled per character outfit)
    const pCollarMeshes: THREE.Mesh[] = [];
    [-1, 1].forEach((side) => {
      const collar = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.015, 0.125, 6, 10)),
        matPatientAccent
      );
      collar.position.set(side * 0.056, 0.13, 0.112);
      collar.rotation.set(0.34, 0, side * -0.45);
      pChestGroup.add(collar);
      pCollarMeshes.push(collar);
    });

    const pPlacket = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.028, 0.23, 0.014)),
      matPatientAccent
    );
    pPlacket.position.set(0, -0.01, 0.13);
    pChestGroup.add(pPlacket);

    const pChestButtons: THREE.Mesh[] = [];
    [0.06, -0.01, -0.08].forEach((by) => {
      const btn = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 10)),
        matClinicalWhite
      );
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, by, 0.138);
      pChestGroup.add(btn);
      pChestButtons.push(btn);
    });

    const chestPocket = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.072, 0.08, 0.016)),
      matPatientAccent
    );
    chestPocket.position.set(0.095, 0.02, 0.132);
    pChestGroup.add(chestPocket);

    const pocketPen = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.004, 0.004, 0.055, 8)),
      matChrome
    );
    pocketPen.position.set(0.11, 0.048, 0.14);
    pChestGroup.add(pocketPen);

    // Sculpted 3D Hoodie Collar/Hood + Drawstrings (for hooded characters)
    const pHoodieGroup = new THREE.Group();
    pHoodieGroup.visible = false;
    const hoodBack = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.105, 0.036, 10, 20, Math.PI * 1.45)),
      matPatientSleeve
    );
    hoodBack.rotation.set(Math.PI / 2 - 0.28, 0, -Math.PI * 0.225);
    hoodBack.position.set(0, 0.155, -0.032);
    pHoodieGroup.add(hoodBack);
    const hoodFoldBack = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.098, 14, 12)),
      matPatientSleeve
    );
    hoodFoldBack.scale.set(1.22, 0.72, 0.65);
    hoodFoldBack.position.set(0, 0.132, -0.102);
    pHoodieGroup.add(hoodFoldBack);
    [-1, 1].forEach((side) => {
      const cord = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0042, 0.0042, 0.14, 8)),
        matPatientSleeve
      );
      cord.position.set(side * 0.044, 0.068, 0.138);
      cord.rotation.z = side * 0.06;
      pHoodieGroup.add(cord);
      const aglet = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.005, 0.005, 0.014, 8)),
        matChrome
      );
      aglet.position.set(side * 0.048, -0.004, 0.139);
      pHoodieGroup.add(aglet);
    });
    pChestGroup.add(pHoodieGroup);

    // Sculpted Head & Expressive Facial Features (Anatomical Neck, Glossy Eyes, Eyelashes, Two-Part Lips)
    const pHeadGroup = new THREE.Group();
    pHeadGroup.position.set(0, 0.51, 0);
    const neckProfilePts = [
      new THREE.Vector2(0.078, -0.068),
      new THREE.Vector2(0.065, -0.042),
      new THREE.Vector2(0.055, -0.005),
      new THREE.Vector2(0.052, 0.038),
      new THREE.Vector2(0.056, 0.07),
    ];
    const pNeck = new THREE.Mesh(
      track(new THREE.LatheGeometry(neckProfilePts, 20)),
      matPatientSkin
    );
    pNeck.position.set(0, 0.05, 0);
    pHeadGroup.add(pNeck);

    const pHead = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.126, 28, 22)),
      matPatientHeadFace
    );
    pHead.scale.set(0.92, 1.07, 0.98);
    pHead.position.set(0, 0.222, 0.01);
    pHead.castShadow = !isLowPower;
    pHeadGroup.add(pHead);

    const pPrimitiveFaceMeshes: THREE.Mesh[] = [];

    // Sculpted Jaw / Chin + Subtle Cheekbones + Ears + Stud Earrings
    const pJaw = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.095, 16, 14)),
      matPatientSkin
    );
    pJaw.scale.set(0.85, 0.76, 0.9);
    pJaw.position.set(0, 0.146, 0.024);
    pHeadGroup.add(pJaw);
    pPrimitiveFaceMeshes.push(pJaw);

    const earringMeshes: THREE.Mesh[] = [];
    [-1, 1].forEach((side) => {
      const cheek = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.036, 12, 10)),
        matPatientSkin
      );
      cheek.scale.set(1.1, 0.78, 0.82);
      cheek.position.set(side * 0.062, 0.198, 0.094);
      pHeadGroup.add(cheek);
      pPrimitiveFaceMeshes.push(cheek);

      const ear = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.025, 12, 10)),
        matPatientSkin
      );
      ear.scale.set(0.45, 1.15, 0.75);
      ear.position.set(side * 0.116, 0.215, 0.005);
      pHeadGroup.add(ear);

      const earring = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.0052, 8, 8)),
        matEarringPearl
      );
      earring.position.set(side * 0.122, 0.192, 0.009);
      earring.visible = false;
      pHeadGroup.add(earring);
      earringMeshes.push(earring);
    });

    // Natural Nose Bridge + Tip + Nostril Wings
    const pNoseBridge = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.0105, 0.03, 6, 10)),
      matPatientSkin
    );
    pNoseBridge.rotation.x = -0.28;
    pNoseBridge.position.set(0, 0.215, 0.128);
    pHeadGroup.add(pNoseBridge);
    pPrimitiveFaceMeshes.push(pNoseBridge);

    const pNoseTip = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0125, 12, 10)),
      matPatientSkin
    );
    pNoseTip.position.set(0, 0.196, 0.138);
    pHeadGroup.add(pNoseTip);
    pPrimitiveFaceMeshes.push(pNoseTip);

    [-1, 1].forEach((side) => {
      const nostrilWing = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.0075, 8, 8)),
        matPatientSkin
      );
      nostrilWing.scale.set(1.05, 0.78, 0.9);
      nostrilWing.position.set(side * 0.0115, 0.192, 0.132);
      pHeadGroup.add(nostrilWing);
      pPrimitiveFaceMeshes.push(nostrilWing);
    });

    // Layered Glossy Eyes (Sclera + Fibrotic Iris + Pupil + Specular Catchlight + Eyelashes + Blinking Eyelids)
    const browMeshes: THREE.Mesh[] = [];
    const eyelidMeshes: THREE.Mesh[] = [];
    const eyelashMeshes: THREE.Mesh[] = [];
    [-1, 1].forEach((side) => {
      const sclera = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.017, 14, 12)),
        matPatientEyeWhite
      );
      sclera.scale.set(1.22, 0.78, 0.6);
      sclera.position.set(side * 0.043, 0.242, 0.114);
      pHeadGroup.add(sclera);
      pPrimitiveFaceMeshes.push(sclera);

      const iris = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.0102, 12, 10)),
        matPatientIris
      );
      iris.position.set(side * 0.043, 0.242, 0.123);
      pHeadGroup.add(iris);
      pPrimitiveFaceMeshes.push(iris);

      const pupil = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.0052, 8, 8)),
        matPatientPupil
      );
      pupil.position.set(side * 0.043, 0.242, 0.1292);
      pHeadGroup.add(pupil);
      pPrimitiveFaceMeshes.push(pupil);

      const catchlight = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.0023, 6, 6)),
        matEyeCatchlight
      );
      catchlight.position.set(side * 0.043 + 0.0032, 0.2452, 0.1322);
      pHeadGroup.add(catchlight);
      pPrimitiveFaceMeshes.push(catchlight);

      const eyelash = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.0165, 0.0021, 6, 14, Math.PI * 0.85)),
        matEyelash
      );
      eyelash.position.set(side * 0.043, 0.241, 0.1215);
      eyelash.scale.set(1.24, 0.82, 0.65);
      eyelash.rotation.z = Math.PI * 0.075;
      pHeadGroup.add(eyelash);
      eyelashMeshes.push(eyelash);
      pPrimitiveFaceMeshes.push(eyelash);

      const eyelid = new THREE.Mesh(
        track(
          new THREE.SphereGeometry(
            0.0185,
            12,
            10,
            0,
            Math.PI * 2,
            0,
            Math.PI * 0.52
          )
        ),
        matPatientSkin
      );
      eyelid.scale.set(1.24, 0.88, 0.72);
      eyelid.position.set(side * 0.043, 0.244, 0.115);
      eyelid.rotation.x = -1.15;
      pHeadGroup.add(eyelid);
      eyelidMeshes.push(eyelid);
      pPrimitiveFaceMeshes.push(eyelid);

      const brow = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.0052, 0.029, 6, 8)),
        matPatientHair
      );
      brow.rotation.z = Math.PI / 2 - side * 0.11;
      brow.position.set(side * 0.044, 0.267, 0.116);
      pHeadGroup.add(brow);
      browMeshes.push(brow);
      pPrimitiveFaceMeshes.push(brow);
    });

    // Two-Part Realistic Lips (Sculpted Upper Lip + Articulated Lower Lip)
    const pUpperLip = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.0055, 0.032, 6, 10)),
      matPatientLips
    );
    pUpperLip.rotation.z = Math.PI / 2;
    pUpperLip.scale.set(0.95, 1.0, 0.68);
    pUpperLip.position.set(0, 0.1685, 0.117);
    pHeadGroup.add(pUpperLip);
    pPrimitiveFaceMeshes.push(pUpperLip);

    const pLips = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.0072, 0.028, 6, 10)),
      matPatientLips
    );
    pLips.rotation.z = Math.PI / 2;
    pLips.scale.set(1, 1, 0.68);
    pLips.position.set(0, 0.1605, 0.1165);
    pHeadGroup.add(pLips);
    pPrimitiveFaceMeshes.push(pLips);

    // Base Scalp Hair + Male Sculpted Top Crown + Sideburns
    const pHair = new THREE.Mesh(
      track(
        new THREE.SphereGeometry(0.132, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58)
      ),
      matPatientHair
    );
    pHair.rotation.x = -0.35;
    pHair.position.set(0, 0.232, -0.005);
    pHeadGroup.add(pHair);

    const pHairCrown = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.068, 0.09, 10, 14)),
      matPatientHair
    );
    pHairCrown.scale.set(1.28, 0.62, 1.05);
    pHairCrown.rotation.x = 0.35;
    pHairCrown.position.set(0, 0.325, 0.032);
    pHeadGroup.add(pHairCrown);

    const pSideburns: THREE.Mesh[] = [];
    [-1, 1].forEach((side) => {
      const sb = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.018, 0.065, 0.032)),
        matPatientHair
      );
      sb.position.set(side * 0.11, 0.21, 0.035);
      pHeadGroup.add(sb);
      pSideburns.push(sb);
    });

    // Male Groomed Beard + Chin Taper + Mustache
    const pBeard = new THREE.Mesh(
      track(
        new THREE.SphereGeometry(
          0.114,
          18,
          14,
          -Math.PI * 0.45,
          Math.PI * 0.9,
          Math.PI * 0.54,
          Math.PI * 0.44
        )
      ),
      matPatientHair
    );
    pBeard.scale.set(0.91, 1.06, 0.99);
    pBeard.position.set(0, 0.205, 0.016);
    pBeard.rotation.y = Math.PI / 2;
    pBeard.visible = false;
    pHeadGroup.add(pBeard);

    const pMustache = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.01, 0.044, 6, 8)),
      matPatientHair
    );
    pMustache.rotation.z = Math.PI / 2;
    pMustache.position.set(0, 0.178, 0.12);
    pMustache.visible = false;
    pHeadGroup.add(pMustache);

    // 3D Sculpted Curly Afro Hair (for boy_plane)
    const pAfroHairGroup = new THREE.Group();
    pAfroHairGroup.visible = false;
    const afroCurlGeo = track(new THREE.SphereGeometry(0.044, 10, 8));
    [
      [0, 0.352, 0.012, 1.35],
      [-0.068, 0.34, 0.018, 1.15],
      [0.068, 0.34, 0.018, 1.15],
      [-0.106, 0.296, 0.005, 1.05],
      [0.106, 0.296, 0.005, 1.05],
      [-0.112, 0.245, -0.022, 0.95],
      [0.112, 0.245, -0.022, 0.95],
      [0, 0.335, 0.075, 1.08],
      [-0.062, 0.32, 0.072, 0.98],
      [0.062, 0.32, 0.072, 0.98],
      [0, 0.325, -0.068, 1.25],
      [-0.072, 0.305, -0.065, 1.1],
      [0.072, 0.305, -0.065, 1.1],
      [0, 0.255, -0.105, 1.15],
      [-0.068, 0.235, -0.095, 1.0],
      [0.068, 0.235, -0.095, 1.0],
    ].forEach(([ax, ay, az, sc]) => {
      const puff = new THREE.Mesh(afroCurlGeo, matPatientHair);
      puff.position.set(ax, ay, az);
      puff.scale.setScalar(sc);
      pAfroHairGroup.add(puff);
    });
    pHeadGroup.add(pAfroHairGroup);

    // 3D Sculpted Dense Curly Boy Hair Crown (exact 360-degree silhouette matching all 4 turnaround views)
    const pCurlyBoyHairGroup = new THREE.Group();
    pCurlyBoyHairGroup.visible = false;
    const curlyCoilGeo = track(new THREE.SphereGeometry(0.036, 9, 7));
    const curlyBoyCoords: [number, number, number, number, boolean][] = [
      // Top crown volume (fluffy rounded curls)
      [0, 0.352, 0.01, 1.32, false],
      [-0.056, 0.348, 0.026, 1.15, true],
      [0.056, 0.348, 0.026, 1.15, false],
      [-0.095, 0.324, 0.012, 1.05, false],
      [0.095, 0.324, 0.012, 1.05, true],
      [0, 0.346, -0.052, 1.28, true],
      [-0.062, 0.336, -0.046, 1.12, false],
      [0.062, 0.336, -0.046, 1.12, true],
      // Front forehead hairline curls (organic wavy fringe leaving brow clearly visible)
      [-0.072, 0.312, 0.078, 0.94, true],
      [-0.036, 0.325, 0.092, 0.98, false],
      [0.004, 0.328, 0.095, 1.02, true],
      [0.042, 0.322, 0.09, 0.96, false],
      [0.076, 0.308, 0.074, 0.92, true],
      // Left & right temple curls framing upper ears cleanly
      [-0.108, 0.286, 0.048, 0.88, false],
      [0.108, 0.286, 0.048, 0.88, true],
      [-0.118, 0.264, -0.004, 0.92, true],
      [0.118, 0.264, -0.004, 0.92, false],
      [-0.112, 0.228, -0.048, 0.88, false],
      [0.112, 0.228, -0.048, 0.88, true],
      // Back upper, mid, and lower nape curls (exact rounded profile from Views 2, 3, and 4)
      [0, 0.315, -0.102, 1.24, false],
      [-0.065, 0.302, -0.096, 1.12, true],
      [0.065, 0.302, -0.096, 1.12, false],
      [-0.102, 0.278, -0.062, 1.02, true],
      [0.102, 0.278, -0.062, 1.02, false],
      [0, 0.262, -0.122, 1.22, true],
      [-0.064, 0.252, -0.112, 1.08, false],
      [0.064, 0.252, -0.112, 1.08, true],
      [0, 0.205, -0.12, 1.14, false],
      [-0.056, 0.2, -0.108, 1.0, true],
      [0.056, 0.2, -0.108, 1.0, false],
      [-0.088, 0.186, -0.076, 0.86, false],
      [0.088, 0.186, -0.076, 0.86, true],
      [0, 0.156, -0.102, 0.95, true],
      [-0.046, 0.158, -0.092, 0.84, false],
      [0.046, 0.158, -0.092, 0.84, true],
    ];
    curlyBoyCoords.forEach(([cx, cy, cz, sc, useAlt]) => {
      const curl = new THREE.Mesh(
        curlyCoilGeo,
        useAlt ? matPatientHairSecondary : matPatientHair
      );
      curl.position.set(cx, cy, cz);
      curl.scale.setScalar(sc);
      pCurlyBoyHairGroup.add(curl);
    });
    pHeadGroup.add(pCurlyBoyHairGroup);

    // 3D Sculpted Boy Fringe Hair Locks (for messy dark & blonde boys)
    const pBoyFringeGroup = new THREE.Group();
    pBoyFringeGroup.visible = false;
    [
      [-0.056, 0.298, 0.092, 0.32, 0.42, 0.024, 0.055],
      [-0.016, 0.308, 0.102, 0.28, 0.14, 0.025, 0.06],
      [0.026, 0.305, 0.1, 0.28, -0.18, 0.024, 0.058],
      [0.064, 0.292, 0.088, 0.32, -0.45, 0.022, 0.052],
    ].forEach(([fx, fy, fz, rx, rz, rad, len]) => {
      const lock = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(rad, len, 6, 10)),
        matPatientHair
      );
      lock.position.set(fx, fy, fz);
      lock.rotation.set(rx, 0, rz);
      pBoyFringeGroup.add(lock);
    });
    pHeadGroup.add(pBoyFringeGroup);

    // 3D Rectangular Black Eyeglasses (for man_glasses)
    const pGlassesRectGroup = new THREE.Group();
    pGlassesRectGroup.visible = false;
    [-1, 1].forEach((side) => {
      const topBar = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.052, 0.0055, 0.006)),
        matGlassesRectFrame
      );
      topBar.position.set(side * 0.044, 0.259, 0.132);
      pGlassesRectGroup.add(topBar);
      const botBar = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.048, 0.0048, 0.006)),
        matGlassesRectFrame
      );
      botBar.position.set(side * 0.044, 0.226, 0.132);
      pGlassesRectGroup.add(botBar);
      [-1, 1].forEach((es) => {
        const vBar = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.005, 0.036, 0.006)),
          matGlassesRectFrame
        );
        vBar.position.set(side * 0.044 + es * 0.024, 0.242, 0.132);
        pGlassesRectGroup.add(vBar);
      });
      const lens = new THREE.Mesh(
        track(new THREE.PlaneGeometry(0.045, 0.03)),
        matGlassesLens
      );
      lens.position.set(side * 0.044, 0.242, 0.131);
      pGlassesRectGroup.add(lens);
      const temple = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.0045, 0.005, 0.125)),
        matGlassesRectFrame
      );
      temple.position.set(side * 0.088, 0.248, 0.072);
      temple.rotation.y = side * -0.22;
      pGlassesRectGroup.add(temple);
    });
    const rectBridge = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.036, 0.005, 0.006)),
      matGlassesRectFrame
    );
    rectBridge.position.set(0, 0.252, 0.133);
    pGlassesRectGroup.add(rectBridge);
    pHeadGroup.add(pGlassesRectGroup);

    // 3D Round Navy Eyeglasses (for boy_glasses)
    const pGlassesRoundGroup = new THREE.Group();
    pGlassesRoundGroup.visible = false;
    [-1, 1].forEach((side) => {
      const rim = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.025, 0.0038, 8, 20)),
        matGlassesRoundFrame
      );
      rim.position.set(side * 0.044, 0.242, 0.134);
      pGlassesRoundGroup.add(rim);
      const lens = new THREE.Mesh(
        track(new THREE.CircleGeometry(0.0235, 16)),
        matGlassesLens
      );
      lens.position.set(side * 0.044, 0.242, 0.133);
      pGlassesRoundGroup.add(lens);
      const temple = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.0042, 0.0045, 0.122)),
        matGlassesRoundFrame
      );
      temple.position.set(side * 0.088, 0.244, 0.072);
      temple.rotation.y = side * -0.22;
      pGlassesRoundGroup.add(temple);
    });
    const roundBridge = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.036, 0.0045, 0.0055)),
      matGlassesRoundFrame
    );
    roundBridge.position.set(0, 0.246, 0.135);
    pGlassesRoundGroup.add(roundBridge);
    pHeadGroup.add(pGlassesRoundGroup);

    // Female Layered Long Hair
    const pBangL = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.035, 0.095, 8, 12)),
      matPatientHair
    );
    pBangL.position.set(-0.065, 0.285, 0.072);
    pBangL.rotation.set(0.28, 0, 0.62);
    pBangL.visible = false;
    pHeadGroup.add(pBangL);

    const pBangR = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.035, 0.095, 8, 12)),
      matPatientHair
    );
    pBangR.position.set(0.065, 0.285, 0.072);
    pBangR.rotation.set(0.28, 0, -0.62);
    pBangR.visible = false;
    pHeadGroup.add(pBangR);

    const pHairBand = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.126, 0.011, 8, 24)),
      matPatientAccent
    );
    pHairBand.rotation.x = Math.PI / 2 - 0.36;
    pHairBand.position.set(0, 0.255, 0.012);
    pHairBand.visible = false;
    pHeadGroup.add(pHairBand);

    const pLongHairBack = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.12, 0.25, 12, 18)),
      matPatientHair
    );
    pLongHairBack.scale.set(1.1, 1, 0.56);
    pLongHairBack.position.set(0, 0.095, -0.072);
    pLongHairBack.visible = false;
    pHeadGroup.add(pLongHairBack);

    const pHairSideL = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.038, 0.2, 10, 12)),
      matPatientHair
    );
    pHairSideL.position.set(-0.102, 0.12, -0.01);
    pHairSideL.visible = false;
    pHeadGroup.add(pHairSideL);

    const pHairSideR = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.038, 0.2, 10, 12)),
      matPatientHair
    );
    pHairSideR.position.set(0.102, 0.12, -0.01);
    pHairSideR.visible = false;
    pHeadGroup.add(pHairSideR);

    // Female Layered Draped Hijab
    const pHijabUnderscarf = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.118, 0.016, 10, 24)),
      matPatientHijabTrim
    );
    pHijabUnderscarf.rotation.x = 0.18;
    pHijabUnderscarf.position.set(0, 0.235, 0.025);
    pHijabUnderscarf.visible = false;
    pHeadGroup.add(pHijabUnderscarf);

    const pHijabCap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.14, 24, 20)),
      matPatientHijab
    );
    pHijabCap.scale.set(0.96, 1.1, 1.03);
    pHijabCap.position.set(0, 0.224, -0.016);
    pHijabCap.visible = false;
    pHeadGroup.add(pHijabCap);

    const pHijabDrape = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.098, 0.175, 0.25, 22)),
      matPatientHijab
    );
    pHijabDrape.scale.set(1.06, 1, 0.88);
    pHijabDrape.position.set(0, 0.035, -0.005);
    pHijabDrape.visible = false;
    pHeadGroup.add(pHijabDrape);

    const pHijabFold = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.11, 0.022, 10, 20)),
      matPatientHijab
    );
    pHijabFold.rotation.x = Math.PI / 2 + 0.18;
    pHijabFold.position.set(0, 0.09, 0.025);
    pHijabFold.visible = false;
    pHeadGroup.add(pHijabFold);

    // Woman Neat Low Chignon Bun (professional bun + satin hair tie)
    const pWomanBunGroup = new THREE.Group();
    pWomanBunGroup.visible = false;
    const womanBunBack = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.068, 16, 14)),
      matPatientHair
    );
    womanBunBack.scale.set(1.06, 0.94, 0.85);
    womanBunBack.position.set(0, 0.175, -0.142);
    pWomanBunGroup.add(womanBunBack);
    const womanBunTie = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.056, 0.011, 8, 18)),
      matPatientHairAccessory
    );
    womanBunTie.position.set(0, 0.178, -0.116);
    pWomanBunGroup.add(womanBunTie);
    pHeadGroup.add(pWomanBunGroup);

    // Girl Twin Pigtails with Pastel Satin Scrunchies
    const pGirlPigtailsGroup = new THREE.Group();
    pGirlPigtailsGroup.visible = false;
    [-1, 1].forEach((side) => {
      const scrunchie = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.025, 0.011, 8, 16)),
        matPatientHairAccessory
      );
      scrunchie.position.set(side * 0.132, 0.258, -0.025);
      scrunchie.rotation.y = side * 0.95;
      pGirlPigtailsGroup.add(scrunchie);

      const tail = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.036, 0.115, 8, 12)),
        matPatientHair
      );
      tail.position.set(side * 0.158, 0.195, -0.036);
      tail.rotation.z = side * 0.26;
      pGirlPigtailsGroup.add(tail);

      const tip = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.032, 10, 8)),
        matPatientHair
      );
      tip.position.set(side * 0.174, 0.128, -0.036);
      pGirlPigtailsGroup.add(tip);
    });
    pHeadGroup.add(pGirlPigtailsGroup);

    // Girl Pastel Enamel Side Hairclip (for bob hairstyle)
    const pGirlClipMesh = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.0085, 0.028, 6, 8)),
      matPatientHairAccessory
    );
    pGirlClipMesh.position.set(0.088, 0.278, 0.072);
    pGirlClipMesh.rotation.set(0.25, -0.5, -0.82);
    pGirlClipMesh.visible = false;
    pHeadGroup.add(pGirlClipMesh);

    pSpinePivot.add(pHeadGroup);

    // 2-Bone Articulated Arms (Shoulder Pivot -> UpperArm -> Elbow Pivot -> Forearm -> Wrist -> Multi-Finger Hand)
    const shoulderPivots: THREE.Group[] = [];
    const elbowPivots: THREE.Group[] = [];
    const wristPivots: THREE.Group[] = [];
    const pSleeveCuffs: THREE.Mesh[] = [];
    const pElbowCaps: THREE.Mesh[] = [];
    const pForearms: THREE.Mesh[] = [];
    [1, -1].forEach((side) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.245, 0.39, 0);

      const shoulderCap = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.064, 16, 14)),
        matPatientTopSolid
      );
      shoulderPivot.add(shoulderCap);

      const upperArm = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.047, 0.2, 12, 16)),
        matPatientSleeve
      );
      upperArm.position.set(0, -0.14, 0);
      upperArm.castShadow = true;
      shoulderPivot.add(upperArm);

      const sleeveCuff = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.051, 0.053, 0.032, 16)),
        matPatientAccent
      );
      sleeveCuff.position.set(0, -0.235, 0);
      shoulderPivot.add(sleeveCuff);
      pSleeveCuffs.push(sleeveCuff);

      // Elbow Joint Pivot
      const elbowPivot = new THREE.Group();
      elbowPivot.position.set(0, -0.275, 0);
      shoulderPivot.add(elbowPivot);

      const elbowCap = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.044, 12, 10)),
        matPatientSkin
      );
      elbowPivot.add(elbowCap);
      pElbowCaps.push(elbowCap);

      const forearm = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.04, 0.19, 12, 16)),
        matPatientSkin
      );
      forearm.position.set(0, -0.125, 0);
      forearm.castShadow = true;
      elbowPivot.add(forearm);
      pForearms.push(forearm);

      if (side === -1) {
        const watchStrap = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.04, 0.04, 0.022, 14)),
          matPatientBelt
        );
        watchStrap.position.set(0, -0.215, 0);
        elbowPivot.add(watchStrap);
      } else {
        // Hospital Patient Identification Wristband
        const idBand = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.039, 0.039, 0.018, 14)),
          matClinicalWhite
        );
        idBand.position.set(0, -0.215, 0);
        elbowPivot.add(idBand);
      }

      // Wrist + Sculpted Multi-Finger Hand
      const wristPivot = new THREE.Group();
      wristPivot.position.set(0, -0.25, 0);
      elbowPivot.add(wristPivot);

      const palm = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.025, 0.042, 8, 12)),
        matPatientSkin
      );
      palm.scale.set(0.7, 1, 1.18);
      palm.position.set(0, -0.042, 0);
      wristPivot.add(palm);

      const thumb = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.0085, 0.026, 6, 8)),
        matPatientSkin
      );
      thumb.position.set(-side * 0.014, -0.038, 0.028);
      thumb.rotation.x = 0.5;
      wristPivot.add(thumb);

      [-0.018, -0.006, 0.006, 0.018].forEach((fz, fi) => {
        const len = fi === 1 || fi === 2 ? 0.034 : 0.028;
        const finger = new THREE.Mesh(
          track(new THREE.CapsuleGeometry(0.0068, len, 6, 8)),
          matPatientSkin
        );
        finger.position.set(-side * 0.004, -0.078, fz);
        finger.rotation.z = side * 0.14;
        wristPivot.add(finger);
      });

      pSpinePivot.add(shoulderPivot);
      shoulderPivots.push(shoulderPivot);
      elbowPivots.push(elbowPivot);
      wristPivots.push(wristPivot);
    });

    // 3-Bone Articulated Legs (Hip -> Thigh -> Knee -> Shin -> Ankle -> Detailed Two-Tone Sneaker)
    const thighPivots: THREE.Group[] = [];
    const kneePivots: THREE.Group[] = [];
    const anklePivots: THREE.Group[] = [];
    [1, -1].forEach((side) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.108, -0.11, 0);

      const thigh = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.068, 0.32, 12, 18)),
        matPatientBottom
      );
      thigh.position.set(0, -0.21, 0);
      thigh.castShadow = true;
      hipPivot.add(thigh);

      const kneeJoint = new THREE.Group();
      kneeJoint.position.set(0, -0.43, 0);

      const kneeCap = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.063, 14, 12)),
        matPatientBottom
      );
      kneeJoint.add(kneeCap);

      const shin = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.053, 0.33, 12, 18)),
        matPatientBottom
      );
      shin.position.set(0, -0.21, 0);
      shin.castShadow = true;
      kneeJoint.add(shin);

      const ankleHem = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.057, 0.059, 0.03, 16)),
        matPatientBottom
      );
      ankleHem.position.set(0, -0.37, 0);
      kneeJoint.add(ankleHem);

      // Ankle Pivot + Detailed Sneaker
      const anklePivot = new THREE.Group();
      anklePivot.position.set(0, -0.415, 0);
      kneeJoint.add(anklePivot);

      const sockCollar = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.044, 0.046, 0.036, 14)),
        matClinicalWhite
      );
      sockCollar.position.set(0, 0.005, 0);
      anklePivot.add(sockCollar);

      const shoeSole = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.094, 0.026, 0.195)),
        matPatientShoeSole
      );
      shoeSole.position.set(0, -0.036, 0.056);
      anklePivot.add(shoeSole);

      const shoeUpper = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.043, 0.1, 10, 14)),
        matPatientShoeUpper
      );
      shoeUpper.rotation.x = Math.PI / 2;
      shoeUpper.scale.set(1, 1, 0.72);
      shoeUpper.position.set(0, -0.01, 0.054);
      anklePivot.add(shoeUpper);

      const shoeHeelTrim = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.092, 0.034, 0.035)),
        matPatientShoeAccent
      );
      shoeHeelTrim.position.set(0, -0.012, -0.025);
      anklePivot.add(shoeHeelTrim);

      const shoeLaces = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.045, 0.008, 0.055)),
        matClinicalWhite
      );
      shoeLaces.position.set(0, 0.018, 0.068);
      shoeLaces.rotation.x = 0.24;
      anklePivot.add(shoeLaces);

      hipPivot.add(kneeJoint);
      patientLocalBody.add(hipPivot);
      thighPivots.push(hipPivot);
      kneePivots.push(kneeJoint);
      anklePivots.push(anklePivot);
    });

    const leadApronMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.36, 0.32, 0.045)),
      matLeadApron
    );
    leadApronMesh.position.set(0, -0.02, 0.145);
    leadApronMesh.visible = false;
    patientLocalBody.add(leadApronMesh);

    const reqPaperAsset = createRequisitionPaperTexture();
    track(reqPaperAsset.texture);

    const applyPatientAppearance = () => {
      const info = patientAppearanceRef.current;
      patientWorldAnchor.visible = info.hasPatient;
      if (!info.hasPatient) return;
      reqPaperAsset.redraw(
        info.examTitleEn,
        info.postureLabel,
        info.requestedSide,
        info.isUrgent
      );

      const profile = resolvePatientVisualProfile({
        id: info.id,
        gender: info.gender,
        age: info.age,
        isPregnant: info.isPregnant,
      });
      const pTex = getRealisticPatientTextures(profile, texAniso);

      const isFemale = profile.isFemale;
      const isPed = profile.isPediatric;
      const statureScale = isPed
        ? THREE.MathUtils.clamp(0.58 + info.age * 0.02, 0.65, 0.83)
        : isFemale
          ? 0.935
          : 1.0;
      patientScaleRef.current = statureScale;
      patientLocalBody.scale.setScalar(statureScale);

      // Apply high-realism PBR skin, clothing, denim/chino, and hair strand textures
      pPrimitiveFaceMeshes.forEach((m) => {
        m.visible = true;
      });
      matPatientSkin.color.setHex(profile.skinHex);
      matPatientHeadFace.color.setHex(0xffffff);
      matPatientHeadFace.map = pTex.headSkinTex;
      matPatientHeadFace.needsUpdate = true;
      matPatientLips.color.setHex(profile.lipHex);
      matPatientIris.color.setHex(profile.irisHex);

      matPatientTop.color.setHex(0xffffff);
      matPatientTop.map = pTex.torsoTex;
      matPatientTop.needsUpdate = true;
      matPatientTopSolid.color.setHex(0xffffff);
      matPatientTopSolid.map = pTex.torsoSolidTex;
      matPatientTopSolid.needsUpdate = true;
      matPatientSleeve.color.setHex(0xffffff);
      matPatientSleeve.map = pTex.sleeveTex;
      matPatientSleeve.needsUpdate = true;
      matPatientForearmSleeve.color.setHex(0xffffff);
      matPatientForearmSleeve.map = pTex.forearmTex;
      matPatientForearmSleeve.needsUpdate = true;
      matPatientBottom.color.setHex(0xffffff);
      matPatientBottom.map = pTex.pantsTex;
      matPatientBottom.needsUpdate = true;

      matPatientHair.color.setHex(0xffffff);
      matPatientHair.map = pTex.hairTex;
      matPatientHair.needsUpdate = true;
      matPatientHairSecondary.color.setHex(profile.hairSecondaryHex);

      matPatientAccent.color.setHex(profile.accentHex);
      matPatientHijab.color.setHex(profile.hijabHex);
      matPatientHijabTrim.color.setHex(profile.hijabTrimHex);
      matPatientHairAccessory.color.setHex(profile.hairAccessoryHex);
      matPatientBelt.color.setHex(profile.beltHex);
      matPatientShoeUpper.color.setHex(profile.shoeUpperHex);
      matPatientShoeUpper.map = null;
      matPatientShoeUpper.needsUpdate = true;
      matPatientShoeAccent.color.setHex(profile.shoeAccentHex);
      matPatientShoeSole.color.setHex(profile.shoeSoleHex);

      // Anatomical proportions across Men, Women, and Children
      pHeadGroup.scale.setScalar(isPed ? 1.13 : 1.0);
      if (isPed) {
        pChest.scale.set(isFemale ? 0.96 : 1.02, 0.96, 0.8);
        pClavicleBridge.scale.set(0.8, 0.92, 0.72);
        pAbdomen.scale.set(0.92, 0.98, 0.78);
        pPelvis.scale.set(0.96, 1.0, 0.78);
        pNeck.scale.set(0.88, 0.95, 0.88);
        pHead.scale.set(0.98, 1.08, 1.02);
        pJaw.scale.set(0.86, 0.72, 0.88);
        browMeshes.forEach((b) => {
          b.scale.set(0.82, 0.85, 0.85);
        });
        eyelashMeshes.forEach((el) => {
          el.scale.set(1.26, 0.9, 0.72);
        });
        shoulderPivots.forEach((arm, idx) => {
          arm.position.x = (idx === 0 ? 1 : -1) * 0.218;
          arm.scale.set(0.92, 0.96, 0.92);
        });
        thighPivots.forEach((hip, idx) => {
          hip.position.x = (idx === 0 ? 1 : -1) * 0.102;
          hip.scale.set(0.95, 0.96, 0.95);
        });
      } else if (isFemale) {
        pChest.scale.set(0.94, 0.95, 0.77);
        pClavicleBridge.scale.set(0.74, 0.88, 0.68);
        pAbdomen.scale.set(0.82, 1.0, 0.69);
        pPelvis.scale.set(1.14, 1.07, 0.83);
        pNeck.scale.set(0.82, 1.02, 0.82);
        pHead.scale.set(0.89, 1.05, 0.95);
        pJaw.scale.set(0.8, 0.72, 0.86);
        browMeshes.forEach((b) => {
          b.scale.set(0.8, 0.85, 0.85);
        });
        eyelashMeshes.forEach((el) => {
          el.scale.set(1.28, 0.92, 0.76);
        });
        shoulderPivots.forEach((arm, idx) => {
          arm.position.x = (idx === 0 ? 1 : -1) * 0.208;
          arm.scale.set(0.86, 0.96, 0.86);
        });
        thighPivots.forEach((hip, idx) => {
          hip.position.x = (idx === 0 ? 1 : -1) * 0.114;
          hip.scale.set(0.95, 0.97, 0.95);
        });
      } else {
        pChest.scale.set(1.22, 1.02, 0.83);
        pClavicleBridge.scale.set(0.9, 1.02, 0.75);
        pAbdomen.scale.set(1.1, 1.0, 0.8);
        pPelvis.scale.set(0.97, 1.02, 0.77);
        pNeck.scale.set(1.05, 1.0, 1.05);
        pHead.scale.set(0.95, 1.08, 0.99);
        pJaw.scale.set(0.92, 0.78, 0.92);
        browMeshes.forEach((b) => {
          b.scale.set(1.18, 1.06, 1.08);
        });
        eyelashMeshes.forEach((el) => {
          el.scale.set(1.18, 0.74, 0.58);
        });
        shoulderPivots.forEach((arm, idx) => {
          arm.position.x = (idx === 0 ? 1 : -1) * 0.264;
          arm.scale.set(1.04, 1.02, 1.04);
        });
        thighPivots.forEach((hip, idx) => {
          hip.position.x = (idx === 0 ? 1 : -1) * 0.105;
          hip.scale.set(1.02, 1.02, 1.02);
        });
      }

      // Garment silhouettes & sleeves
      pTunicSkirt.visible = profile.hasTunicSkirt;
      pHoodieGroup.visible = profile.hasHood;
      pCrewNeckRing.visible = profile.hasCrewNeckRib;
      pCollarMeshes.forEach((c) => {
        c.visible = profile.hasTailoredCollar;
      });
      // Garment front pockets & plackets are crisply rendered in torsoTex
      pPlacket.visible = false;
      pChestButtons.forEach((b) => {
        b.visible = false;
      });
      chestPocket.visible = false;
      pocketPen.visible = false;

      pElbowCaps.forEach((m) => {
        m.material = profile.hasLongSleeves
          ? matPatientForearmSleeve
          : matPatientSkin;
      });
      pForearms.forEach((m) => {
        m.material = profile.hasLongSleeves
          ? matPatientForearmSleeve
          : matPatientSkin;
      });
      pSleeveCuffs.forEach((c) => {
        c.visible = !profile.hasLongSleeves;
      });

      // Reset all hairstyle, facial hair & accessory meshes
      pHair.visible = false;
      pHairCrown.visible = false;
      pAfroHairGroup.visible = false;
      pCurlyBoyHairGroup.visible = false;
      pBoyFringeGroup.visible = false;
      pBangL.visible = false;
      pBangR.visible = false;
      pHairBand.visible = false;
      pLongHairBack.visible = false;
      pHairSideL.visible = false;
      pHairSideR.visible = false;
      pHijabCap.visible = false;
      pHijabUnderscarf.visible = false;
      pHijabDrape.visible = false;
      pHijabFold.visible = false;
      pWomanBunGroup.visible = false;
      pGirlPigtailsGroup.visible = false;
      pGirlClipMesh.visible = false;
      pSideburns.forEach((sb) => {
        sb.visible = false;
        sb.material = matPatientHair;
      });

      switch (profile.hairStyle) {
        case 'man_side_part':
          pHair.visible = true;
          pHairCrown.visible = true;
          pSideburns.forEach((sb) => {
            sb.visible = true;
          });
          break;
        case 'man_textured_short':
          pHair.visible = true;
          pBoyFringeGroup.visible = true;
          pSideburns.forEach((sb) => {
            sb.visible = true;
          });
          break;
        case 'man_senior_silver':
          pHair.visible = true;
          pSideburns.forEach((sb) => {
            sb.visible = true;
            sb.material = matPatientHairSecondary;
          });
          break;
        case 'woman_hijab':
          pHijabCap.visible = true;
          pHijabUnderscarf.visible = true;
          pHijabDrape.visible = true;
          pHijabFold.visible = true;
          break;
        case 'woman_long_layered':
          pHair.visible = true;
          pBangL.visible = true;
          pBangR.visible = true;
          pLongHairBack.visible = true;
          pHairSideL.visible = true;
          pHairSideR.visible = true;
          break;
        case 'woman_low_bun':
          pHair.visible = true;
          pBangL.visible = true;
          pBangR.visible = true;
          pWomanBunGroup.visible = true;
          break;
        case 'boy_swept_fringe':
          pHair.visible = true;
          pBoyFringeGroup.visible = true;
          break;
        case 'boy_soft_curls':
          pHair.visible = true;
          pCurlyBoyHairGroup.visible = true;
          break;
        case 'girl_pigtails':
          pHair.visible = true;
          pBangL.visible = true;
          pBangR.visible = true;
          pGirlPigtailsGroup.visible = true;
          break;
        case 'girl_clip_bob':
          pHair.visible = true;
          pBangL.visible = true;
          pBangR.visible = true;
          pHairSideL.visible = true;
          pHairSideR.visible = true;
          pGirlClipMesh.visible = true;
          break;
      }

      pBeard.visible = profile.hasBeard;
      pMustache.visible = profile.hasMustache;
      pGlassesRectGroup.visible =
        profile.hasGlasses && profile.glassesStyle === 'rect';
      pGlassesRoundGroup.visible =
        profile.hasGlasses && profile.glassesStyle === 'round';
      earringMeshes.forEach((er) => {
        er.visible = profile.hasEarrings;
      });

      pPregnantBelly.visible = Boolean(info.isPregnant);

      // Expose bare abdomen & pull shirt above ribcage when lying down for Ultrasound exams
      const exposeBelly = Boolean(info.isUltrasound);
      pAbdomen.material = exposeBelly ? matPatientSkin : matPatientTopSolid;
      pPregnantBelly.material = exposeBelly ? matPatientSkin : matPatientTopSolid;
      pShirtRolledHem.visible = exposeBelly;
      pUsLowerDrape.visible = exposeBelly;
      pNavel.visible = exposeBelly;
      pBelt.visible = !exposeBelly && profile.hasBelt;
      pBeltBuckle.visible = !exposeBelly && profile.hasBelt;

      if (exposeBelly) {
        // Pull shirt hem cleanly up onto the upper ribcage to uncover the abdomen
        pTunicSkirt.visible = false;
        pChest.position.y = 0.072;
        pChest.scale.y = 0.62;
        pPlacket.position.y = 0.068;
        pPlacket.scale.y = 0.56;
        pShirtRolledHem.scale.set(
          isFemale ? 0.9 : 1.04,
          1,
          isFemale ? 0.94 : 1.0
        );
        // Slightly darken skin tone for subtle anatomical navel dimple
        matNavelShade.color.copy(matPatientSkin.color).multiplyScalar(0.76);
        const bellyFrontZ = info.isPregnant ? 0.222 : isFemale ? 0.098 : 0.112;
        pNavel.position.set(0, info.isPregnant ? 0.058 : 0.052, bellyFrontZ);
        pUsGelGroup.position.set(
          0,
          info.isPregnant ? 0.072 : 0.065,
          bellyFrontZ + 0.005
        );
      } else {
        pChest.position.y = 0;
        pPlacket.position.y = -0.01;
        pPlacket.scale.y = 1;
        pUsGelGroup.visible = false;
      }
    };

    applyPatientAppearanceRef.current = applyPatientAppearance;
    applyPatientAppearance();

    // Fallback clickable body meshes so tapping anywhere else on the patient opens Posture Menu
    [pHead, pChest, pAbdomen, pPregnantBelly, pPelvis, pTunicSkirt].forEach((mesh) => {
      mesh.layers.enable(1);
      mesh.userData.action = {type: 'PATIENT_BODY'} satisfies SceneTargetAction;
      interactiveMeshes.push(mesh);
    });
    thighPivots.forEach((hipPivot) => {
      hipPivot.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.layers.enable(1);
          obj.userData.action = {
            type: 'PATIENT_BODY',
          } satisfies SceneTargetAction;
          interactiveMeshes.push(obj);
        }
      });
    });
    shoulderPivots.forEach((sPivot) => {
      sPivot.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.layers.enable(1);
          obj.userData.action = {
            type: 'PATIENT_BODY',
          } satisfies SceneTargetAction;
          interactiveMeshes.push(obj);
        }
      });
    });

    // Realistic clickable exam requisition paper held in the patient's right hand (wristPivots[1])
    const requisitionPaperGroup = new THREE.Group();
    requisitionPaperGroup.position.set(-0.024, -0.072, 0.056);
    requisitionPaperGroup.rotation.set(-0.34, -0.22, 0.14);

    const matReqPaperBody = track(
      new THREE.MeshStandardMaterial({
        color: 0xfcfbf6,
        roughness: 0.72,
        metalness: 0.02,
      })
    );
    const matReqPaperPrint = track(
      new THREE.MeshStandardMaterial({
        map: reqPaperAsset.texture,
        roughness: 0.68,
        metalness: 0.02,
      })
    );
    const matReqClipAccent = track(
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0369a1,
        emissiveIntensity: 0.25,
        roughness: 0.35,
      })
    );

    const paperBacking = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.155, 0.205, 0.005)),
      matReqPaperBody
    );
    paperBacking.castShadow = true;
    paperBacking.layers.enable(1);
    paperBacking.userData.action = {
      type: 'PATIENT_REQUISITION',
    } satisfies SceneTargetAction;
    requisitionPaperGroup.add(paperBacking);
    interactiveMeshes.push(paperBacking);

    const paperFrontPrint = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.15, 0.198)),
      matReqPaperPrint
    );
    paperFrontPrint.position.z = 0.0032;
    paperFrontPrint.layers.enable(1);
    paperFrontPrint.userData.action = {
      type: 'PATIENT_REQUISITION',
    } satisfies SceneTargetAction;
    requisitionPaperGroup.add(paperFrontPrint);
    interactiveMeshes.push(paperFrontPrint);

    const paperBackPrint = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.15, 0.198)),
      matReqPaperPrint
    );
    paperBackPrint.position.z = -0.0032;
    paperBackPrint.rotation.y = Math.PI;
    paperBackPrint.layers.enable(1);
    paperBackPrint.userData.action = {
      type: 'PATIENT_REQUISITION',
    } satisfies SceneTargetAction;
    requisitionPaperGroup.add(paperBackPrint);
    interactiveMeshes.push(paperBackPrint);

    const paperHeaderBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.068, 0.016, 0.012)),
      matReqClipAccent
    );
    paperHeaderBar.position.set(0, 0.104, 0);
    paperHeaderBar.layers.enable(1);
    paperHeaderBar.userData.action = {
      type: 'PATIENT_REQUISITION',
    } satisfies SceneTargetAction;
    requisitionPaperGroup.add(paperHeaderBar);
    interactiveMeshes.push(paperHeaderBar);

    const paperHitbox = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.32, 0.36, 0.24)),
      track(new THREE.MeshBasicMaterial({visible: false}))
    );
    paperHitbox.layers.set(1);
    paperHitbox.userData.action = {
      type: 'PATIENT_REQUISITION',
    } satisfies SceneTargetAction;
    requisitionPaperGroup.add(paperHitbox);
    interactiveMeshes.push(paperHitbox);

    wristPivots[1]?.add(requisitionPaperGroup);

    // Clickable Patient Anatomical Regions (26 Regions + Left/Right Bilateral Support)
    const hotspotRings: {region: BodyRegion; side: BodySide; mesh: THREE.Mesh}[] = [];
    const registerRegionHitMesh = (
      parent: THREE.Object3D,
      region: BodyRegion,
      side: BodySide,
      radius: number,
      pos: [number, number, number],
      ringPositions: [number, number, number][]
    ) => {
      const hitMesh = new THREE.Mesh(
        track(new THREE.SphereGeometry(radius, 12, 10)),
        track(new THREE.MeshBasicMaterial({visible: false}))
      );
      hitMesh.position.set(pos[0], pos[1], pos[2]);
      hitMesh.layers.set(1);
      hitMesh.userData.action = {
        type: 'REGION',
        region,
        side,
      } satisfies SceneTargetAction;
      parent.add(hitMesh);
      interactiveMeshes.push(hitMesh);

      ringPositions.forEach(([rx, ry, rz]) => {
        const ring = new THREE.Mesh(
          track(new THREE.RingGeometry(radius * 0.62, radius * 0.85, 24)),
          track(matHighlightGlow.clone())
        );
        ring.position.set(rx, ry, rz);
        parent.add(ring);
        hotspotRings.push({region, side, mesh: ring});
      });
    };

    // Head, Face, Nose & Neck Zones (on pHeadGroup)
    registerRegionHitMesh(
      pHeadGroup,
      'head',
      'NONE',
      0.135,
      [0, 0.25, -0.02],
      [[0, 0.26, -0.15]]
    );
    registerRegionHitMesh(
      pHeadGroup,
      'facial_bones',
      'NONE',
      0.075,
      [0, 0.175, 0.1],
      [[0, 0.175, 0.15]]
    );
    registerRegionHitMesh(
      pHeadGroup,
      'nasal_bones',
      'NONE',
      0.055,
      [0, 0.215, 0.145],
      [[0, 0.215, 0.165]]
    );
    registerRegionHitMesh(
      pHeadGroup,
      'soft_tissue_neck',
      'NONE',
      0.068,
      [0, 0.055, 0.055],
      [[0, 0.055, 0.095]]
    );
    registerRegionHitMesh(
      pHeadGroup,
      'cervical',
      'NONE',
      0.082,
      [0, 0.055, -0.04],
      [[0, 0.055, -0.10]]
    );

    // Midline Spine, Thorax, Abdomen & Pelvis/Sacrum
    registerRegionHitMesh(
      pSpinePivot,
      'chest',
      'NONE',
      0.155,
      [0, 0.30, 0.07],
      [[0, 0.30, 0.165]]
    );
    registerRegionHitMesh(
      pSpinePivot,
      'thoracic',
      'NONE',
      0.13,
      [0, 0.30, -0.095],
      [[0, 0.30, -0.165]]
    );
    registerRegionHitMesh(
      pSpinePivot,
      'abdomen',
      'NONE',
      0.135,
      [0, 0.08, 0.07],
      [[0, 0.08, 0.155]]
    );
    registerRegionHitMesh(
      pSpinePivot,
      'lumbar',
      'NONE',
      0.125,
      [0, 0.08, -0.09],
      [[0, 0.08, -0.155]]
    );
    registerRegionHitMesh(
      patientLocalBody,
      'pelvis',
      'NONE',
      0.135,
      [0, -0.09, 0.04],
      [[0, -0.09, 0.165]]
    );
    registerRegionHitMesh(
      patientLocalBody,
      'sacrum_coccyx',
      'NONE',
      0.115,
      [0, -0.10, -0.10],
      [[0, -0.10, -0.165]]
    );

    // Bilateral Trunk Zones: Ribs & Clavicle (idx 0 = +X = Patient LEFT, idx 1 = -X = Patient RIGHT)
    [0, 1].forEach((idx) => {
      const side: BodySide = idx === 0 ? 'LEFT' : 'RIGHT';
      const sign = idx === 0 ? 1 : -1;
      registerRegionHitMesh(
        pChestGroup,
        'clavicle',
        side,
        0.078,
        [sign * 0.115, 0.125, 0.06],
        [[sign * 0.115, 0.125, 0.145]]
      );
      registerRegionHitMesh(
        pChestGroup,
        'ribs',
        side,
        0.105,
        [sign * 0.14, -0.01, 0.045],
        [[sign * 0.14, -0.01, 0.155]]
      );
    });

    // Bilateral Upper Limbs: Shoulder -> Humerus -> Elbow -> Forearm -> Wrist -> Hand
    [0, 1].forEach((idx) => {
      const side: BodySide = idx === 0 ? 'LEFT' : 'RIGHT';
      const shoulder = shoulderPivots[idx];
      const elbow = elbowPivots[idx];
      const wrist = wristPivots[idx];
      registerRegionHitMesh(shoulder, 'shoulder', side, 0.105, [0, 0, 0], [
        [0, 0, 0.095],
      ]);
      registerRegionHitMesh(shoulder, 'humerus', side, 0.088, [0, -0.14, 0], [
        [0, -0.14, 0.082],
      ]);
      registerRegionHitMesh(elbow, 'elbow', side, 0.084, [0, 0, 0], [
        [0, 0, 0.076],
      ]);
      registerRegionHitMesh(elbow, 'forearm', side, 0.078, [0, -0.125, 0], [
        [0, -0.125, 0.07],
      ]);
      registerRegionHitMesh(wrist, 'wrist', side, 0.068, [0, 0.015, 0], [
        [0, 0.015, 0.065],
      ]);
      registerRegionHitMesh(wrist, 'hand', side, 0.095, [0, -0.065, 0], [
        [0, -0.065, 0.07],
      ]);
    });

    // Bilateral Lower Limbs: Hip -> Femur -> Knee -> Tibia/Fibula -> Ankle -> Foot -> Toes
    [0, 1].forEach((idx) => {
      const side: BodySide = idx === 0 ? 'LEFT' : 'RIGHT';
      const hip = thighPivots[idx];
      const knee = kneePivots[idx];
      const ankle = anklePivots[idx];
      registerRegionHitMesh(hip, 'hip', side, 0.10, [0, 0.01, 0], [
        [0, 0.01, 0.115],
      ]);
      registerRegionHitMesh(hip, 'femur', side, 0.095, [0, -0.21, 0], [
        [0, -0.21, 0.098],
      ]);
      registerRegionHitMesh(knee, 'knee', side, 0.098, [0, 0, 0], [
        [0, 0, 0.095],
      ]);
      registerRegionHitMesh(knee, 'tibia_fibula', side, 0.088, [0, -0.21, 0], [
        [0, -0.21, 0.088],
      ]);
      registerRegionHitMesh(ankle, 'ankle', side, 0.078, [0, 0.005, 0], [
        [0, 0.005, 0.082],
      ]);
      registerRegionHitMesh(ankle, 'foot', side, 0.082, [0, -0.02, 0.055], [
        [0, 0.03, 0.055],
      ]);
      registerRegionHitMesh(ankle, 'toes', side, 0.07, [0, -0.025, 0.14], [
        [0, 0.02, 0.14],
      ]);
    });

    // =========================================================================
    // 8. OVERHEAD CEILING X-RAY TUBE CRANE + PRECISION COLLIMATOR + UPGRADES
    // =========================================================================
    const railGroup = new THREE.Group();
    [-0.7, 0.7].forEach((rz) => {
      const rail = new THREE.Mesh(
        track(new THREE.BoxGeometry(5.5, 0.08, 0.09)),
        matChrome
      );
      rail.position.set(0.4, 4.02, rz);
      railGroup.add(rail);

      // End-stop bumpers & ceiling support stanchions
      [-2.32, 3.12].forEach((rx) => {
        const stop = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.08, 0.14, 0.11)),
          matTrim
        );
        stop.position.set(rx, 4.08, rz);
        railGroup.add(stop);
      });
    });
    // Overhead festoon HV power cable carrier loops along ceiling rail
    [-1.4, -0.6, 0.2, 1.0, 1.8].forEach((fx) => {
      const festoonLoop = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.14, 0.015, 8, 14, Math.PI)),
        matBellows
      );
      festoonLoop.rotation.z = Math.PI;
      festoonLoop.position.set(fx, 3.94, -0.74);
      railGroup.add(festoonLoop);
    });
    scene.add(railGroup);

    const gantryCarriage = new THREE.Group();
    const bridgeBar = new THREE.Mesh(
      track(createRoundedSlabGeo(0.34, 0.11, 1.56, 0.04, 0.01)),
      matTrim
    );
    bridgeBar.position.set(0, 3.97, 0);
    gantryCarriage.add(bridgeBar);

    const bridgeTrim = new THREE.Mesh(
      track(createRoundedSlabGeo(0.36, 0.04, 1.48, 0.04, 0.006)),
      matChrome
    );
    bridgeTrim.position.set(0, 3.91, 0);
    gantryCarriage.add(bridgeTrim);

    const tubeAssembly = new THREE.Group();
    // Telescopic chrome inner column + ribbed rubber bellows + dual draped HV cable conduits
    const teleColumn = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.068, 0.082, 2.85, 16)),
      matChrome
    );
    teleColumn.position.set(0, 1.48, 0);
    tubeAssembly.add(teleColumn);

    const upperSleeve = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.115, 0.115, 1.25, 16)),
      matClinicalWhite
    );
    upperSleeve.position.set(0, 2.08, 0);
    tubeAssembly.add(upperSleeve);

    [-0.14, 0.14].forEach((cx) => {
      const hvCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx, 2.45, -0.06),
        new THREE.Vector3(cx * 1.45, 1.78, -0.16),
        new THREE.Vector3(cx * 1.65, 0.98, -0.18),
        new THREE.Vector3(cx * 1.4, 0.22, 0),
      ]);
      const hvVertical = new THREE.Mesh(
        track(new THREE.TubeGeometry(hvCurve, 16, 0.016, 8, false)),
        matBellows
      );
      tubeAssembly.add(hvVertical);
    });

    [0.65, 0.85, 1.05, 1.25].forEach((ry) => {
      const bellowsRing = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.105, 0.105, 0.075, 16)),
        matBellows
      );
      bellowsRing.position.set(0, ry, 0);
      tubeAssembly.add(bellowsRing);
    });

    // Articulated Fork Yoke Bracket holding Tube Head
    const yokeArm = new THREE.Mesh(
      track(createRoundedBoxGeo(0.16, 0.24, 0.34, 0.03, 0.008)),
      matTrim
    );
    yokeArm.position.set(0, 0.26, 0);
    tubeAssembly.add(yokeArm);

    const tubePivot = new THREE.Group();
    const tubeCylinder = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.15, 0.15, 0.5, 22)),
      matClinicalWhite
    );
    tubeCylinder.rotation.z = Math.PI / 2;
    tubeCylinder.castShadow = true;
    tubePivot.add(tubeCylinder);

    // Copper/Bronze Anode Cooling Stator Fins + Dark Vent Louver Collars
    [-0.175, -0.135, 0.135, 0.175].forEach((fx) => {
      const fin = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.162, 0.162, 0.014, 22)),
        matCopperAnode
      );
      fin.rotation.z = Math.PI / 2;
      fin.position.set(fx, 0, 0);
      tubePivot.add(fin);
    });

    // Sculpted Anodized Gunmetal End Caps, Dual Goniometer Angle Dials & HV Boots
    [-0.26, 0.26].forEach((ex) => {
      const cap = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.145, 0.145, 0.065, 22)),
        matTrim
      );
      cap.rotation.z = Math.PI / 2;
      cap.position.set(ex, 0, 0);
      tubePivot.add(cap);

      const gonioDial = new THREE.Mesh(
        track(new THREE.CircleGeometry(0.115, 20)),
        track(
          new THREE.MeshStandardMaterial({
            map: goniometerTex,
            emissiveMap: goniometerTex,
            emissive: new THREE.Color(0xffffff),
            emissiveIntensity: 0.25,
            roughness: 0.35,
          })
        )
      );
      gonioDial.rotation.y = ex > 0 ? Math.PI / 2 : -Math.PI / 2;
      gonioDial.position.set(ex + (ex > 0 ? 0.036 : -0.036), 0, 0);
      tubePivot.add(gonioDial);

      const hvBoot = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.042, 0.052, 0.1, 12)),
        matBellows
      );
      hvBoot.position.set(ex * 0.85, 0.16, 0);
      tubePivot.add(hvBoot);
    });

    // Arched High-Voltage Power Cable Conduit
    const hvBridge = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.21, 0.018, 8, 16, Math.PI)),
      matBellows
    );
    hvBridge.position.set(0, 0.2, 0);
    tubePivot.add(hvBridge);

    // Front Digital Tube-Head LCD Status Readout (SID / kVp / mAs / HU)
    const tubeHudBacking = new THREE.Mesh(
      track(createRoundedBoxGeo(0.29, 0.15, 0.03, 0.016, 0.005)),
      matDarkPad
    );
    tubeHudBacking.position.set(0, 0.01, 0.148);
    tubePivot.add(tubeHudBacking);

    const tubeHudFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.26, 0.125)),
      track(
        new THREE.MeshStandardMaterial({
          map: tubeHeadHudTex,
          emissiveMap: tubeHeadHudTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.82,
        })
      )
    );
    tubeHudFace.position.set(0, 0.01, 0.165);
    tubePivot.add(tubeHudFace);

    // Ergonomic Wrap-Around Handlebar + Rubber Grips + Color-Coded Brake Release Buttons
    [-0.22, 0.22].forEach((hx) => {
      const handleSide = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 10)),
        matChrome
      );
      handleSide.rotation.x = Math.PI / 2;
      handleSide.position.set(hx, -0.09, 0.14);
      tubePivot.add(handleSide);
    });
    const handleFront = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 10)),
      matChrome
    );
    handleFront.rotation.z = Math.PI / 2;
    handleFront.position.set(0, -0.09, 0.25);
    tubePivot.add(handleFront);

    [-0.14, 0.14].forEach((gx) => {
      const rubberGrip = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 10)),
        matDarkPad
      );
      rubberGrip.rotation.z = Math.PI / 2;
      rubberGrip.position.set(gx, -0.09, 0.25);
      tubePivot.add(rubberGrip);
    });
    [
      {bx: -0.055, mat: matVibrantBlue},
      {bx: -0.018, mat: matVibrantEmerald},
      {bx: 0.018, mat: matVibrantAmber},
      {bx: 0.055, mat: matLedStrip},
    ].forEach((btn) => {
      const detBtn = new THREE.Mesh(
        track(createRoundedBoxGeo(0.024, 0.02, 0.024, 0.005, 0.002)),
        btn.mat
      );
      detBtn.position.set(btn.bx, -0.072, 0.25);
      tubePivot.add(detBtn);
    });

    // Multi-Tiered Precision Collimator Housing + X/Y Knobs + Laser Field Window
    const collimatorFlange = new THREE.Mesh(
      track(createRoundedSlabGeo(0.25, 0.04, 0.25, 0.025, 0.006)),
      matChrome
    );
    collimatorFlange.position.set(0, -0.145, 0);
    tubePivot.add(collimatorFlange);

    const collimatorBox = new THREE.Mesh(
      track(createRoundedBoxGeo(0.23, 0.15, 0.23, 0.026, 0.008)),
      matTrim
    );
    collimatorBox.position.set(0, -0.21, 0);
    tubePivot.add(collimatorBox);

    // Front Collimator Field Light Timer Button + Tape Measure Window
    const colLightBtn = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 12)),
      matVibrantAmber
    );
    colLightBtn.rotation.x = Math.PI / 2;
    colLightBtn.position.set(0, -0.2, 0.12);
    tubePivot.add(colLightBtn);

    const collimatorRing = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.1, 0.12, 0.04, 18)),
      matDarkPad
    );
    collimatorRing.position.set(0, -0.295, 0);
    tubePivot.add(collimatorRing);

    const colLaserWindow = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.088, 18)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
        })
      )
    );
    colLaserWindow.rotation.x = Math.PI / 2;
    colLaserWindow.position.set(0, -0.316, 0);
    tubePivot.add(colLaserWindow);

    [-0.13, 0.13].forEach((kx, idx) => {
      const colKnob = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 14)),
        matChrome
      );
      colKnob.rotation.z = Math.PI / 2;
      colKnob.position.set(kx, -0.21, 0.05);
      tubePivot.add(colKnob);

      const colKnobCap = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.016, 0.016, 0.046, 12)),
        idx === 0 ? matVibrantBlue : matVibrantAmber
      );
      colKnobCap.rotation.z = Math.PI / 2;
      colKnobCap.position.set(kx, -0.21, 0.05);
      tubePivot.add(colKnobCap);
    });

    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.15,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const beamCone = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.34, 0.92, 24, 1, true)),
      beamMat
    );
    beamCone.position.set(0, -0.74, 0);
    tubePivot.add(beamCone);

    tubeAssembly.add(tubePivot);
    tubeAssembly.position.set(0, 1.92, 0);
    gantryCarriage.add(tubeAssembly);
    scene.add(gantryCarriage);

    // Collimator Rectangular Light Field + Laser CR Crosshair + True Anatomical Target Marker
    const xrayLightFieldTex = track(createCollimatorLightFieldTexture());
    xrayLightFieldTex.anisotropy = texAniso;
    const matXrayLightField = track(
      new THREE.MeshBasicMaterial({
        map: xrayLightFieldTex,
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const xrayLightFieldGroup = new THREE.Group();
    const xrayLightPlane = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1, 1)),
      matXrayLightField
    );
    xrayLightFieldGroup.add(xrayLightPlane);
    const xrayDragHitMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.18, 1.18)),
      track(new THREE.MeshBasicMaterial({visible: false, side: THREE.DoubleSide}))
    );
    xrayDragHitMesh.position.z = 0.008;
    xrayLightFieldGroup.add(xrayDragHitMesh);
    xrayLightFieldGroup.visible = false;
    scene.add(xrayLightFieldGroup);

    const matXrayTargetMark = track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const xrayTargetCrosshairGroup = new THREE.Group();
    const xrayTargetRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.032, 0.042, 24)),
      matXrayTargetMark
    );
    xrayTargetCrosshairGroup.add(xrayTargetRing);
    const xrayTargetBarH = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.05, 0.007)),
      matXrayTargetMark
    );
    xrayTargetCrosshairGroup.add(xrayTargetBarH);
    const xrayTargetBarV = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.007, 0.05)),
      matXrayTargetMark
    );
    xrayTargetCrosshairGroup.add(xrayTargetBarV);
    xrayTargetCrosshairGroup.visible = false;
    scene.add(xrayTargetCrosshairGroup);

    // Optional CT/MRI & Auto-Processor
    const ctMriGantryGroup = new THREE.Group();
    const outerRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.88, 0.22, 12, 28)),
      matClinicalWhite
    );
    outerRing.rotation.y = Math.PI / 2;
    outerRing.position.set(-0.35, 1.25, 0);
    ctMriGantryGroup.add(outerRing);
    ctMriGantryGroup.visible = false;
    scene.add(ctMriGantryGroup);

    const processorGroup = new THREE.Group();
    const sideDesk = new THREE.Mesh(
      track(createRoundedBoxGeo(0.85, 0.78, 0.55, 0.036, 0.01)),
      matTrim
    );
    sideDesk.position.set(-4.72, 0.39, -3.85);
    processorGroup.add(sideDesk);
    const procUnit = new THREE.Mesh(
      track(createRoundedBoxGeo(0.54, 0.32, 0.42, 0.03, 0.008)),
      matClinicalWhite
    );
    procUnit.position.set(-4.72, 0.94, -3.85);
    processorGroup.add(procUnit);
    processorGroup.visible = false;
    scene.add(processorGroup);

    // =========================================================================
    // 8B. VISIBLE WAITING ROOM PATIENTS (STANDING BY DOOR + SEATED ON BENCHES)
    // =========================================================================
    interface WaitingRig {
      root: THREE.Group;
      spinePivot: THREE.Group;
      chest: THREE.Mesh;
      pelvis: THREE.Mesh;
      headGroup: THREE.Group;
      eyelids: THREE.Mesh[];
      shoulderPivots: THREE.Group[];
      elbowPivots: THREE.Group[];
      legPivots: THREE.Group[];
      phoneMesh: THREE.Mesh;
      hairScalp: THREE.Mesh;
      hairCrown: THREE.Mesh;
      beard: THREE.Mesh;
      hijab: THREE.Mesh;
      hijabDrape: THREE.Mesh;
      longHair: THREE.Mesh;
      womanBun: THREE.Group;
      girlPigtails: THREE.Group;
      boyFringe: THREE.Group;
      tunic: THREE.Mesh;
      matSkin: THREE.MeshPhysicalMaterial;
      matHeadFace: THREE.MeshPhysicalMaterial;
      matTop: THREE.MeshPhysicalMaterial;
      matTopSolid: THREE.MeshPhysicalMaterial;
      matAccent: THREE.MeshPhysicalMaterial;
      matBot: THREE.MeshPhysicalMaterial;
      matHair: THREE.MeshPhysicalMaterial;
      matHijab: THREE.MeshPhysicalMaterial;
      matHairAccessory: THREE.MeshPhysicalMaterial;
      matSleeve: THREE.MeshPhysicalMaterial;
      matForearmSleeve: THREE.MeshPhysicalMaterial;
      matShoe: THREE.MeshPhysicalMaterial;
      matLips: THREE.MeshPhysicalMaterial;
      forearmMeshes: THREE.Mesh[];
      collarMeshes: THREE.Mesh[];
      primitiveFaceMeshes: THREE.Mesh[];
      afroGroup: THREE.Group;
      curlyBoyHairGroup: THREE.Group;
      glassesRect: THREE.Group;
      glassesRound: THREE.Group;
      hoodMesh: THREE.Mesh;
      baseX: number;
      baseY: number;
      activeBaseY: number;
      baseZ: number;
      seated: boolean;
      hasPhone: boolean;
    }

    // Shared Geometry Pool for Waiting Room Patients (saves GPU buffers on weak devices)
    const waitGeo = {
      pelvis: track(new THREE.CapsuleGeometry(0.14, 0.13, 8, 12)),
      tunic: track(new THREE.CylinderGeometry(0.155, 0.21, 0.26, 14)),
      chest: track(new THREE.CapsuleGeometry(0.16, 0.26, 10, 14)),
      wCollar: track(new THREE.CapsuleGeometry(0.013, 0.1, 4, 6)),
      neck: track(new THREE.CylinderGeometry(0.05, 0.062, 0.12, 14)),
      head: track(new THREE.SphereGeometry(0.122, 18, 16)),
      nose: track(new THREE.CapsuleGeometry(0.01, 0.025, 4, 6)),
      lips: track(new THREE.CapsuleGeometry(0.0072, 0.028, 4, 6)),
      ear: track(new THREE.SphereGeometry(0.022, 8, 6)),
      sclera: track(new THREE.SphereGeometry(0.0155, 10, 8)),
      iris: track(new THREE.SphereGeometry(0.0095, 8, 8)),
      catchlight: track(new THREE.SphereGeometry(0.0022, 6, 6)),
      eyelid: track(
        new THREE.SphereGeometry(
          0.0165,
          8,
          6,
          0,
          Math.PI * 2,
          0,
          Math.PI * 0.52
        )
      ),
      brow: track(new THREE.CapsuleGeometry(0.005, 0.025, 4, 6)),
      hairScalp: track(
        new THREE.SphereGeometry(0.126, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)
      ),
      hairCrown: track(new THREE.CapsuleGeometry(0.062, 0.082, 8, 10)),
      beard: track(
        new THREE.SphereGeometry(
          0.106,
          12,
          8,
          -Math.PI * 0.45,
          Math.PI * 0.9,
          Math.PI * 0.55,
          Math.PI * 0.42
        )
      ),
      hijab: track(new THREE.SphereGeometry(0.135, 16, 12)),
      hijabDrape: track(new THREE.CylinderGeometry(0.095, 0.16, 0.22, 14)),
      longHair: track(new THREE.CapsuleGeometry(0.11, 0.22, 6, 10)),
      bun: track(new THREE.SphereGeometry(0.062, 12, 10)),
      bunTie: track(new THREE.TorusGeometry(0.05, 0.01, 6, 14)),
      pigtail: track(new THREE.CapsuleGeometry(0.032, 0.105, 6, 10)),
      scrunchie: track(new THREE.TorusGeometry(0.022, 0.01, 6, 12)),
      fringeLock: track(new THREE.CapsuleGeometry(0.022, 0.05, 4, 8)),
      uArm: track(new THREE.CapsuleGeometry(0.044, 0.19, 6, 10)),
      fArm: track(new THREE.CapsuleGeometry(0.036, 0.18, 6, 10)),
      hand: track(new THREE.CapsuleGeometry(0.024, 0.038, 4, 8)),
      phone: track(new THREE.BoxGeometry(0.068, 0.01, 0.12)),
      seatedThigh: track(new THREE.CapsuleGeometry(0.062, 0.29, 6, 10)),
      seatedShin: track(new THREE.CapsuleGeometry(0.052, 0.34, 6, 10)),
      seatedSole: track(new THREE.BoxGeometry(0.09, 0.024, 0.18)),
      seatedShoe: track(new THREE.CapsuleGeometry(0.04, 0.09, 6, 10)),
      standThigh: track(new THREE.CapsuleGeometry(0.064, 0.33, 6, 10)),
      standShin: track(new THREE.CapsuleGeometry(0.052, 0.34, 6, 10)),
      standSole: track(new THREE.BoxGeometry(0.09, 0.025, 0.185)),
      standShoe: track(new THREE.CapsuleGeometry(0.042, 0.095, 6, 10)),
    };

    const buildWaitingPatientRig = (
      x: number,
      z: number,
      seated: boolean,
      hasPhone: boolean
    ): WaitingRig => {
      const root = new THREE.Group();
      const baseY = seated ? 0.51 : 0.96;
      root.position.set(x, baseY, z);

      const matSkin = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xdba88a,
          roughness: 0.56,
          sheen: 0.28,
          sheenRoughness: 0.72,
          sheenColor: new THREE.Color(0xf6b89e),
          bumpMap: sharedAnatomyMaps.skinBump,
          bumpScale: 0.002,
        })
      );
      const matHeadFace = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.56,
          sheen: 0.26,
          sheenRoughness: 0.72,
          sheenColor: new THREE.Color(0xf6b89e),
          bumpMap: sharedAnatomyMaps.skinBump,
          bumpScale: 0.0018,
        })
      );
      const matTop = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.84,
          sheen: 0.4,
          sheenRoughness: 0.85,
          bumpMap: sharedAnatomyMaps.fabricBump,
          bumpScale: 0.0036,
        })
      );
      const matTopSolid = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.85,
          sheen: 0.38,
          sheenRoughness: 0.85,
          bumpMap: sharedAnatomyMaps.fabricBump,
          bumpScale: 0.0034,
        })
      );
      const matSleeve = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.85,
          sheen: 0.38,
          sheenRoughness: 0.85,
          bumpMap: sharedAnatomyMaps.fabricBump,
          bumpScale: 0.0034,
        })
      );
      const matForearmSleeve = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.85,
          sheen: 0.38,
          sheenRoughness: 0.85,
          bumpMap: sharedAnatomyMaps.fabricBump,
          bumpScale: 0.0034,
        })
      );
      const matAccent = track(
        new THREE.MeshPhysicalMaterial({
          color: 0x93c5fd,
          roughness: 0.78,
          sheen: 0.3,
          sheenRoughness: 0.82,
        })
      );
      const matBot = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.86,
          sheen: 0.32,
          sheenRoughness: 0.86,
          bumpMap: sharedAnatomyMaps.fabricBump,
          bumpScale: 0.004,
        })
      );
      const matHair = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.46,
          sheen: 0.54,
          sheenRoughness: 0.48,
          bumpMap: sharedAnatomyMaps.hairBump,
          bumpScale: 0.0042,
        })
      );
      const matHijab = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xf8fafc,
          roughness: 0.76,
          sheen: 0.52,
          sheenRoughness: 0.72,
          bumpMap: sharedAnatomyMaps.fabricBump,
          bumpScale: 0.0024,
        })
      );
      const matHairAccessory = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xf2b5bf,
          roughness: 0.46,
          sheen: 0.55,
          sheenRoughness: 0.5,
        })
      );
      const matShoe = track(
        new THREE.MeshPhysicalMaterial({
          color: 0x334155,
          roughness: 0.44,
          clearcoat: 0.14,
          clearcoatRoughness: 0.48,
        })
      );
      const matLips = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xb56862,
          roughness: 0.4,
          clearcoat: 0.22,
          clearcoatRoughness: 0.38,
        })
      );

      const pelvis = new THREE.Mesh(waitGeo.pelvis, matBot);
      pelvis.rotation.z = Math.PI / 2;
      pelvis.scale.set(1, 1.04, 0.78);
      pelvis.position.set(0, -0.02, 0);
      root.add(pelvis);

      const tunic = new THREE.Mesh(waitGeo.tunic, matTopSolid);
      tunic.position.set(0, -0.04, 0);
      tunic.visible = false;
      root.add(tunic);

      const spinePivot = new THREE.Group();
      spinePivot.position.set(0, 0.04, 0);
      root.add(spinePivot);

      const chest = new THREE.Mesh(waitGeo.chest, matTop);
      chest.scale.set(1.14, 1, 0.78);
      chest.position.set(0, 0.19, 0);
      chest.castShadow = !isSoftwareGl;
      spinePivot.add(chest);

      const collarMeshes: THREE.Mesh[] = [];
      [-1, 1].forEach((side) => {
        const wCollar = new THREE.Mesh(waitGeo.wCollar, matAccent);
        wCollar.position.set(side * 0.05, 0.33, 0.105);
        wCollar.rotation.set(0.32, 0, side * -0.45);
        spinePivot.add(wCollar);
        collarMeshes.push(wCollar);
      });

      const hoodMesh = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.095, 10, 8)),
        matSleeve
      );
      hoodMesh.scale.set(1.18, 0.68, 0.65);
      hoodMesh.position.set(0, 0.35, -0.1);
      hoodMesh.visible = false;
      spinePivot.add(hoodMesh);

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.44, 0);

      const neck = new THREE.Mesh(waitGeo.neck, matSkin);
      neck.position.y = 0.04;
      headGroup.add(neck);

      const head = new THREE.Mesh(waitGeo.head, matHeadFace);
      head.scale.set(0.92, 1.06, 0.96);
      head.position.set(0, 0.195, 0.01);
      headGroup.add(head);

      const primitiveFaceMeshes: THREE.Mesh[] = [];

      const nose = new THREE.Mesh(waitGeo.nose, matSkin);
      nose.rotation.x = -0.26;
      nose.position.set(0, 0.188, 0.124);
      headGroup.add(nose);
      primitiveFaceMeshes.push(nose);

      const lips = new THREE.Mesh(waitGeo.lips, matLips);
      lips.rotation.z = Math.PI / 2;
      lips.position.set(0, 0.142, 0.112);
      headGroup.add(lips);
      primitiveFaceMeshes.push(lips);

      const eyelids: THREE.Mesh[] = [];
      [-1, 1].forEach((side) => {
        const ear = new THREE.Mesh(waitGeo.ear, matSkin);
        ear.scale.set(0.45, 1.12, 0.72);
        ear.position.set(side * 0.112, 0.192, 0.005);
        headGroup.add(ear);

        const sclera = new THREE.Mesh(waitGeo.sclera, matPatientEyeWhite);
        sclera.scale.set(1.2, 0.78, 0.6);
        sclera.position.set(side * 0.041, 0.214, 0.11);
        headGroup.add(sclera);
        primitiveFaceMeshes.push(sclera);

        const iris = new THREE.Mesh(waitGeo.iris, matPatientIris);
        iris.position.set(side * 0.041, 0.214, 0.118);
        headGroup.add(iris);
        primitiveFaceMeshes.push(iris);

        const catchlight = new THREE.Mesh(waitGeo.catchlight, matEyeCatchlight);
        catchlight.position.set(side * 0.041 + 0.003, 0.217, 0.126);
        headGroup.add(catchlight);
        primitiveFaceMeshes.push(catchlight);

        const eyelid = new THREE.Mesh(waitGeo.eyelid, matSkin);
        eyelid.scale.set(1.22, 0.88, 0.7);
        eyelid.position.set(side * 0.041, 0.216, 0.111);
        eyelid.rotation.x = -1.15;
        headGroup.add(eyelid);
        eyelids.push(eyelid);
        primitiveFaceMeshes.push(eyelid);

        const brow = new THREE.Mesh(waitGeo.brow, matHair);
        brow.rotation.z = Math.PI / 2 - side * 0.12;
        brow.position.set(side * 0.042, 0.236, 0.112);
        headGroup.add(brow);
        primitiveFaceMeshes.push(brow);
      });

      const hairScalp = new THREE.Mesh(waitGeo.hairScalp, matHair);
      hairScalp.rotation.x = -0.3;
      hairScalp.position.set(0, 0.21, -0.004);
      headGroup.add(hairScalp);

      const hairCrown = new THREE.Mesh(waitGeo.hairCrown, matHair);
      hairCrown.scale.set(1.24, 0.6, 1.02);
      hairCrown.rotation.x = 0.34;
      hairCrown.position.set(0, 0.298, 0.028);
      hairCrown.visible = false;
      headGroup.add(hairCrown);

      const beard = new THREE.Mesh(waitGeo.beard, matHair);
      beard.rotation.y = Math.PI / 2;
      beard.position.set(0, 0.176, 0.016);
      beard.visible = false;
      headGroup.add(beard);

      const hijab = new THREE.Mesh(waitGeo.hijab, matHijab);
      hijab.scale.set(0.96, 1.08, 1.02);
      hijab.position.set(0, 0.2, -0.015);
      hijab.visible = false;
      headGroup.add(hijab);

      const hijabDrape = new THREE.Mesh(waitGeo.hijabDrape, matHijab);
      hijabDrape.position.set(0, 0.025, -0.004);
      hijabDrape.visible = false;
      headGroup.add(hijabDrape);

      const longHair = new THREE.Mesh(waitGeo.longHair, matHair);
      longHair.position.set(0, 0.08, -0.07);
      longHair.visible = false;
      headGroup.add(longHair);

      const womanBun = new THREE.Group();
      womanBun.visible = false;
      const wBunBall = new THREE.Mesh(waitGeo.bun, matHair);
      wBunBall.position.set(0, 0.155, -0.134);
      womanBun.add(wBunBall);
      const wBunTie = new THREE.Mesh(waitGeo.bunTie, matHairAccessory);
      wBunTie.position.set(0, 0.158, -0.11);
      womanBun.add(wBunTie);
      headGroup.add(womanBun);

      const girlPigtails = new THREE.Group();
      girlPigtails.visible = false;
      [-1, 1].forEach((side) => {
        const sc = new THREE.Mesh(waitGeo.scrunchie, matHairAccessory);
        sc.position.set(side * 0.125, 0.232, -0.022);
        sc.rotation.y = side * 0.95;
        girlPigtails.add(sc);
        const tail = new THREE.Mesh(waitGeo.pigtail, matHair);
        tail.position.set(side * 0.15, 0.172, -0.032);
        tail.rotation.z = side * 0.25;
        girlPigtails.add(tail);
      });
      headGroup.add(girlPigtails);

      const boyFringe = new THREE.Group();
      boyFringe.visible = false;
      [
        [-0.048, 0.272, 0.086, 0.3, 0.38],
        [0, 0.28, 0.095, 0.28, 0.08],
        [0.048, 0.272, 0.086, 0.3, -0.38],
      ].forEach(([fx, fy, fz, rx, rz]) => {
        const lock = new THREE.Mesh(waitGeo.fringeLock, matHair);
        lock.position.set(fx, fy, fz);
        lock.rotation.set(rx, 0, rz);
        boyFringe.add(lock);
      });
      headGroup.add(boyFringe);

      const afroGroup = new THREE.Group();
      afroGroup.visible = false;
      [
        [0, 0.315, 0.01, 1.25],
        [-0.072, 0.292, 0.01, 1.05],
        [0.072, 0.292, 0.01, 1.05],
        [0, 0.295, -0.065, 1.15],
        [-0.085, 0.235, -0.02, 0.95],
        [0.085, 0.235, -0.02, 0.95],
      ].forEach(([ax, ay, az, sc]) => {
        const puff = new THREE.Mesh(afroCurlGeo, matHair);
        puff.position.set(ax, ay, az);
        puff.scale.setScalar(sc);
        afroGroup.add(puff);
      });
      headGroup.add(afroGroup);

      const curlyBoyHairGroup = new THREE.Group();
      curlyBoyHairGroup.visible = false;
      [
        [0, 0.324, 0.01, 1.25],
        [-0.056, 0.318, 0.024, 1.08],
        [0.056, 0.318, 0.024, 1.08],
        [-0.092, 0.292, 0.01, 0.98],
        [0.092, 0.292, 0.01, 0.98],
        [0, 0.316, -0.052, 1.2],
        [-0.062, 0.304, -0.048, 1.06],
        [0.062, 0.304, -0.048, 1.06],
        [-0.045, 0.296, 0.082, 0.92],
        [0.004, 0.3, 0.088, 0.95],
        [0.048, 0.294, 0.08, 0.92],
        [-0.108, 0.242, -0.018, 0.9],
        [0.108, 0.242, -0.018, 0.9],
        [0, 0.268, -0.104, 1.18],
        [-0.064, 0.256, -0.094, 1.04],
        [0.064, 0.256, -0.094, 1.04],
        [0, 0.205, -0.112, 1.1],
        [-0.056, 0.198, -0.098, 0.95],
        [0.056, 0.198, -0.098, 0.95],
        [0, 0.154, -0.096, 0.9],
      ].forEach(([cx, cy, cz, sc]) => {
        const curl = new THREE.Mesh(curlyCoilGeo, matHair);
        curl.position.set(cx, cy, cz);
        curl.scale.setScalar(sc);
        curlyBoyHairGroup.add(curl);
      });
      headGroup.add(curlyBoyHairGroup);

      const glassesRect = new THREE.Group();
      glassesRect.visible = false;
      [-1, 1].forEach((side) => {
        const rim = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.044, 0.028, 0.006)),
          matGlassesRectFrame
        );
        rim.position.set(side * 0.041, 0.214, 0.125);
        glassesRect.add(rim);
      });
      headGroup.add(glassesRect);

      const glassesRound = new THREE.Group();
      glassesRound.visible = false;
      [-1, 1].forEach((side) => {
        const rim = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.022, 0.0036, 6, 14)),
          matGlassesRoundFrame
        );
        rim.position.set(side * 0.041, 0.214, 0.127);
        glassesRound.add(rim);
      });
      headGroup.add(glassesRound);

      spinePivot.add(headGroup);

      // 2-Segment Articulated Arms + Optional Smartphone
      const shoulderPivots: THREE.Group[] = [];
      const elbowPivots: THREE.Group[] = [];
      const forearmMeshes: THREE.Mesh[] = [];
      let phoneMesh!: THREE.Mesh;

      [1, -1].forEach((side) => {
        const sPivot = new THREE.Group();
        sPivot.position.set(side * 0.225, 0.34, 0);

        const uArm = new THREE.Mesh(waitGeo.uArm, matSleeve);
        uArm.position.set(0, -0.13, 0);
        sPivot.add(uArm);

        const ePivot = new THREE.Group();
        ePivot.position.set(0, -0.25, 0);
        sPivot.add(ePivot);

        const fArm = new THREE.Mesh(waitGeo.fArm, matSkin);
        fArm.position.set(0, -0.115, 0);
        ePivot.add(fArm);
        forearmMeshes.push(fArm);

        const hand = new THREE.Mesh(waitGeo.hand, matSkin);
        hand.position.set(0, -0.24, 0);
        ePivot.add(hand);

        if (side === 1) {
          phoneMesh = new THREE.Mesh(
            waitGeo.phone,
            track(
              new THREE.MeshStandardMaterial({
                color: 0x0f172a,
                emissive: 0x38bdf8,
                emissiveIntensity: 0.75,
                roughness: 0.2,
              })
            )
          );
          phoneMesh.position.set(-0.01, -0.245, 0.042);
          phoneMesh.visible = hasPhone;
          ePivot.add(phoneMesh);
        }

        spinePivot.add(sPivot);
        shoulderPivots.push(sPivot);
        elbowPivots.push(ePivot);
      });

      // Articulated Legs + Two-Tone Sneakers resting on floor
      const legPivots: THREE.Group[] = [];
      [1, -1].forEach((side) => {
        const lPivot = new THREE.Group();
        lPivot.position.set(side * 0.1, -0.06, 0);

        if (seated) {
          const thigh = new THREE.Mesh(waitGeo.seatedThigh, matBot);
          thigh.rotation.x = Math.PI / 2;
          thigh.position.set(0, -0.02, 0.17);
          lPivot.add(thigh);

          const shin = new THREE.Mesh(waitGeo.seatedShin, matBot);
          shin.position.set(0, -0.23, 0.33);
          lPivot.add(shin);

          const sole = new THREE.Mesh(waitGeo.seatedSole, matClinicalWhite);
          sole.position.set(0, -0.438, 0.385);
          lPivot.add(sole);

          const shoe = new THREE.Mesh(waitGeo.seatedShoe, matShoe);
          shoe.rotation.x = Math.PI / 2;
          shoe.scale.set(1, 1, 0.72);
          shoe.position.set(0, -0.415, 0.385);
          lPivot.add(shoe);
        } else {
          const thigh = new THREE.Mesh(waitGeo.standThigh, matBot);
          thigh.position.set(0, -0.21, 0);
          lPivot.add(thigh);

          const shin = new THREE.Mesh(waitGeo.standShin, matBot);
          shin.position.set(0, -0.61, 0);
          lPivot.add(shin);

          const sole = new THREE.Mesh(waitGeo.standSole, matClinicalWhite);
          sole.position.set(0, -0.885, 0.055);
          lPivot.add(sole);

          const shoe = new THREE.Mesh(waitGeo.standShoe, matShoe);
          shoe.rotation.x = Math.PI / 2;
          shoe.scale.set(1, 1, 0.72);
          shoe.position.set(0, -0.86, 0.055);
          lPivot.add(shoe);
        }

        root.add(lPivot);
        legPivots.push(lPivot);
      });

      waitingRoomGroup.add(root);
      return {
        root,
        spinePivot,
        chest,
        pelvis,
        headGroup,
        eyelids,
        shoulderPivots,
        elbowPivots,
        legPivots,
        phoneMesh,
        hairScalp,
        hairCrown,
        beard,
        hijab,
        hijabDrape,
        longHair,
        womanBun,
        girlPigtails,
        boyFringe,
        tunic,
        matSkin,
        matHeadFace,
        matTop,
        matTopSolid,
        matAccent,
        matBot,
        matHair,
        matHijab,
        matHairAccessory,
        matSleeve,
        matForearmSleeve,
        matShoe,
        matLips,
        forearmMeshes,
        collarMeshes,
        primitiveFaceMeshes,
        afroGroup,
        curlyBoyHairGroup,
        glassesRect,
        glassesRound,
        hoodMesh,
        baseX: x,
        baseY,
        activeBaseY: baseY,
        baseZ: z,
        seated,
        hasPhone,
      };
    };

    const waitingPatientRigs: WaitingRig[] = [
      buildWaitingPatientRig(-2.08, -5.7, false, true), // Next up: standing by glass Waiting Door with phone
      buildWaitingPatientRig(-3.35, -7.15, true, false), // Seated #2
      buildWaitingPatientRig(-2.1, -7.15, true, true), // Seated #3 reading phone
      buildWaitingPatientRig(-0.85, -7.15, true, false), // Seated #4
    ];

    const applyWaitingPatients = () => {
      const list = waitingPatientsRef.current;
      waitingPatientRigs.forEach((rig, idx) => {
        const info = list[idx];
        rig.root.visible = Boolean(info);
        if (!info) return;

        const profile = resolvePatientVisualProfile({
          id: info.id,
          gender: info.gender,
          age: info.age,
          isPregnant: info.isPregnant,
        });
        const pTex = getRealisticPatientTextures(profile, texAniso);

        const isPed = profile.isPediatric;
        const isFemale = profile.isFemale;
        const waitScale = isPed
          ? THREE.MathUtils.clamp(0.62 + info.age * 0.018, 0.68, 0.83)
          : isFemale
            ? 0.935
            : 1.0;
        rig.root.scale.setScalar(waitScale);
        rig.activeBaseY = rig.seated ? 0.51 : 0.96 * waitScale;
        rig.root.position.y = rig.activeBaseY;
        rig.headGroup.scale.setScalar(isPed ? 1.13 : 1.0);

        rig.primitiveFaceMeshes.forEach((m) => {
          m.visible = true;
        });

        rig.matSkin.color.setHex(profile.skinHex);
        rig.matHeadFace.color.setHex(0xffffff);
        rig.matHeadFace.map = pTex.headSkinTex;
        rig.matHeadFace.needsUpdate = true;
        rig.matLips.color.setHex(profile.lipHex);

        rig.matTop.color.setHex(0xffffff);
        rig.matTop.map = pTex.torsoTex;
        rig.matTop.needsUpdate = true;
        rig.matTopSolid.color.setHex(0xffffff);
        rig.matTopSolid.map = pTex.torsoSolidTex;
        rig.matTopSolid.needsUpdate = true;
        rig.matSleeve.color.setHex(0xffffff);
        rig.matSleeve.map = pTex.sleeveTex;
        rig.matSleeve.needsUpdate = true;
        rig.matForearmSleeve.color.setHex(0xffffff);
        rig.matForearmSleeve.map = pTex.forearmTex;
        rig.matForearmSleeve.needsUpdate = true;
        rig.matBot.color.setHex(0xffffff);
        rig.matBot.map = pTex.pantsTex;
        rig.matBot.needsUpdate = true;
        rig.matHair.color.setHex(0xffffff);
        rig.matHair.map = pTex.hairTex;
        rig.matHair.needsUpdate = true;

        rig.matAccent.color.setHex(profile.accentHex);
        rig.matHijab.color.setHex(profile.hijabHex);
        rig.matHairAccessory.color.setHex(profile.hairAccessoryHex);
        rig.matShoe.color.setHex(profile.shoeUpperHex);

        rig.chest.scale.set(
          isPed ? (isFemale ? 0.96 : 1.02) : isFemale ? 0.95 : 1.18,
          isFemale || isPed ? 0.96 : 1.0,
          isFemale ? 0.76 : 0.82
        );
        rig.tunic.visible = profile.hasTunicSkirt;
        rig.hoodMesh.visible = profile.hasHood;
        rig.collarMeshes.forEach((c) => {
          c.visible = profile.hasTailoredCollar;
        });
        rig.forearmMeshes.forEach((f) => {
          f.material = profile.hasLongSleeves
            ? rig.matForearmSleeve
            : rig.matSkin;
        });

        rig.hairScalp.visible = false;
        rig.hairCrown.visible = false;
        rig.hijab.visible = false;
        rig.hijabDrape.visible = false;
        rig.longHair.visible = false;
        rig.womanBun.visible = false;
        rig.girlPigtails.visible = false;
        rig.boyFringe.visible = false;
        rig.afroGroup.visible = false;
        rig.curlyBoyHairGroup.visible = false;

        switch (profile.hairStyle) {
          case 'man_side_part':
            rig.hairScalp.visible = true;
            rig.hairCrown.visible = true;
            break;
          case 'man_textured_short':
          case 'boy_swept_fringe':
            rig.hairScalp.visible = true;
            rig.boyFringe.visible = true;
            break;
          case 'man_senior_silver':
            rig.hairScalp.visible = true;
            break;
          case 'woman_hijab':
            rig.hijab.visible = true;
            rig.hijabDrape.visible = true;
            break;
          case 'woman_long_layered':
          case 'girl_clip_bob':
            rig.hairScalp.visible = true;
            rig.longHair.visible = true;
            break;
          case 'woman_low_bun':
            rig.hairScalp.visible = true;
            rig.womanBun.visible = true;
            break;
          case 'boy_soft_curls':
            rig.hairScalp.visible = true;
            rig.curlyBoyHairGroup.visible = true;
            break;
          case 'girl_pigtails':
            rig.hairScalp.visible = true;
            rig.girlPigtails.visible = true;
            break;
        }

        rig.beard.visible = profile.hasBeard;
        rig.glassesRect.visible =
          profile.hasGlasses && profile.glassesStyle === 'rect';
        rig.glassesRound.visible =
          profile.hasGlasses && profile.glassesStyle === 'round';
        // Younger children don't stare at smartphones in the waiting room
        rig.phoneMesh.visible = rig.hasPhone && !isPed;
      });
    };

    applyWaitingPatientsRef.current = applyWaitingPatients;
    applyWaitingPatients();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // =========================================================================
    // 9. DIRECT FIRST-PERSON HEAD-LOOK + KEYBOARD WASD + RAYCASTING
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const usBodyRaycaster = new THREE.Raycaster();
    let activeDragPointerId: number | null = null;
    let isDraggingUsProbe = false;
    let xrayBeamDragPending = false;
    let isDraggingXrayBeam = false;
    let pointerDownPos = {x: 0, y: 0};
    let lastDragPos = {x: 0, y: 0};
    let dragMaxDist = 0;
    let lastHoverTime = 0;
    let usHoverActive = false;
    let usHoverNormX = 0;
    let usHoverNormY = 0;
    let longPressTimer: number | null = null;
    let longPressFired = false;
    const pressedKeys = new Set<string>();

    const computeCurrentAnatomyTargets = () => {
      const targetSpot =
        ANATOMY_SPOTS.find((s) => s.id === selectedRegionRef.current) ||
        ANATOMY_SPOTS[7];
      const childScale = patientScaleRef.current;
      const posture = selectedPostureRef.current;
      const yaw = getTargetBodyYaw(
        modalityRef.current === 'CT' ||
          modalityRef.current === 'MRI' ||
          modalityRef.current === 'ULTRASOUND'
          ? 'SUPINE'
          : posture
      );
      const lxSigned =
        (selectedSideRef.current === 'LEFT'
          ? 1
          : selectedSideRef.current === 'RIGHT'
            ? -1
            : 0) *
        targetSpot.lateralOffset *
        childScale;
      const lateralSin = Math.sin(yaw);
      const isTableLat =
        posture === 'TABLE_LEFT_LAT' || posture === 'TABLE_RIGHT_LAT';
      const isErectLat =
        posture === 'ERECT_LEFT_LAT' || posture === 'ERECT_RIGHT_LAT';
      const targetTableWorldX = targetSpot.tableWorldX * childScale;
      const targetTableWorldZ =
        isTableLat && Math.abs(lateralSin) < 0.05
          ? 0
          : -lxSigned * lateralSin;
      const targetErectWorldY = Math.max(
        0.32,
        targetSpot.erectWorldY * childScale
      );
      const targetErectWorldZ =
        isErectLat && Math.abs(lateralSin) < 0.05
          ? 0
          : -lxSigned * lateralSin;
      return {
        targetTableWorldX,
        targetTableWorldZ,
        targetErectWorldY,
        targetErectWorldZ,
      };
    };

    const projectXrayBeamOffsetFromClient = (
      clientX: number,
      clientY: number
    ): XrayCenterOffset | null => {
      if (
        modalityRef.current !== 'XRAY' ||
        techLocationRef.current !== 'ROOM' ||
        !patientAppearanceRef.current.hasPatient
      ) {
        return null;
      }
      const rect = getElementStageRect(renderer.domElement);
      const pt = toStagePoint(clientX, clientY);
      _pointerNdc.x = ((pt.x - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((pt.y - rect.top) / rect.height) * 2 + 1;
      _xrayDragRaycaster.setFromCamera(_pointerNdc, camera);
      const {
        targetTableWorldX,
        targetTableWorldZ,
        targetErectWorldY,
        targetErectWorldZ,
      } = computeCurrentAnatomyTargets();
      const erectNow = isErectPosture(selectedPostureRef.current);
      if (erectNow) {
        _xrayPlaneNormal.set(-1, 0, 0);
        _xrayDragPlane.setFromNormalAndCoplanarPoint(
          _xrayPlaneNormal,
          _xrayDragHitPt.set(ERECT_PATIENT_X + 0.12, targetErectWorldY, ERECT_Z)
        );
        if (!_xrayDragRaycaster.ray.intersectPlane(_xrayDragPlane, _xrayDragHitPt)) {
          return null;
        }
        return {
          long: Number(
            THREE.MathUtils.clamp(
              _xrayDragHitPt.y - targetErectWorldY,
              -XRAY_CENTER_MAX_OFFSET_M,
              XRAY_CENTER_MAX_OFFSET_M
            ).toFixed(3)
          ),
          trans: Number(
            THREE.MathUtils.clamp(
              _xrayDragHitPt.z - (ERECT_Z + targetErectWorldZ),
              -XRAY_CENTER_MAX_OFFSET_M,
              XRAY_CENTER_MAX_OFFSET_M
            ).toFixed(3)
          ),
        };
      }
      _xrayPlaneNormal.set(0, 1, 0);
      _xrayDragPlane.setFromNormalAndCoplanarPoint(
        _xrayPlaneNormal,
        _xrayDragHitPt.set(0, 1.03, 0)
      );
      if (!_xrayDragRaycaster.ray.intersectPlane(_xrayDragPlane, _xrayDragHitPt)) {
        return null;
      }
      return {
        long: Number(
          THREE.MathUtils.clamp(
            targetTableWorldX - _xrayDragHitPt.x,
            -XRAY_CENTER_MAX_OFFSET_M,
            XRAY_CENTER_MAX_OFFSET_M
          ).toFixed(3)
        ),
        trans: Number(
          THREE.MathUtils.clamp(
            _xrayDragHitPt.z - targetTableWorldZ,
            -XRAY_CENTER_MAX_OFFSET_M,
            XRAY_CENTER_MAX_OFFSET_M
          ).toFixed(3)
        ),
      };
    };

    const clearLongPressTimer = () => {
      if (longPressTimer !== null) {
        window.clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    };

    const getIntersects = (clientX: number, clientY: number) => {
      const rect = getElementStageRect(renderer.domElement);
      const pt = toStagePoint(clientX, clientY);
      _pointerNdc.x = ((pt.x - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((pt.y - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointerNdc, camera);
      return raycaster.intersectObjects(interactiveMeshes, false);
    };

    const getUsBodySurfacePos = (
      clientX: number,
      clientY: number
    ): UltrasoundBodyPos | null => {
      if (
        modalityRef.current !== 'ULTRASOUND' ||
        techLocationRef.current !== 'ULTRASOUND_ROOM' ||
        !patientAppearanceRef.current.hasPatient
      ) {
        return null;
      }
      const rect = getElementStageRect(renderer.domElement);
      const pt = toStagePoint(clientX, clientY);
      _pointerNdc.x = ((pt.x - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((pt.y - rect.top) / rect.height) * 2 + 1;
      usBodyRaycaster.setFromCamera(_pointerNdc, camera);
      const targets: THREE.Object3D[] = pPregnantBelly.visible
        ? [pPregnantBelly, usBodyTouchMesh]
        : [usBodyTouchMesh];
      const hits = usBodyRaycaster.intersectObjects(targets, false);
      if (hits.length === 0) return null;
      pSpinePivot.updateWorldMatrix(true, false);
      pSpinePivot.worldToLocal(_usLocalHit.copy(hits[0].point));
      const nx = THREE.MathUtils.clamp(_usLocalHit.x / 0.115, -0.92, 0.92);
      const ny = THREE.MathUtils.clamp(
        (_usLocalHit.y - 0.16) / 0.28,
        -0.92,
        0.92
      );
      return {
        x: Math.round(nx * 100) / 100,
        y: Math.round(ny * 100) / 100,
      };
    };

    const pickPriorityActionHit = (
      hits: THREE.Intersection<THREE.Object3D>[]
    ): THREE.Intersection<THREE.Object3D> | null => {
      if (hits.length === 0) return null;
      if (modalityRef.current === 'ULTRASOUND') {
        const usPriority = hits.find((h) => {
          const t = (h.object.userData.action as SceneTargetAction | undefined)
            ?.type;
          return (
            h.distance <= hits[0].distance + 0.65 &&
            (t === 'US_TARGET_SPOT' ||
              t === 'US_GEL_BOTTLE' ||
              t === 'US_PROBE_HOLSTER')
          );
        });
        if (usPriority) return usPriority;
      }
      const reqHit = hits.find(
        (h) =>
          h.distance <= hits[0].distance + 0.55 &&
          (h.object.userData.action as SceneTargetAction | undefined)?.type ===
            'PATIENT_REQUISITION'
      );
      if (reqHit) return reqHit;
      const maxDist = hits[0].distance + 0.42;
      const regionHit = hits.find(
        (h) =>
          h.distance <= maxDist &&
          (h.object.userData.action as SceneTargetAction | undefined)?.type ===
            'REGION'
      );
      return regionHit ?? hits[0];
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (activeDragPointerId !== null) return;
      activeDragPointerId = e.pointerId;
      isDraggingUsProbe = false;
      xrayBeamDragPending = false;
      isDraggingXrayBeam = false;
      const downStagePt = toStagePoint(e.clientX, e.clientY);
      pointerDownPos = {x: downStagePt.x, y: downStagePt.y};
      lastDragPos = {x: downStagePt.x, y: downStagePt.y};
      dragMaxDist = 0;
      longPressFired = false;
      clearLongPressTimer();
      renderer.domElement.style.cursor = 'grabbing';
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }

      // Direct hand-held ultrasound probe placement & dragging on patient's 3D body
      if (
        modalityRef.current === 'ULTRASOUND' &&
        techLocationRef.current === 'ULTRASOUND_ROOM' &&
        usGelAppliedRef.current &&
        (usHandToolRef.current === 'PROBE' || usProbePlacedRef.current)
      ) {
        const bodyPos = getUsBodySurfacePos(e.clientX, e.clientY);
        if (bodyPos) {
          isDraggingUsProbe = true;
          usHoverActive = true;
          usHoverNormX = bodyPos.x;
          usHoverNormY = bodyPos.y;
          handReachImpulseRef.current = 1.0;
          onUsProbeTouchMoveRef.current?.(bodyPos, !usProbePlacedRef.current);
          return;
        }
      }

      // Allow direct 3D dragging of X-Ray collimator light field (while preserving tap for region & hold for posture)
      if (
        modalityRef.current === 'XRAY' &&
        techLocationRef.current === 'ROOM' &&
        xrayLightFieldGroup.visible &&
        !isExposingRef.current &&
        !isDevelopingRef.current &&
        !crExposedPendingRef.current
      ) {
        const rect = getElementStageRect(renderer.domElement);
        _pointerNdc.x = ((downStagePt.x - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((downStagePt.y - rect.top) / rect.height) * 2 + 1;
        _xrayDragRaycaster.setFromCamera(_pointerNdc, camera);
        if (_xrayDragRaycaster.intersectObject(xrayDragHitMesh, false).length > 0) {
          xrayBeamDragPending = true;
        }
      }

      const downHits = getIntersects(e.clientX, e.clientY);
      const downPick = pickPriorityActionHit(downHits);
      const downAction = downPick?.object.userData.action as
        | SceneTargetAction
        | undefined;
      if (
        modalityRef.current !== 'ULTRASOUND' &&
        (downAction?.type === 'REGION' || downAction?.type === 'PATIENT_BODY')
      ) {
        const downPointerId = e.pointerId;
        longPressTimer = window.setTimeout(() => {
          longPressTimer = null;
          if (
            activeDragPointerId !== downPointerId ||
            dragMaxDist > 8 ||
            isDraggingXrayBeam
          ) {
            return;
          }
          longPressFired = true;
          xrayBeamDragPending = false;
          handReachImpulseRef.current = 1.0;
          try {
            navigator.vibrate?.(18);
          } catch {
            // Ignore vibration failures
          }
          onSceneInteractRef.current({type: 'PATIENT_POSTURES'});
        }, 420);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activeDragPointerId !== e.pointerId) return;
      activeDragPointerId = null;
      clearLongPressTimer();
      renderer.domElement.style.cursor = 'grab';
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      if (isDraggingUsProbe) {
        isDraggingUsProbe = false;
        return;
      }

      xrayBeamDragPending = false;
      if (isDraggingXrayBeam) {
        isDraggingXrayBeam = false;
        return;
      }

      if (longPressFired) {
        longPressFired = false;
        return;
      }

      if (dragMaxDist > 7) return;

      const hits = getIntersects(e.clientX, e.clientY);
      const picked = pickPriorityActionHit(hits);
      if (picked) {
        const action = picked.object.userData.action as
          | SceneTargetAction
          | undefined;
        if (action) {
          handReachImpulseRef.current = 1.0;
          if (action.type === 'WAITING_DOOR') {
            waitingDoorOpenRef.current = !waitingDoorOpenRef.current;
          }
          onSceneInteractRef.current(action);
        }
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (activeDragPointerId === e.pointerId) {
        activeDragPointerId = null;
        isDraggingUsProbe = false;
        xrayBeamDragPending = false;
        isDraggingXrayBeam = false;
        clearLongPressTimer();
        longPressFired = false;
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onContextMenu = (e: Event) => {
      e.preventDefault();
    };

    const getLocalizedActionLabel = (
      action: SceneTargetAction | undefined
    ): string | null => {
      if (!action) return null;
      const isAr = languageRef.current === 'ar';
      switch (action.type) {
        case 'REGION': {
          const regionText = formatRegionWithSide(
            action.region,
            action.side,
            isAr ? 'ar' : 'en',
            true
          );
          return isAr
            ? `ضغطة لتحديد «${regionText}» · ضغط مطول للوضعيات`
            : `Tap to select ${regionText} · Hold for postures`;
        }
        case 'PATIENT_BODY':
        case 'PATIENT_POSTURES':
          return isAr
            ? 'اضغط ضغطاً مطولاً على المريض لفتح قائمة الوضعيات'
            : 'Long-press patient to open Posture Menu';
        case 'PATIENT_REQUISITION':
          return isAr
            ? 'ورقة طلب الفحص بيد المريض — اضغط لقراءة اسم الفحص'
            : 'Exam Requisition Slip — Tap to read exam request';
        case 'CASSETTE_RACK':
          return isAr
            ? 'انقر لأخذ كاسيت الأشعة بيدك'
            : 'Click to pick up X-Ray cassette';
        case 'TABLE_BUCKY':
          if (crExposedPendingRef.current) {
            return isAr
              ? 'انقر لسحب الكاسيت المصوّر ونقله لقارئ CR'
              : 'Click to retrieve exposed cassette for CR Reader';
          }
          return isAr
            ? 'انقر لإدخال الكاسيت داخل درج الطاولة'
            : 'Click to insert cassette into Table Bucky';
        case 'WALL_BUCKY':
          if (crExposedPendingRef.current) {
            return isAr
              ? 'انقر لسحب الكاسيت المصوّر ونقله لقارئ CR'
              : 'Click to retrieve exposed cassette for CR Reader';
          }
          return isAr
            ? 'انقر لوضع الكاسيت داخل الحامل الواقف (البكي)'
            : 'Click to insert cassette into Wall Bucky';
        case 'CR_READER':
          return isAr
            ? 'جهاز قارئ الكاسيت (CR) — انقر لإدخال الكاسيت وقراءته للحاسوب'
            : 'CR Cassette Reader — Click to insert & digitize cassette';
        case 'DOOR':
          return isAr
            ? 'انقر لفتح/إغلاق الباب الرصاصي'
            : 'Click to open/close Lead Door';
        case 'WAITING_DOOR':
          return isAr
            ? 'باب صالة الانتظار — انقر لفتح/إغلاق باب المرضى المنتظرين'
            : 'Waiting Room Door — Click to open/close';
        case 'CT_DOOR': {
          const unlocked = ownedUpgradesRef.current.includes('ct_scanner');
          if (unlocked) {
            return isAr
              ? 'غرفة السيتي (المفراس CT) — انقر لفتح/إغلاق الباب'
              : 'CT Scanner Suite — Click to open/close door';
          }
          return isAr
            ? 'غرفة السيتي (المفراس CT) مغلقة 🔒 — غير متوفر حالياً (قريباً)'
            : 'CT Scanner Suite Locked 🔒 — Unavailable (Coming Soon)';
        }
        case 'MRI_DOOR': {
          const unlocked = ownedUpgradesRef.current.includes('mri_suite');
          if (unlocked) {
            return isAr
              ? 'غرفة الرنين المغناطيسي (MRI) — انقر لفتح/إغلاق الباب'
              : 'MRI Suite — Click to open/close door';
          }
          return isAr
            ? 'غرفة الرنين المغناطيسي (MRI) مغلقة 🔒 — غير متوفر حالياً (قريباً)'
            : 'MRI Suite Locked 🔒 — Unavailable (Coming Soon)';
        }
        case 'ULTRASOUND_DOOR':
          return isAr
            ? 'باب غرفة السونار المنفصلة — انقر لفتح/إغلاق الباب'
            : 'Separate Ultrasound Suite Door — Click to open/close';
        case 'ULTRASOUND_MACHINE':
          return isAr
            ? 'جهاز السونار المتقدم (6 فحوصات · $15) — انقر لفتح لوحة الفحص'
            : 'Advanced Ultrasound Machine (6 Exams · $15) — Click to scan';
        case 'US_GEL_BOTTLE':
          return isAr
            ? 'علبة جل السونار — انقر لإمساك العلبة بيدك'
            : 'Ultrasound Gel Bottle — Click to hold in hand';
        case 'US_PROBE_HOLSTER':
          return isAr
            ? 'بروب (مسبار) السونار — انقر لمسك البروب بيدك'
            : 'Ultrasound Probe — Click to hold in hand';
        case 'US_TARGET_SPOT': {
          const spot = ULTRASOUND_TARGET_SPOTS[usTargetRegionRef.current];
          if (usHandToolRef.current === 'GEL_BOTTLE') {
            return isAr
              ? `انقر لوضع الجل هنا (${spot.zoneAr})`
              : `Click to apply gel here (${spot.zoneEn})`;
          }
          if (usHandToolRef.current === 'PROBE' || usProbePlacedRef.current) {
            const m = getUltrasoundProbeMetrics(
              usProbePosRef.current,
              usTargetRegionRef.current
            );
            return isAr
              ? `اسحب البروب بيدك بدقة نحو ${spot.zoneAr}${usProbePlacedRef.current ? ` (${m.accuracyPct}%)` : ''}`
              : `Drag probe by hand onto ${spot.zoneEn}${usProbePlacedRef.current ? ` (${m.accuracyPct}%)` : ''}`;
          }
          return isAr
            ? `منطقة الفحص: ${spot.zoneAr} — أمسك علبة الجل أولاً`
            : `Target Area: ${spot.zoneEn} — Pick up gel bottle first`;
        }
        case 'CONSOLE':
          return isAr
            ? 'لوحة التحكم — اضبط kVp و mAs وأطلق الأشعة'
            : 'Exposure Console — Set kVp, mAs & Expose';
        case 'PC':
          return isAr
            ? 'حاسوب العيادة — انقر لفتح الصورة والأرشيف والمتجر'
            : 'Clinic PC — View Radiograph, Log & Shop';
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isDraggingUsProbe && activeDragPointerId === e.pointerId) {
        const bodyPos = getUsBodySurfacePos(e.clientX, e.clientY);
        if (bodyPos) {
          usHoverActive = true;
          usHoverNormX = bodyPos.x;
          usHoverNormY = bodyPos.y;
          onUsProbeTouchMoveRef.current?.(bodyPos, false);
        }
        return;
      }

      if (activeDragPointerId === e.pointerId) {
        const movePt = toStagePoint(e.clientX, e.clientY);
        const dx = movePt.x - lastDragPos.x;
        const dy = movePt.y - lastDragPos.y;
        lastDragPos = {x: movePt.x, y: movePt.y};
        dragMaxDist = Math.max(
          dragMaxDist,
          Math.hypot(movePt.x - pointerDownPos.x, movePt.y - pointerDownPos.y)
        );
        if (dragMaxDist > 6) {
          clearLongPressTimer();
          if (xrayBeamDragPending) {
            xrayBeamDragPending = false;
            isDraggingXrayBeam = true;
          }
        }
        if (isDraggingXrayBeam) {
          const nextOffset = projectXrayBeamOffsetFromClient(e.clientX, e.clientY);
          if (nextOffset) {
            renderer.domElement.style.cursor = 'move';
            onXrayCenterMoveRef.current?.(nextOffset);
          }
          return;
        }
        if (dragMaxDist > 4) {
          cameraMoveActiveRef.current = false;
          const lookSens = e.pointerType === 'touch' ? 0.0056 : 0.0038;
          targetYaw -= dx * lookSens;
          targetPitch = THREE.MathUtils.clamp(
            targetPitch - dy * lookSens * 0.85,
            -1.08,
            0.82
          );
        }
        return;
      }

      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;

      if (
        modalityRef.current === 'ULTRASOUND' &&
        techLocationRef.current === 'ULTRASOUND_ROOM' &&
        usGelAppliedRef.current &&
        (usHandToolRef.current === 'PROBE' || usProbePlacedRef.current)
      ) {
        const bodyPos = getUsBodySurfacePos(e.clientX, e.clientY);
        if (bodyPos) {
          usHoverActive = true;
          usHoverNormX = bodyPos.x;
          usHoverNormY = bodyPos.y;
          const spot = ULTRASOUND_TARGET_SPOTS[usTargetRegionRef.current];
          const m = getUltrasoundProbeMetrics(
            usProbePlacedRef.current ? usProbePosRef.current : bodyPos,
            usTargetRegionRef.current
          );
          const isAr = languageRef.current === 'ar';
          renderer.domElement.style.cursor = 'crosshair';
          setHoveredLabel(
            usProbePlacedRef.current
              ? isAr
                ? `اسحب البروب بيدك على الجسم نحو ${spot.zoneAr} · الدقة ${m.accuracyPct}%`
                : `Drag probe by hand onto ${spot.zoneEn} · ${m.accuracyPct}%`
              : isAr
                ? `اضغط واسحب لوضع البروب بيدك على ${spot.zoneAr} (${m.accuracyPct}%)`
                : `Click & drag to place probe by hand on ${spot.zoneEn} (${m.accuracyPct}%)`
          );
          return;
        }
      }
      usHoverActive = false;

      const hits = getIntersects(e.clientX, e.clientY);
      const picked = pickPriorityActionHit(hits);
      if (picked) {
        const action = picked.object.userData.action as
          | SceneTargetAction
          | undefined;
        const label = getLocalizedActionLabel(action);
        if (label) {
          renderer.domElement.style.cursor = 'pointer';
          setHoveredLabel(label);
          return;
        }
      }
      renderer.domElement.style.cursor = 'grab';
      setHoveredLabel(null);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      pressedKeys.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.code);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    applyBrightnessRef.current = (val: number) => {
      renderer.toneMappingExposure = mapBrightnessToExposure(val);
      if (pausedRef.current || document.hidden) {
        renderer.render(scene, camera);
      }
    };

    applyGraphicsQualityRef.current = (q: GraphicsQuality) => {
      graphicsQualityRef.current = q;
      runtimeLowSpec = q === 'low';
      const enableShadows = !isSoftwareGl && (q === 'high' || q === 'ultra');
      const targetShadowRes = q === 'ultra' ? 2048 : 1024;

      renderer.shadowMap.enabled = enableShadows;
      keyLight.castShadow = enableShadows;
      if (
        enableShadows &&
        (keyLight.shadow.mapSize.width !== targetShadowRes ||
          keyLight.shadow.mapSize.height !== targetShadowRes)
      ) {
        keyLight.shadow.mapSize.set(targetShadowRes, targetShadowRes);
        if (keyLight.shadow.map) {
          keyLight.shadow.map.dispose();
          keyLight.shadow.map = null;
        }
      }
      renderer.shadowMap.needsUpdate = true;

      if (envRenderTarget) {
        scene.environment = q === 'low' ? null : envRenderTarget.texture;
        scene.environmentIntensity =
          q === 'ultra' ? 0.56 : q === 'high' ? 0.42 : 0.26;
      }

      const w = container.clientWidth || initWidth;
      const h = container.clientHeight || initHeight;
      renderer.setPixelRatio(getOptimalPixelRatio(q));
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    };

    const handleContainerResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(getOptimalPixelRatio());
      renderer.setSize(w, h);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(handleContainerResize)
        : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', handleContainerResize);
    window.addEventListener('orientationchange', handleContainerResize);
    window.visualViewport?.addEventListener('resize', handleContainerResize);
    const initResizeRaf = requestAnimationFrame(handleContainerResize);

    // =========================================================================
    // 10. ANIMATION LOOP (First-Person Hands, Door, Cassette, Patient & Crane)
    // =========================================================================
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let loopRunning = false;
    let erectBlend = isErectPosture(selectedPostureRef.current) ? 1 : 0;
    let prevTargetErect = erectBlend;
    let postureShiftActive = false;
    let postureShiftDir: 'TO_ERECT' | 'TO_TABLE' = 'TO_ERECT';
    let postureShiftProgress = 0;
    let shiftStartX = 0;
    let shiftStartZ = 0;
    let frameCounter = 0;
    let slowFrameStreak = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!renderer.capabilities.isWebGL2 || typeof gl?.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 66);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 66);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 66);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const scheduleNextFrame = () => {
      if (disposed || pausedRef.current || document.hidden) {
        loopRunning = false;
        return;
      }
      loopRunning = true;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const resumeLoop = () => {
      if (disposed || pausedRef.current || document.hidden || loopRunning) {
        return;
      }
      clock.getDelta();
      loopRunning = true;
      frameId = requestAnimationFrame(tick);
    };

    resumeLoopRef.current = resumeLoop;

    const onVisibilityChange = () => {
      if (!document.hidden && !pausedRef.current) {
        resumeLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    function tick() {
      if (disposed) return;
      if (pausedRef.current || document.hidden) {
        loopRunning = false;
        return;
      }
      const frameStartMs = performance.now();
      const rawDelta = clock.getDelta();
      const delta = Math.min(rawDelta, isSoftwareGl ? 0.18 : 0.05);
      const elapsed = clock.getElapsedTime();
      frameCounter += 1;

      const posture = selectedPostureRef.current;
      const isErect = isErectPosture(posture);
      const isBoreScan =
        modalityRef.current === 'CT' || modalityRef.current === 'MRI';

      // 1. Velocity-Damped First-Person Walking (Virtual Joystick + WASD/Arrows)
      const kbFwd =
        (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp') ? 1 : 0) -
        (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown') ? 1 : 0);
      const kbStrafe =
        (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight') ? 1 : 0) -
        (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft') ? 1 : 0);

      const moveForward = THREE.MathUtils.clamp(
        joystickRef.current.y + kbFwd,
        -1,
        1
      );
      const moveStrafe = THREE.MathUtils.clamp(
        joystickRef.current.x + kbStrafe,
        -1,
        1
      );
      const inputMag = Math.min(1, Math.hypot(moveStrafe, moveForward));

      let desiredVx = 0;
      let desiredVz = 0;
      if (inputMag > 0.04) {
        cameraMoveActiveRef.current = false;
        _fwd.set(-Math.sin(curYaw), 0, -Math.cos(curYaw));
        _right.set(Math.cos(curYaw), 0, -Math.sin(curYaw));
        const maxSpeed = 2.75;
        desiredVx = (_fwd.x * moveForward + _right.x * moveStrafe) * maxSpeed;
        desiredVz = (_fwd.z * moveForward + _right.z * moveStrafe) * maxSpeed;
      }

      velX = THREE.MathUtils.damp(velX, desiredVx, 14.0, delta);
      velZ = THREE.MathUtils.damp(velZ, desiredVz, 14.0, delta);

      const stepX = velX * delta;
      const stepZ = velZ * delta;
      const curSpeed = Math.hypot(velX, velZ);
      const speedNorm = Math.min(1, curSpeed / 2.65);

      const hasCT = ownedUpgradesRef.current.includes('ct_scanner');
      const hasMRI = ownedUpgradesRef.current.includes('mri_suite');
      const canEnterCt = hasCT && ctDoorOpenRef.current;
      const canEnterMri = hasMRI && mriDoorOpenRef.current;

      if (Math.abs(stepX) > 0.0001 || Math.abs(stepZ) > 0.0001) {
        const curX = camera.position.x;
        const curZ = camera.position.z;
        let nextX = curX;
        let nextZ = curZ;

        if (
          canStandAt(
            curX + stepX,
            curZ,
            doorClosedRef.current,
            canEnterCt,
            canEnterMri,
            waitingDoorOpenRef.current,
            usDoorOpenRef.current
          )
        ) {
          nextX = curX + stepX;
        } else {
          velX = 0;
        }
        if (
          canStandAt(
            nextX,
            curZ + stepZ,
            doorClosedRef.current,
            canEnterCt,
            canEnterMri,
            waitingDoorOpenRef.current,
            usDoorOpenRef.current
          )
        ) {
          nextZ = curZ + stepZ;
        } else {
          velZ = 0;
        }

        if (nextX !== curX || nextZ !== curZ) {
          camera.position.x = nextX;
          camera.position.z = nextZ;

          // Update React zone state seamlessly as radiographer crosses doorways
          if (
            nextZ >= 2.22 &&
            nextX <= -0.55 &&
            techLocationRef.current !== 'BOOTH'
          ) {
            suppressAutoCamRef.current = true;
            techLocationRef.current = 'BOOTH';
            onTechZoneChangeRef.current?.('BOOTH');
          } else if (
            nextZ <= -5.0 &&
            nextX >= 1.25 &&
            techLocationRef.current !== 'ULTRASOUND_ROOM'
          ) {
            suppressAutoCamRef.current = true;
            techLocationRef.current = 'ULTRASOUND_ROOM';
            onTechZoneChangeRef.current?.('ULTRASOUND_ROOM');
          } else if (
            nextZ <= 1.88 &&
            nextZ >= -4.65 &&
            techLocationRef.current !== 'ROOM'
          ) {
            suppressAutoCamRef.current = true;
            techLocationRef.current = 'ROOM';
            onTechZoneChangeRef.current?.('ROOM');
          }
        }
      }

      if (cameraMoveActiveRef.current && inputMag <= 0.04) {
        if (techLocationRef.current === 'BOOTH') {
          _camGoalPos.set(-3.15, 1.58, 4.18);
          _camGoalTarget.set(-3.15, 1.15, 1.75);
        } else if (techLocationRef.current === 'ULTRASOUND_ROOM') {
          _camGoalPos.set(4.25, 1.56, -5.82);
          _camGoalTarget.set(4.78, 1.04, -7.38);
        } else if (isErect && !isBoreScan) {
          _camGoalPos.set(0.15, 1.56, 1.55);
          _camGoalTarget.set(2.0, 1.15, -0.35);
        } else {
          _camGoalPos.set(-0.45, 1.58, 1.68);
          _camGoalTarget.set(0.05, 1.0, -0.1);
        }

        const goalLook = computeLookAngles(_camGoalPos, _camGoalTarget);
        const posAlpha = 1 - Math.exp(-5.5 * delta);
        camera.position.lerp(_camGoalPos, posAlpha);
        targetYaw = dampAngle(targetYaw, goalLook.yaw, 6.0, delta);
        targetPitch = THREE.MathUtils.damp(
          targetPitch,
          goalLook.pitch,
          6.0,
          delta
        );

        if (
          camera.position.distanceTo(_camGoalPos) < 0.025 &&
          Math.abs(targetYaw - goalLook.yaw) < 0.02
        ) {
          cameraMoveActiveRef.current = false;
        }
      }

      curYaw = dampAngle(curYaw, targetYaw, 16, delta);
      curPitch = THREE.MathUtils.damp(curPitch, targetPitch, 16, delta);
      camera.rotation.set(curPitch, curYaw, 0);

      // Smooth eye-level cadence during walking
      if (speedNorm > 0.04) {
        walkPhase += delta * (4.0 + speedNorm * 6.5);
        const eyeBob = Math.sin(walkPhase * 2) * 0.011 * speedNorm;
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          1.56 + eyeBob,
          12,
          delta
        );
      } else if (!cameraMoveActiveRef.current) {
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          1.56,
          10,
          delta
        );
      }

      // 2. First-Person 3D Technician Hands, Held Cassette & CR Reader Animation
      if (handReachImpulseRef.current > 0) {
        handReachImpulseRef.current = Math.max(
          0,
          handReachImpulseRef.current - delta * 2.8
        );
      }
      const reachForward = Math.sin(handReachImpulseRef.current * Math.PI) * 0.14;
      const cState = cassetteStateRef.current;
      const holdingCassette =
        cState === 'IN_HAND' || cState === 'EXPOSED_IN_HAND';
      const holdingUsGel =
        modalityRef.current === 'ULTRASOUND' &&
        usHandToolRef.current === 'GEL_BOTTLE';
      const holdingUsProbe =
        modalityRef.current === 'ULTRASOUND' &&
        usHandToolRef.current === 'PROBE' &&
        !usProbePlacedRef.current;

      handheldCassette.visible = holdingCassette;
      handheldGelBottle.visible = holdingUsGel;
      handheldUsProbe.visible = holdingUsProbe;
      rightTechHand.visible = !(
        modalityRef.current === 'ULTRASOUND' && usProbePlacedRef.current
      );

      // Sync cart bottle/probe visibility & interactive highlight rings
      const showUsOnCart = modalityRef.current === 'ULTRASOUND';
      usGelBottle.visible = !holdingUsGel;
      usGelCap.visible = !holdingUsGel;
      usProbeHandle.visible =
        !(
          modalityRef.current === 'ULTRASOUND' &&
          (usHandToolRef.current === 'PROBE' || usProbePlacedRef.current)
        );
      usProbeHead.visible = usProbeHandle.visible;
      usGelGlowMat.opacity =
        showUsOnCart && !usGelAppliedRef.current && !holdingUsGel
          ? 0.45 + Math.sin(elapsed * 5.2) * 0.25
          : 0;
      usProbeGlowMat.opacity =
        showUsOnCart &&
        usGelAppliedRef.current &&
        !usProbePlacedRef.current &&
        !holdingUsProbe
          ? 0.45 + Math.sin(elapsed * 5.2) * 0.25
          : 0;

      // Tilt gel bottle gently downward when squeezing gel onto patient
      if (holdingUsGel) {
        const squeezeTilt = Math.sin(handReachImpulseRef.current * Math.PI) * 0.65;
        handheldGelBottle.rotation.x = -0.46 - squeezeTilt;
      }

      // Steer technician's held ultrasound hand & probe toward hovered body point
      const rightHandAimRotX = holdingUsProbe
        ? 0.28 + (usHoverActive ? usHoverNormY * 0.14 : 0)
        : 0.28;
      const rightHandAimRotY = holdingUsProbe
        ? -0.18 - (usHoverActive ? usHoverNormX * 0.18 : 0)
        : -0.18;
      rightTechHand.rotation.x = THREE.MathUtils.damp(
        rightTechHand.rotation.x,
        rightHandAimRotX,
        12,
        delta
      );
      rightTechHand.rotation.y = THREE.MathUtils.damp(
        rightTechHand.rotation.y,
        rightHandAimRotY,
        12,
        delta
      );

      // Tint cassette LED strip amber when exposed (ready for CR Reader)
      matLedStrip.emissive.setHex(
        cState === 'EXPOSED_IN_HAND' ||
          cState === 'IN_CR_READER' ||
          crExposedPendingRef.current
          ? 0xf59e0b
          : 0x06b6d4
      );

      // Update CR Reader slot & status glow
      crInsertedCassette.visible = cState === 'IN_CR_READER';
      if (cState === 'IN_CR_READER' || isDevelopingRef.current) {
        const slideOffset = Math.sin(elapsed * 8) * 0.018;
        crInsertedCassette.position.z = 0.295 + slideOffset;
        crInsertedCassette.position.y =
          0.326 - slideOffset * Math.sin(0.24);
        crLedMat.color.setHex(0x22d3ee);
        crLedMat.emissive.setHex(0x22d3ee);
        crLedMat.emissiveIntensity = 1.6 + Math.sin(elapsed * 12) * 0.5;
        (crGlowRing.material as THREE.MeshBasicMaterial).opacity = 0;
      } else if (cState === 'EXPOSED_IN_HAND' && !hasDRRef.current) {
        crLedMat.color.setHex(0xf59e0b);
        crLedMat.emissive.setHex(0xf59e0b);
        crLedMat.emissiveIntensity = 1.4 + Math.sin(elapsed * 6) * 0.4;
        (crGlowRing.material as THREE.MeshBasicMaterial).opacity =
          0.5 + Math.sin(elapsed * 5) * 0.25;
      } else {
        crLedMat.color.setHex(hasDRRef.current ? 0x475569 : 0x38bdf8);
        crLedMat.emissive.setHex(hasDRRef.current ? 0x1e293b : 0x0ea5e9);
        crLedMat.emissiveIntensity = hasDRRef.current ? 0.15 : 0.7;
        (crGlowRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }

      const walkSwayX =
        speedNorm > 0.05 ? Math.sin(walkPhase) * 0.014 * speedNorm : 0;
      const walkBobY =
        speedNorm > 0.05 ? Math.abs(Math.cos(walkPhase)) * 0.015 * speedNorm : 0;
      const idleBobY = Math.sin(elapsed * 2.2) * 0.005;
      handsGroup.position.set(
        walkSwayX,
        -0.25 +
          idleBobY +
          walkBobY +
          (holdingCassette || holdingUsGel || holdingUsProbe ? 0.035 : 0),
        -0.42 - reachForward
      );

      // Hands move slightly inward to cradle cassette or bring held US tool into view
      const leftGoalX = holdingCassette ? -0.145 : -0.22;
      const rightGoalX = holdingCassette
        ? 0.145
        : holdingUsGel || holdingUsProbe
          ? usHoverActive && holdingUsProbe
            ? 0.14 + usHoverNormX * 0.04
            : 0.155
          : 0.22;
      leftTechHand.position.x = THREE.MathUtils.damp(
        leftTechHand.position.x,
        leftGoalX,
        10,
        delta
      );
      rightTechHand.position.x = THREE.MathUtils.damp(
        rightTechHand.position.x,
        rightGoalX,
        10,
        delta
      );

      // 3. Lead Door + Waiting Room Glass Door + CT Suite Door + MRI Suite Door Animations
      const doorGoalY = doorClosedRef.current ? 0 : -1.25;
      leadDoorPivot.rotation.y = THREE.MathUtils.damp(
        leadDoorPivot.rotation.y,
        doorGoalY,
        7.0,
        delta
      );

      waitingDoorPivot.rotation.y = THREE.MathUtils.damp(
        waitingDoorPivot.rotation.y,
        waitingDoorOpenRef.current ? -1.25 : 0,
        7.0,
        delta
      );

      usDoorPivot.rotation.y = THREE.MathUtils.damp(
        usDoorPivot.rotation.y,
        usDoorOpenRef.current ? 1.32 : 0,
        7.0,
        delta
      );

      usMonitorMat.emissiveIntensity =
        modalityRef.current === 'ULTRASOUND' && isExposingRef.current
          ? 1.25 + Math.sin(elapsed * 16) * 0.25
          : 0.85;

      // Lifelike idle breathing, blinking, phone glances & weight-shifting in Waiting Room (throttled for low CPU usage)
      const waitStride = runtimeLowSpec ? 4 : 2;
      if (frameCounter % waitStride === 0) {
        const rigDelta = Math.min(delta * waitStride, 0.09);
        waitingPatientRigs.forEach((rig, idx) => {
          if (!rig.root.visible) return;
          const phase = elapsed * 1.35 + idx * 1.7;
          const blinkCycle = (elapsed + idx * 1.15) % 4.1;
          const isBlinking = blinkCycle > 3.92;
          rig.eyelids.forEach((lid) => {
            lid.rotation.x = THREE.MathUtils.damp(
              lid.rotation.x,
              isBlinking ? 0.62 : -1.15,
              28,
              rigDelta
            );
          });

          rig.spinePivot.rotation.x = rig.hasPhone
            ? 0.06 + Math.sin(phase) * 0.012
            : Math.sin(phase) * 0.014;
          rig.chest.scale.z = 0.78 + Math.sin(phase * 1.1) * 0.022;

          if (rig.hasPhone) {
            const checkPhone = Math.sin(phase * 0.45) > -0.35;
            rig.headGroup.rotation.x = THREE.MathUtils.damp(
              rig.headGroup.rotation.x,
              checkPhone ? 0.28 : -0.04,
              5,
              rigDelta
            );
            rig.headGroup.rotation.y = THREE.MathUtils.damp(
              rig.headGroup.rotation.y,
              checkPhone ? 0.14 : Math.sin(phase * 0.5) * 0.22,
              4,
              rigDelta
            );
            rig.shoulderPivots[0].rotation.set(-0.62, 0.15, -0.08);
            rig.elbowPivots[0].rotation.set(-1.35, 0, -0.18);
            rig.shoulderPivots[1].rotation.set(
              rig.seated ? -0.32 : 0.05,
              0,
              rig.seated ? 0.14 : -0.08
            );
            rig.elbowPivots[1].rotation.set(rig.seated ? -0.82 : -0.22, 0, 0);
          } else {
            rig.headGroup.rotation.x = Math.sin(phase * 0.42) * 0.05;
            rig.headGroup.rotation.y = Math.sin(phase * 0.52) * 0.24;
            rig.shoulderPivots[0].rotation.set(-0.35, 0, 0.1);
            rig.elbowPivots[0].rotation.set(-0.92, 0, -0.2);
            rig.shoulderPivots[1].rotation.set(-0.35, 0, -0.1);
            rig.elbowPivots[1].rotation.set(-0.92, 0, 0.2);
          }

          if (!rig.seated) {
            const sway = Math.sin(phase * 0.6) * 0.028;
            rig.root.position.x = rig.baseX + sway;
            rig.root.position.y =
              rig.activeBaseY + Math.abs(Math.sin(phase * 0.6)) * 0.008;
            rig.legPivots[0].rotation.z = -sway * 1.1;
            rig.legPivots[1].rotation.z = -sway * 1.1;
          }
        });
      }

      ctDoorRig.lockedBadge.visible = !hasCT;
      ctDoorRig.unlockedBadge.visible = hasCT;
      ctDoorRig.ledMat.color.setHex(hasCT ? 0x10b981 : 0xef4444);
      ctDoorRig.ledMat.emissive.setHex(hasCT ? 0x10b981 : 0xef4444);
      ctDoorRig.doorPivot.rotation.y = THREE.MathUtils.damp(
        ctDoorRig.doorPivot.rotation.y,
        canEnterCt ? -1.25 : 0,
        7.0,
        delta
      );

      mriDoorRig.lockedBadge.visible = !hasMRI;
      mriDoorRig.unlockedBadge.visible = hasMRI;
      mriDoorRig.ledMat.color.setHex(hasMRI ? 0x10b981 : 0xef4444);
      mriDoorRig.ledMat.emissive.setHex(hasMRI ? 0x10b981 : 0xef4444);
      mriDoorRig.doorPivot.rotation.y = THREE.MathUtils.damp(
        mriDoorRig.doorPivot.rotation.y,
        canEnterMri ? -1.25 : 0,
        7.0,
        delta
      );

      // 4. Cassette Locations, X-Ray Central Ray Offsets & Synchronized Bucky Movement
      const {
        targetTableWorldX,
        targetTableWorldZ,
        targetErectWorldY,
        targetErectWorldZ,
      } = computeCurrentAnatomyTargets();
      const childScale = patientScaleRef.current;
      const isXrayModality = modalityRef.current === 'XRAY';
      const activeCenterOffset = isXrayModality
        ? xrayCenterOffsetRef.current
        : {long: 0, trans: 0};
      const beamTableX = THREE.MathUtils.clamp(
        targetTableWorldX - activeCenterOffset.long,
        -1.08,
        1.15
      );
      const beamTableZ = THREE.MathUtils.clamp(
        targetTableWorldZ + activeCenterOffset.trans,
        -0.44,
        0.44
      );
      const beamErectY = THREE.MathUtils.clamp(
        targetErectWorldY + activeCenterOffset.long,
        0.32,
        1.88
      );
      const beamErectZ =
        ERECT_Z +
        THREE.MathUtils.clamp(
          targetErectWorldZ + activeCenterOffset.trans,
          -0.28,
          0.28
        );

      rackCassette.visible = cState === 'RACK';
      tableInsertedCassette.visible = cState === 'TABLE_BUCKY';
      wallInsertedCassette.visible = cState === 'WALL_BUCKY';

      // Slide Table Bucky Carriage along X & Z in lockstep with Central Ray beam
      const drawerGoalX = THREE.MathUtils.clamp(beamTableX, -0.92, 0.92);
      const drawerGoalZ =
        cState === 'IN_HAND' && !isErect
          ? 0.64
          : cState === 'TABLE_BUCKY'
            ? THREE.MathUtils.clamp(beamTableZ * 0.55, -0.24, 0.28)
            : 0.44;
      tableBuckyDrawerGroup.position.x = THREE.MathUtils.damp(
        tableBuckyDrawerGroup.position.x,
        drawerGoalX,
        7.5,
        delta
      );
      tableBuckyDrawerGroup.position.z = THREE.MathUtils.damp(
        tableBuckyDrawerGroup.position.z,
        drawerGoalZ,
        7.5,
        delta
      );

      // Highlight glow hints on Rack / Table Bucky / Wall Bucky
      (rackGlowRing.material as THREE.MeshBasicMaterial).opacity =
        cState === 'RACK' ? 0.45 + Math.sin(elapsed * 4) * 0.18 : 0.08;

      const tableGlowMat = tableBuckyGlow.material as THREE.MeshBasicMaterial;
      const wallGlowMat = wallBuckyGlow.material as THREE.MeshBasicMaterial;
      if (crExposedPendingRef.current && cState === 'TABLE_BUCKY') {
        tableGlowMat.color.setHex(0xf59e0b);
        tableGlowMat.opacity = 0.6 + Math.sin(elapsed * 6) * 0.28;
      } else {
        tableGlowMat.color.setHex(0x22d3ee);
        tableGlowMat.opacity =
          cState === 'IN_HAND' && !isErect
            ? 0.55 + Math.sin(elapsed * 5) * 0.25
            : cState === 'TABLE_BUCKY' && !isErect
              ? 0.22
              : 0.0;
      }

      if (crExposedPendingRef.current && cState === 'WALL_BUCKY') {
        wallGlowMat.color.setHex(0xf59e0b);
        wallGlowMat.opacity = 0.6 + Math.sin(elapsed * 6) * 0.28;
      } else {
        wallGlowMat.color.setHex(0x22d3ee);
        wallGlowMat.opacity =
          cState === 'IN_HAND' && isErect
            ? 0.55 + Math.sin(elapsed * 5) * 0.25
            : 0.0;
      }

      // 5. Realistic Patient Walk-In Choreography + Posture & Articulated Kinematics
      const isUltrasoundExam = modalityRef.current === 'ULTRASOUND';
      if (isUltrasoundExam && patientAppearanceRef.current.hasPatient) {
        const activeUsSpot = ULTRASOUND_TARGET_SPOTS[usTargetRegionRef.current];
        computeUsTorsoSurface(activeUsSpot.x, activeUsSpot.y, _usTargetSurfTmp);

        // Position target guide ring directly over the required anatomical window
        pUsTargetRingGroup.visible = true;
        pUsTargetRingGroup.position.set(
          _usTargetSurfTmp.x,
          _usTargetSurfTmp.y,
          _usTargetSurfTmp.z + 0.008
        );
        const probeMetrics = getUltrasoundProbeMetrics(
          usProbePosRef.current,
          usTargetRegionRef.current
        );
        const probeAlignedNow =
          usProbePlacedRef.current && probeMetrics.aligned;
        const ringHex = !usGelAppliedRef.current
          ? 0x38bdf8
          : probeAlignedNow
            ? 0x10b981
            : 0xf59e0b;
        matUsTargetOuter.color.setHex(ringHex);
        matUsTargetFill.color.setHex(ringHex);
        const pulseScale = probeAlignedNow
          ? 1.0
          : 1.0 + Math.sin(elapsed * 4.6) * 0.08;
        pUsTargetRingGroup.scale.setScalar(pulseScale);
        matUsTargetOuter.opacity = probeAlignedNow
          ? 0.95
          : 0.76 + Math.sin(elapsed * 4.6) * 0.2;

        // Live hand-aim reticle when hovering/dragging on patient's skin
        const showHoverReticle =
          usHoverActive &&
          usGelAppliedRef.current &&
          (usHandToolRef.current === 'PROBE' || usProbePlacedRef.current) &&
          !isDraggingUsProbe;
        pUsHoverReticle.visible = showHoverReticle;
        if (showHoverReticle) {
          computeUsTorsoSurface(usHoverNormX, usHoverNormY, _usProbeSurfTmp);
          pUsHoverReticle.position.set(
            _usProbeSurfTmp.x,
            _usProbeSurfTmp.y,
            _usProbeSurfTmp.z + 0.006
          );
          const hoverAligned = isUltrasoundProbeAligned(
            {x: usHoverNormX, y: usHoverNormY},
            usTargetRegionRef.current
          );
          matUsHoverReticle.color.setHex(hoverAligned ? 0x10b981 : 0x2dd4bf);
        }

        // Position glossy acoustic gel directly on the active anatomical target spot
        pUsGelGroup.visible = usGelAppliedRef.current;
        if (pUsGelGroup.visible) {
          pUsGelGroup.position.set(
            _usTargetSurfTmp.x,
            _usTargetSurfTmp.y,
            _usTargetSurfTmp.z + 0.004
          );
          matUsGel.emissiveIntensity = isExposingRef.current
            ? 0.45 + Math.sin(elapsed * 14) * 0.2
            : 0.16;
        }

        // Position & smoothly slide 3D transducer probe + gloved hand on patient's skin
        pPlacedUsProbeGroup.visible = usProbePlacedRef.current;
        if (pPlacedUsProbeGroup.visible) {
          computeUsTorsoSurface(
            usProbePosRef.current.x,
            usProbePosRef.current.y,
            _usProbeSurfTmp
          );
          const followSpeed = isDraggingUsProbe ? 32 : 16;
          pPlacedUsProbeGroup.position.x = THREE.MathUtils.damp(
            pPlacedUsProbeGroup.position.x,
            _usProbeSurfTmp.x,
            followSpeed,
            delta
          );
          pPlacedUsProbeGroup.position.y = THREE.MathUtils.damp(
            pPlacedUsProbeGroup.position.y,
            _usProbeSurfTmp.y,
            followSpeed,
            delta
          );
          pPlacedUsProbeGroup.position.z = THREE.MathUtils.damp(
            pPlacedUsProbeGroup.position.z,
            _usProbeSurfTmp.z + 0.005,
            followSpeed,
            delta
          );
          pPlacedUsProbeGroup.rotation.y = isExposingRef.current
            ? Math.sin(elapsed * 9) * 0.14
            : Math.sin(elapsed * 1.8) * 0.025;
          const tipHex = probeAlignedNow
            ? 0x10b981
            : probeMetrics.accuracyPct >= 60
              ? 0x14b8a6
              : 0xf59e0b;
          matPlacedProbeTip.color.setHex(tipHex);
          matPlacedProbeCollar.color.setHex(tipHex);
          matPlacedProbeCollar.emissive.setHex(tipHex);
          matPlacedProbeCollar.emissiveIntensity = probeAlignedNow ? 0.9 : 0.45;
        }
      } else {
        pUsTargetRingGroup.visible = false;
        pUsHoverReticle.visible = false;
        pUsGelGroup.visible = false;
        pPlacedUsProbeGroup.visible = false;
      }
      const targetErect = isErect && !isBoreScan && !isUltrasoundExam ? 1 : 0;
      erectBlend = THREE.MathUtils.damp(erectBlend, targetErect, 6.2, delta);

      if (patientEnterAnimRef.current > 0) {
        patientEnterAnimRef.current = Math.max(
          0,
          patientEnterAnimRef.current - delta * 0.58
        );
      }
      const enterP = patientEnterAnimRef.current;

      if (enterP > 0.001 || isUltrasoundExam) {
        postureShiftActive = false;
        prevTargetErect = targetErect;
      } else if (targetErect !== prevTargetErect) {
        postureShiftActive = true;
        postureShiftDir = targetErect === 1 ? 'TO_ERECT' : 'TO_TABLE';
        postureShiftProgress = 0;
        shiftStartX = patientWorldAnchor.position.x;
        shiftStartZ = patientWorldAnchor.position.z;
        prevTargetErect = targetErect;
      }

      const isErectLat =
        posture === 'ERECT_LEFT_LAT' || posture === 'ERECT_RIGHT_LAT';
      const isErectOblique =
        posture === 'ERECT_RAO' || posture === 'ERECT_LAO';
      const isTableLat =
        posture === 'TABLE_LEFT_LAT' || posture === 'TABLE_RIGHT_LAT';
      const isTableOblique =
        posture === 'TABLE_RPO' || posture === 'TABLE_LPO';
      const activeRegionId = selectedRegionRef.current;
      const isHandTableExam =
        !isErect &&
        (activeRegionId === 'hand' ||
          activeRegionId === 'wrist' ||
          activeRegionId === 'forearm' ||
          activeRegionId === 'elbow');
      const isArmOverheadErectLat =
        isErect &&
        isErectLat &&
        (activeRegionId === 'chest' || activeRegionId === 'thoracic');
      const isNeckDepressedShoulders =
        isErect &&
        (activeRegionId === 'cervical' ||
          activeRegionId === 'soft_tissue_neck');
      const isSpeaking = Boolean(patientSpeechRef.current);

      // Exact physical floor, Wall Bucky platform, and Table cushion contact heights
      const floorStandingY = 1.004 * childScale;
      const platformStandingY = 0.054 + 1.004 * childScale;
      const sitEdgeY = 0.942 + 0.195 * childScale;
      const rollSideLift = Math.abs(Math.cos(patientLocalBody.rotation.y));
      const lyingY =
        0.942 +
        (0.126 + 0.089 * Math.pow(rollSideLift, 1.35)) * childScale;
      const usLyingY = 0.892 + 0.126 * childScale;

      // Center ergonomic pillow cleanly beneath patient's cranium for any stature
      pillow.position.x = -0.76 * childScale;

      // Exact flush Wall Bucky contact X per projection (detector front face at X = 2.514m)
      const erectStandPatientX =
        posture === 'ERECT_PA'
          ? 2.514 - 0.142 * childScale
          : posture === 'ERECT_AP'
            ? 2.514 - 0.132 * childScale
            : isErectLat
              ? 2.514 - (isArmOverheadErectLat ? 0.225 : 0.295) * childScale
              : 2.514 - 0.19 * childScale;

      const tableX = slidingTableGroup.position.x;
      // Stand & sit cleanly along the open rear (-Z) outer rail edge so shins & knees never intersect tabletop or accessory bar
      const tableSideX = THREE.MathUtils.clamp(tableX + 0.28, 0.12, 0.56);
      const tableStandZ = -0.78;
      const tableSitZ = -0.44;
      const erectApproachX = 1.76;

      let anchorGoalX = isUltrasoundExam
        ? US_BED_X
        : targetErect === 1
          ? erectStandPatientX
          : tableX;
      let anchorGoalY = isUltrasoundExam
        ? usLyingY
        : targetErect === 1
          ? platformStandingY
          : lyingY;
      let anchorGoalZ = isUltrasoundExam
        ? US_BED_Z
        : targetErect === 1
          ? ERECT_Z
          : 0;
      let anchorRollZ = isUltrasoundExam
        ? Math.PI / 2
        : targetErect === 1
          ? 0
          : Math.PI / 2;

      let walkAmp = 0;
      let walkCycle = 0;
      let walkYawOverride: number | null = null;
      let sitBlend = 0;
      let stepUpKneeBoost = 0;
      const smooth = (t: number) => {
        const c = THREE.MathUtils.clamp(t, 0, 1);
        return c * c * (3 - 2 * c);
      };

      if (enterP > 0.001 && !isUltrasoundExam) {
        if (targetErect === 1) {
          // Walk on floor from Waiting Door (-1.15, -3.15) to Wall Bucky approach, then step up onto platform
          const prog = 1 - enterP;
          if (prog < 0.82) {
            const u = smooth(prog / 0.82);
            anchorGoalX = THREE.MathUtils.lerp(-1.15, erectApproachX, u);
            anchorGoalZ = THREE.MathUtils.lerp(-3.15, ERECT_Z, u);
            walkAmp = Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * (prog > 0.74 ? (0.82 - prog) / 0.08 : 1);
            walkCycle = prog * Math.PI * 6.4;
            anchorGoalY = floorStandingY + Math.abs(Math.sin(walkCycle)) * 0.022 * walkAmp;
            anchorRollZ = 0;
            walkYawOverride = Math.atan2(erectApproachX - -1.15, ERECT_Z - -3.15);
          } else {
            const q = smooth((prog - 0.82) / 0.18);
            anchorGoalX = THREE.MathUtils.lerp(erectApproachX, erectStandPatientX, q);
            anchorGoalZ = ERECT_Z;
            anchorGoalY = THREE.MathUtils.lerp(floorStandingY, platformStandingY, q) + Math.sin(q * Math.PI) * 0.032;
            anchorRollZ = 0;
            walkAmp = Math.sin(q * Math.PI) * 0.45;
            walkCycle = q * Math.PI * 1.4;
            stepUpKneeBoost = Math.sin(q * Math.PI) * 0.42;
            if (q < 0.45) {
              walkYawOverride = Math.PI / 2;
            }
          }
        } else {
          // Phase 1: walk to open -Z table side -> Phase 2: turn, lift & sit on -Z outer edge -> Phase 3: swing legs over rail & recline
          if (enterP > 0.48) {
            const u = smooth((1 - enterP) / 0.52);
            anchorGoalX = THREE.MathUtils.lerp(-1.15, tableSideX, u);
            anchorGoalZ = THREE.MathUtils.lerp(-3.0, tableStandZ, u);
            walkAmp = Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * (enterP < 0.56 ? (enterP - 0.48) / 0.08 : 1);
            walkCycle = u * Math.PI * 4.8;
            anchorGoalY = floorStandingY + Math.abs(Math.sin(walkCycle)) * 0.022 * walkAmp;
            anchorRollZ = 0;
            walkYawOverride = Math.atan2(tableSideX - -1.15, tableStandZ - -3.0);
          } else if (enterP > 0.26) {
            const s = smooth((0.48 - enterP) / 0.22);
            const yLift = smooth(Math.min(1, s / 0.62));
            const zSlide = smooth(Math.max(0, (s - 0.16) / 0.84));
            anchorGoalX = tableSideX;
            anchorGoalZ = THREE.MathUtils.lerp(tableStandZ, tableSitZ, zSlide);
            anchorGoalY = THREE.MathUtils.lerp(floorStandingY, sitEdgeY, yLift);
            anchorRollZ = 0;
            sitBlend = smooth(Math.min(1, s / 0.78));
            walkYawOverride = Math.PI;
          } else {
            const l = smooth((0.26 - enterP) / 0.26);
            const zIn = smooth(Math.max(0, (l - 0.12) / 0.88));
            const rollT = smooth(Math.min(1, l / 0.84));
            const arcLift = Math.sin(l * Math.PI) * (0.14 * childScale);
            anchorGoalX = THREE.MathUtils.lerp(tableSideX, tableX, l);
            anchorGoalZ = THREE.MathUtils.lerp(tableSitZ, 0, zIn);
            anchorGoalY = THREE.MathUtils.lerp(sitEdgeY, lyingY, l) + arcLift;
            anchorRollZ = THREE.MathUtils.lerp(0, Math.PI / 2, rollT);
            sitBlend = 1 - smooth(Math.min(1, l / 0.72));
            if (l < 0.22) {
              walkYawOverride = Math.PI;
            }
          }
        }
      } else if (postureShiftActive && !isUltrasoundExam) {
        postureShiftProgress = Math.min(1, postureShiftProgress + delta * 0.58);
        const p = postureShiftProgress;
        if (postureShiftDir === 'TO_ERECT') {
          if (p < 0.24) {
            const q = smooth(p / 0.24);
            const zOut = smooth(Math.min(1, q / 0.88));
            const unRoll = smooth(Math.max(0, (q - 0.12) / 0.88));
            const arcLift = Math.sin(q * Math.PI) * (0.14 * childScale);
            anchorGoalX = THREE.MathUtils.lerp(shiftStartX, tableSideX, q);
            anchorGoalZ = THREE.MathUtils.lerp(shiftStartZ, tableSitZ, zOut);
            anchorGoalY = THREE.MathUtils.lerp(lyingY, sitEdgeY, q) + arcLift;
            anchorRollZ = THREE.MathUtils.lerp(Math.PI / 2, 0, unRoll);
            sitBlend = smooth(Math.max(0, (q - 0.15) / 0.85));
            walkYawOverride = Math.PI;
          } else if (p < 0.38) {
            const q = smooth((p - 0.24) / 0.14);
            const zOut = smooth(Math.min(1, q / 0.78));
            const yDrop = smooth(Math.max(0, (q - 0.18) / 0.82));
            anchorGoalX = tableSideX;
            anchorGoalZ = THREE.MathUtils.lerp(tableSitZ, tableStandZ, zOut);
            anchorGoalY = THREE.MathUtils.lerp(sitEdgeY, floorStandingY, yDrop);
            anchorRollZ = 0;
            sitBlend = 1 - smooth(Math.min(1, q / 0.8));
            walkYawOverride = Math.PI;
          } else if (p < 0.84) {
            const u = smooth((p - 0.38) / 0.46);
            anchorGoalX = THREE.MathUtils.lerp(tableSideX, erectApproachX, u);
            anchorGoalZ = THREE.MathUtils.lerp(tableStandZ, ERECT_Z, u);
            walkAmp = Math.sin(Math.min(1, Math.min(u, 1 - u) * 5) * Math.PI * 0.5);
            walkCycle = u * Math.PI * 4.2;
            anchorGoalY = floorStandingY + Math.abs(Math.sin(walkCycle)) * 0.022 * walkAmp;
            anchorRollZ = 0;
            walkYawOverride = Math.atan2(erectApproachX - tableSideX, ERECT_Z - tableStandZ);
          } else {
            const q = smooth((p - 0.84) / 0.16);
            anchorGoalX = THREE.MathUtils.lerp(erectApproachX, erectStandPatientX, q);
            anchorGoalZ = ERECT_Z;
            anchorGoalY = THREE.MathUtils.lerp(floorStandingY, platformStandingY, q) + Math.sin(q * Math.PI) * 0.032;
            anchorRollZ = 0;
            walkAmp = Math.sin(q * Math.PI) * 0.45;
            walkCycle = q * Math.PI * 1.4;
            stepUpKneeBoost = Math.sin(q * Math.PI) * 0.42;
            if (q < 0.45) {
              walkYawOverride = Math.PI / 2;
            }
          }
        } else {
          const walkFromX = shiftStartX > 1.95 ? erectApproachX : shiftStartX;
          const walkFromZ = shiftStartX > 1.95 ? ERECT_Z : Math.min(shiftStartZ, tableStandZ);
          if (p < 0.16) {
            const q = smooth(p / 0.16);
            anchorGoalX = THREE.MathUtils.lerp(shiftStartX, walkFromX, q);
            anchorGoalZ = THREE.MathUtils.lerp(shiftStartZ, walkFromZ, q);
            anchorGoalY =
              shiftStartX > 1.95
                ? THREE.MathUtils.lerp(platformStandingY, floorStandingY, q) + Math.sin(q * Math.PI) * 0.028
                : floorStandingY;
            anchorRollZ = 0;
            walkAmp = shiftStartX > 1.95 ? Math.sin(q * Math.PI) * 0.45 : 0.25;
            walkCycle = q * Math.PI * 1.4;
            stepUpKneeBoost = shiftStartX > 1.95 ? Math.sin(q * Math.PI) * 0.35 : 0;
            walkYawOverride = -Math.PI / 2;
          } else if (p < 0.62) {
            const u = smooth((p - 0.16) / 0.46);
            anchorGoalX = THREE.MathUtils.lerp(walkFromX, tableSideX, u);
            anchorGoalZ = THREE.MathUtils.lerp(walkFromZ, tableStandZ, u);
            walkAmp = Math.sin(Math.min(1, Math.min(u, 1 - u) * 5) * Math.PI * 0.5);
            walkCycle = u * Math.PI * 4.2;
            anchorGoalY = floorStandingY + Math.abs(Math.sin(walkCycle)) * 0.022 * walkAmp;
            anchorRollZ = 0;
            walkYawOverride = Math.atan2(tableSideX - walkFromX, tableStandZ - walkFromZ);
          } else if (p < 0.78) {
            const q = smooth((p - 0.62) / 0.16);
            const yLift = smooth(Math.min(1, q / 0.62));
            const zSlide = smooth(Math.max(0, (q - 0.16) / 0.84));
            anchorGoalX = tableSideX;
            anchorGoalZ = THREE.MathUtils.lerp(tableStandZ, tableSitZ, zSlide);
            anchorGoalY = THREE.MathUtils.lerp(floorStandingY, sitEdgeY, yLift);
            anchorRollZ = 0;
            sitBlend = smooth(Math.min(1, q / 0.78));
            walkYawOverride = Math.PI;
          } else {
            const q = smooth((p - 0.78) / 0.22);
            const zIn = smooth(Math.max(0, (q - 0.12) / 0.88));
            const rollT = smooth(Math.min(1, q / 0.84));
            const arcLift = Math.sin(q * Math.PI) * (0.14 * childScale);
            anchorGoalX = THREE.MathUtils.lerp(tableSideX, tableX, q);
            anchorGoalZ = THREE.MathUtils.lerp(tableSitZ, 0, zIn);
            anchorGoalY = THREE.MathUtils.lerp(sitEdgeY, lyingY, q) + arcLift;
            anchorRollZ = THREE.MathUtils.lerp(0, Math.PI / 2, rollT);
            sitBlend = 1 - smooth(Math.min(1, q / 0.72));
            if (q < 0.22) {
              walkYawOverride = Math.PI;
            }
          }
        }
        if (postureShiftProgress >= 1) {
          postureShiftActive = false;
        }
      }

      if (enterP > 0.001 || postureShiftActive) {
        patientWorldAnchor.position.set(anchorGoalX, anchorGoalY, anchorGoalZ);
        patientWorldAnchor.rotation.z = anchorRollZ;
      } else {
        patientWorldAnchor.position.x = THREE.MathUtils.damp(
          patientWorldAnchor.position.x,
          anchorGoalX,
          9.5,
          delta
        );
        patientWorldAnchor.position.y = THREE.MathUtils.damp(
          patientWorldAnchor.position.y,
          anchorGoalY,
          9.5,
          delta
        );
        patientWorldAnchor.position.z = THREE.MathUtils.damp(
          patientWorldAnchor.position.z,
          anchorGoalZ,
          9.5,
          delta
        );
        patientWorldAnchor.rotation.z = THREE.MathUtils.damp(
          patientWorldAnchor.rotation.z,
          anchorRollZ,
          9.5,
          delta
        );
      }

      const patientTargetYaw =
        walkYawOverride !== null
          ? walkYawOverride
          : getTargetBodyYaw(
              isBoreScan || isUltrasoundExam ? 'SUPINE' : posture
            );
      patientLocalBody.rotation.y = dampAngle(
        patientLocalBody.rotation.y,
        patientTargetYaw,
        7.5,
        delta
      );

      // Subtle stepping & arm counterbalance while turning in erect posture
      let yawDelta = Math.abs(patientTargetYaw - patientLocalBody.rotation.y);
      if (yawDelta > Math.PI) yawDelta = Math.PI * 2 - yawDelta;
      const turningStep =
        !postureShiftActive &&
        enterP <= 0.001 &&
        targetErect === 1 &&
        walkAmp < 0.05 &&
        yawDelta > 0.06
          ? Math.min(1, yawDelta * 1.4) * 0.42
          : 0;
      const activeStride = walkAmp > 0.02 ? walkAmp : turningStep;
      const activeCycle = walkAmp > 0.02 ? walkCycle : elapsed * 10.5;

      // Hide right-hand requisition slip ONLY when arm is pressed to hip/Bucky/table so paper never clips geometry
      requisitionPaperGroup.visible =
        enterP > 0.08 ||
        postureShiftActive ||
        (!(isErect && (posture === 'ERECT_PA' || isArmOverheadErectLat)) &&
          !(!isErect && (posture === 'PRONE' || posture === 'TABLE_LEFT_LAT')) &&
          !(
            isHandTableExam &&
            (selectedSideRef.current === 'NONE' ||
              selectedSideRef.current === 'RIGHT')
          ));

      // 45° Radiolucent Positioning Wedge visibility under elevated posterior flank on Table RPO / LPO
      obliqueWedgeMesh.visible =
        !isErect &&
        !isBoreScan &&
        !isUltrasoundExam &&
        enterP < 0.12 &&
        !postureShiftActive &&
        isTableOblique;
      if (obliqueWedgeMesh.visible) {
        obliqueWedgeMesh.rotation.y =
          posture === 'TABLE_RPO' ? Math.PI / 2 : -Math.PI / 2;
        obliqueWedgeMesh.position.z = posture === 'TABLE_RPO' ? -0.05 : 0.05;
      }

      // Blinking Eyelids (quick natural blink every ~3.9s)
      const pBlinkPhase = elapsed % 3.9;
      const pBlinking = pBlinkPhase > 3.81;
      eyelidMeshes.forEach((lid) => {
        lid.rotation.x = THREE.MathUtils.damp(
          lid.rotation.x,
          pBlinking ? 0.62 : -1.15,
          30,
          delta
        );
      });

      // Talking Lips + Realistic Head Orientation per Posture / Region
      const talkOsc = isSpeaking ? Math.abs(Math.sin(elapsed * 14.5)) : 0;
      pLips.scale.y = THREE.MathUtils.damp(
        pLips.scale.y,
        1 + talkOsc * 0.85,
        24,
        delta
      );

      let headGoalY = isSpeaking
        ? Math.sin(elapsed * 2.6) * 0.14
        : activeStride > 0.05
          ? 0
          : Math.sin(elapsed * 0.85) * 0.04;
      let headGoalX = isSpeaking
        ? Math.sin(elapsed * 4.5) * 0.08
        : activeStride > 0.05
          ? 0.03
          : Math.sin(elapsed * 1.2) * 0.015;
      let headGoalZ = 0;

      if (
        activeStride <= 0.05 &&
        sitBlend < 0.05 &&
        !postureShiftActive &&
        !isSpeaking
      ) {
        if (!isErect && posture === 'PRONE') {
          // Prone: head turned cleanly to side with slight extension so temple & cheek rest flush ON TOP of pillow
          headGoalY = 1.12;
          headGoalX = -0.15;
          headGoalZ = -0.05;
        } else if (isErect && posture === 'ERECT_PA') {
          if (activeRegionId === 'facial_bones') {
            // Waters projection: chin extended onto Bucky face (OML ~37°)
            headGoalX = -0.38;
            headGoalY = 0;
          } else if (activeRegionId === 'head') {
            // Caldwell projection: forehead & nose pressed against Wall Bucky
            headGoalX = 0.06;
            headGoalY = 0;
          } else if (activeRegionId === 'chest') {
            // Chin lifted comfortably onto Wall Bucky chin rest pad
            headGoalX = -0.16;
            headGoalY = 0;
          }
        } else if (
          isErect &&
          (activeRegionId === 'cervical' ||
            activeRegionId === 'soft_tissue_neck')
        ) {
          // Slight chin elevation to clear mandibular angles off C1-C3
          headGoalX = -0.14;
          headGoalY = 0;
        }
      }

      pHeadGroup.rotation.y = THREE.MathUtils.damp(
        pHeadGroup.rotation.y,
        headGoalY,
        6.5,
        delta
      );
      pHeadGroup.rotation.x = THREE.MathUtils.damp(
        pHeadGroup.rotation.x,
        headGoalX,
        6.5,
        delta
      );
      pHeadGroup.rotation.z = THREE.MathUtils.damp(
        pHeadGroup.rotation.z,
        headGoalZ,
        6.5,
        delta
      );

      // Physiological Breathing + Spine Micro-Motion (pauses on breath hold!)
      const breathWave = patientPreppedRef.current ? 0 : Math.sin(elapsed * 2.25);
      pChestGroup.scale.set(
        1 + breathWave * 0.018,
        1,
        1 + breathWave * 0.032
      );
      pSpinePivot.rotation.x = THREE.MathUtils.damp(
        pSpinePivot.rotation.x,
        activeStride * 0.045 + sitBlend * 0.08 + breathWave * 0.012,
        6,
        delta
      );
      pSpinePivot.rotation.y = THREE.MathUtils.damp(
        pSpinePivot.rotation.y,
        Math.sin(activeCycle) * 0.06 * activeStride,
        8,
        delta
      );

      // Anatomically Authentic 2-Bone Arm & Wrist Joint Targets per Posture / Region / Walk / Sit
      shoulderPivots.forEach((sPivot, idx) => {
        const sideSign = idx === 0 ? 1 : -1; // idx 0: Left (+X), idx 1: Right (-X)
        const armSide: BodySide = idx === 0 ? 'LEFT' : 'RIGHT';
        const ePivot = elbowPivots[idx];
        const wPivot = wristPivots[idx];

        let sX = -0.05;
        let sY = 0;
        let sZ = sideSign * 0.08;
        let eX = -0.18;
        let eY = 0;
        let eZ = 0;
        let wX = 0;
        let sYOffset = 0;

        if (sitBlend > 0.05) {
          // Seated on table edge: hands rest forward beside thighs for steady balance
          sX = -0.16 * sitBlend;
          sZ = sideSign * 0.18;
          eX = -0.58 * sitBlend;
          wX = 0.1;
        } else if (activeStride > 0.03) {
          const swing = Math.sin(activeCycle) * sideSign * activeStride;
          sX = swing * 0.34 - 0.04;
          sZ = sideSign * 0.1;
          eX = -0.22 - Math.max(0, -swing) * 0.25;
          if (idx === 1) {
            // Right forearm bends naturally holding requisition slip while walking
            sX = Math.min(sX, -0.24);
            eX = Math.min(eX, -0.68);
            wX = 0.12;
          }
        } else if (isNeckDepressedShoulders) {
          // Erect cervical / soft-tissue neck: relax & depress shoulders fully to visualize C7-T1
          sYOffset = -0.045;
          sX = 0.05;
          sZ = sideSign * 0.06;
          eX = -0.08;
        } else if (isArmOverheadErectLat) {
          // Lateral chest / thoracic spine: raise arms cleanly overhead clear of thorax
          sX = -2.55;
          sZ = sideSign * 0.14;
          eX = -0.82;
          eZ = -sideSign * 0.26;
        } else if (isErect && isErectLat) {
          // Non-chest erect lateral (head/nasal): natural relaxed arms at sides
          sX = -0.04;
          sZ = sideSign * 0.08;
          eX = -0.18;
        } else if (isErect && isErectOblique) {
          // 45° Oblique erect: detector-side hand on Bucky handrail, opposite hand on hip
          const isDetectorArm =
            (posture === 'ERECT_RAO' && idx === 1) ||
            (posture === 'ERECT_LAO' && idx === 0);
          sX = isDetectorArm ? -0.44 : -0.16;
          sZ = sideSign * (isDetectorArm ? 0.22 : 0.34);
          eX = isDetectorArm ? -0.92 : -1.08;
          eZ = -sideSign * 0.34;
        } else if (isErect && posture === 'ERECT_PA') {
          // PA Chest: shoulders rotated anteriorly (protracted) + backs of hands clear outside hips/tunic
          sX = -0.32;
          sY = sideSign * 0.28;
          sZ = sideSign * 0.42;
          eX = -0.96;
          eZ = -sideSign * 0.42;
          wX = 0.26;
        } else if (
          isErect &&
          posture === 'ERECT_AP' &&
          (activeRegionId === 'ribs' || activeRegionId === 'chest')
        ) {
          // AP Erect Ribs/Chest: abduct arms slightly off lateral ribcage
          sX = -0.08;
          sZ = sideSign * 0.22;
          eX = -0.45;
          eZ = -sideSign * 0.18;
        } else if (!isErect && posture === 'PRONE') {
          // Prone on cushion: swing arms dorsally (+PI) beside pillow so elbows stay ON TOP of mattress with zero clipping
          sX = 3.00;
          sZ = sideSign * 0.22;
          eX = -0.14;
          eZ = -sideSign * 0.36;
        } else if (!isErect && isTableLat) {
          // Lateral decubitus: bottom arm reaches forward ahead of face ON cushion; top arm drapes gently down over hip
          const isTopArm =
            (posture === 'TABLE_LEFT_LAT' && idx === 1) ||
            (posture === 'TABLE_RIGHT_LAT' && idx === 0);
          sX = isTopArm ? -0.34 : -1.32;
          sZ = isTopArm ? -sideSign * 0.24 : -sideSign * 0.18;
          eX = isTopArm ? -0.74 : -1.12;
          eZ = isTopArm ? -sideSign * 0.18 : 0;
        } else if (!isErect && isTableOblique) {
          // 45° Table oblique: elevated arm drapes comfortably across lower chest/abdomen (clear of overhead X-Ray tube)
          const isElevatedArm =
            (posture === 'TABLE_RPO' && idx === 0) ||
            (posture === 'TABLE_LPO' && idx === 1);
          sX = isElevatedArm ? -0.26 : 0.04;
          sZ = sideSign * (isElevatedArm ? -0.06 : 0.14);
          eX = isElevatedArm ? -1.08 : -0.22;
          eZ = isElevatedArm ? -sideSign * 0.42 : 0;
        } else if (
          !isErect &&
          isHandTableExam &&
          (selectedSideRef.current === 'NONE'
            ? idx === 1
            : selectedSideRef.current === armSide)
        ) {
          // Extend examined upper extremity onto table surface with pronation (hand/wrist) or supination (elbow/forearm)
          const isPronatedPa =
            activeRegionId === 'hand' || activeRegionId === 'wrist';
          sX = 0.04;
          sZ = sideSign * 0.58;
          eX = -0.12;
          eY = isPronatedPa ? -sideSign * 1.35 : sideSign * 0.35;
          wX = -0.06;
        } else if (isSpeaking && idx === 1 && isErect) {
          // Polite natural hand gesture while speaking
          sX = -0.34 + Math.sin(elapsed * 4.2) * 0.07;
          sZ = -0.14;
          eX = -0.95 + Math.sin(elapsed * 5.0) * 0.12;
        } else {
          // Natural relaxed arm hang / supine table rest
          sX = isErect ? (idx === 1 ? -0.22 : -0.05) : idx === 1 ? 0.04 : 0.06;
          sZ = sideSign * (isErect ? (idx === 1 ? 0.13 : 0.09) : idx === 1 ? 0.16 : 0.12);
          eX = isErect ? (idx === 1 ? -0.62 : -0.2) : idx === 1 ? -0.22 : -0.1;
          if (idx === 1) {
            wX = 0.12;
          }
        }

        const breathLift = breathWave * 0.004;
        sPivot.position.y = THREE.MathUtils.damp(
          sPivot.position.y,
          0.39 + sYOffset + breathLift,
          7.5,
          delta
        );
        sPivot.rotation.x = THREE.MathUtils.damp(sPivot.rotation.x, sX, 7.5, delta);
        sPivot.rotation.y = THREE.MathUtils.damp(sPivot.rotation.y, sY, 7.5, delta);
        sPivot.rotation.z = THREE.MathUtils.damp(sPivot.rotation.z, sZ, 7.5, delta);
        ePivot.rotation.x = THREE.MathUtils.damp(ePivot.rotation.x, eX, 8, delta);
        ePivot.rotation.y = THREE.MathUtils.damp(ePivot.rotation.y, eY, 8, delta);
        ePivot.rotation.z = THREE.MathUtils.damp(ePivot.rotation.z, eZ, 8, delta);
        wPivot.rotation.x = THREE.MathUtils.damp(wPivot.rotation.x, wX, 8, delta);
      });

      // Articulated 3-Bone Leg, Knee & Ankle Positioning Kinematics
      thighPivots.forEach((hip, idx) => {
        const sideSign = idx === 0 ? 1 : -1;
        const legSide: BodySide = idx === 0 ? 'LEFT' : 'RIGHT';
        const knee = kneePivots[idx];
        const ankle = anklePivots[idx];

        let hipGoalX = 0;
        let hipGoalY = 0;
        let hipGoalZ = sideSign * 0.02;
        let kneeGoalX = 0.04;
        let ankleGoalX = isErect ? 0 : 0.28;

        const isExaminedLowerLimb =
          selectedSideRef.current === 'NONE'
            ? idx === 1
            : selectedSideRef.current === legSide;

        if (sitBlend > 0.05) {
          // Seated cleanly on table edge with shins hanging vertically over side
          hipGoalX = -1.42 * sitBlend;
          hipGoalZ = sideSign * 0.04;
          kneeGoalX = 1.46 * sitBlend;
          ankleGoalX = 0.06;
        } else if (activeStride > 0.03) {
          const legPhase = Math.sin(activeCycle) * sideSign * activeStride;
          hipGoalX = -legPhase * 0.44 - (idx === 0 ? stepUpKneeBoost * 0.65 : 0);
          kneeGoalX = Math.max(
            0.05,
            legPhase * 0.62 + 0.16 * activeStride + (idx === 0 ? stepUpKneeBoost : 0)
          );
          ankleGoalX = legPhase * 0.16;
        } else if (isTableLat) {
          const isTopLeg =
            (posture === 'TABLE_LEFT_LAT' && idx === 1) ||
            (posture === 'TABLE_RIGHT_LAT' && idx === 0);
          if (activeRegionId === 'knee') {
            // Lateral Knee: examined bottom leg flexed 25°, top leg drawn forward clear of beam
            hipGoalX = isTopLeg ? -0.78 : -0.22;
            kneeGoalX = isTopLeg ? 1.28 : 0.44;
          } else if (
            activeRegionId === 'lumbar' ||
            activeRegionId === 'thoracic' ||
            activeRegionId === 'sacrum_coccyx'
          ) {
            hipGoalX = -0.46;
            kneeGoalX = 0.88;
          } else {
            hipGoalX = isTopLeg ? -0.54 : -0.22;
            kneeGoalX = isTopLeg ? 0.96 : 0.42;
          }
          hipGoalZ = isTopLeg ? -sideSign * 0.16 : 0;
          ankleGoalX = 0.22;
        } else if (isTableOblique) {
          // 45° Table oblique: flex & rest top knee toward table to stabilize 45° bolster angle
          const isTopLeg =
            (posture === 'TABLE_RPO' && idx === 0) ||
            (posture === 'TABLE_LPO' && idx === 1);
          hipGoalX = isTopLeg ? -0.42 : -0.06;
          hipGoalZ = isTopLeg ? -sideSign * 0.09 : sideSign * 0.03;
          kneeGoalX = isTopLeg ? 0.74 : 0.10;
          ankleGoalX = 0.24;
        } else if (targetErect === 1) {
          // Natural upright weight-shift idle stance on Wall Bucky platform
          const sway = Math.sin(elapsed * 0.7) * 0.02;
          hipGoalZ = sideSign * 0.03 + sway;
          kneeGoalX = idx === 0 ? 0.025 : 0.045;
          ankleGoalX = 0;
        } else if (
          posture === 'SUPINE' &&
          (activeRegionId === 'foot' || activeRegionId === 'toes') &&
          isExaminedLowerLimb
        ) {
          // AP Foot/Toes: flex hip & knee so plantar foot sole rests flat on table/cassette
          hipGoalX = -0.54;
          kneeGoalX = 1.08;
          ankleGoalX = 0.54;
        } else if (
          posture === 'SUPINE' &&
          activeRegionId === 'ankle' &&
          isExaminedLowerLimb
        ) {
          // AP Ankle: true 90° neutral dorsiflexion
          hipGoalX = 0.02;
          kneeGoalX = 0.03;
          ankleGoalX = 0.0;
        } else if (
          posture === 'SUPINE' &&
          (activeRegionId === 'pelvis' ||
            activeRegionId === 'hip' ||
            activeRegionId === 'femur')
        ) {
          // Pelvis/Hip AP: 15° internal leg rotation to place femoral necks in true coronal plane
          hipGoalZ = sideSign * 0.05;
          hipGoalY = -0.26 * sideSign;
          kneeGoalX = 0.03;
          ankleGoalX = 0.14;
        } else {
          // Comfortable relaxed supine/prone leg alignment
          hipGoalZ = sideSign * 0.045;
          kneeGoalX = posture === 'PRONE' ? 0.06 : 0.03;
          ankleGoalX = posture === 'PRONE' ? 0.48 : 0.28;
        }

        hip.rotation.x = THREE.MathUtils.damp(hip.rotation.x, hipGoalX, 8, delta);
        hip.rotation.y = THREE.MathUtils.damp(hip.rotation.y, hipGoalY, 7, delta);
        hip.rotation.z = THREE.MathUtils.damp(hip.rotation.z, hipGoalZ, 7, delta);
        knee.rotation.x = THREE.MathUtils.damp(knee.rotation.x, kneeGoalX, 8, delta);
        ankle.rotation.x = THREE.MathUtils.damp(ankle.rotation.x, ankleGoalX, 7, delta);
      });

      // 6. Ceiling X-Ray Crane, True SID Distance, Light Field & Wall Bucky Receptor
      const activeSidCm = isXrayModality ? xraySidCmRef.current : 100;
      const goalErectGantryX =
        (activeSidCm === 180 ? 0.70 : 1.50) + (isExposingRef.current ? 0.06 : 0);
      const goalTableTubeY =
        (activeSidCm === 180 ? 2.40 : 1.86) - (isExposingRef.current ? 0.06 : 0);

      const goalGantryX = THREE.MathUtils.lerp(
        beamTableX,
        goalErectGantryX,
        erectBlend
      );
      const goalTubeZ = THREE.MathUtils.lerp(
        beamTableZ,
        beamErectZ,
        erectBlend
      );
      const goalTubeY = THREE.MathUtils.lerp(
        goalTableTubeY,
        beamErectY,
        erectBlend
      );
      const goalPivotZ = THREE.MathUtils.lerp(0, Math.PI / 2, erectBlend);

      gantryCarriage.position.x = THREE.MathUtils.damp(
        gantryCarriage.position.x,
        goalGantryX,
        7.5,
        delta
      );
      tubeAssembly.position.z = THREE.MathUtils.damp(
        tubeAssembly.position.z,
        goalTubeZ,
        7.5,
        delta
      );
      tubeAssembly.position.y = THREE.MathUtils.damp(
        tubeAssembly.position.y,
        goalTubeY,
        7.5,
        delta
      );
      tubePivot.rotation.z = THREE.MathUtils.damp(
        tubePivot.rotation.z,
        goalPivotZ,
        7.5,
        delta
      );

      erectBuckyCarriage.position.y = THREE.MathUtils.damp(
        erectBuckyCarriage.position.y,
        beamErectY,
        7.5,
        delta
      );

      // Update Collimator Rectangular Light Field & Target Anatomical Reticle
      const showXrayCollimator =
        isXrayModality &&
        !isBoreScan &&
        !isUltrasoundExam &&
        patientWorldAnchor.visible &&
        !postureShiftActive &&
        enterP < 0.2;
      xrayLightFieldGroup.visible = showXrayCollimator;
      xrayTargetCrosshairGroup.visible =
        showXrayCollimator && techLocationRef.current === 'ROOM';
      if (showXrayCollimator) {
        const hasLaserCollimator =
          ownedUpgradesRef.current.includes('collimator_laser');
        const centerMetrics = getXrayCenterMetrics(
          activeCenterOffset,
          hasLaserCollimator
        );
        const fieldSize = getXrayCollimatorFieldSize(selectedRegionRef.current);
        const lightHex = isExposingRef.current
          ? 0x67e8f9
          : centerMetrics.aligned
            ? 0x10b981
            : 0xf59e0b;
        matXrayLightField.color.setHex(lightHex);
        matXrayLightField.opacity = isExposingRef.current
          ? 0.98
          : centerMetrics.aligned
            ? 0.85
            : 0.78 + Math.sin(elapsed * 4.5) * 0.1;

        if (isErect) {
          xrayLightFieldGroup.position.set(
            ERECT_PATIENT_X - 0.13,
            tubeAssembly.position.y,
            tubeAssembly.position.z
          );
          xrayLightFieldGroup.rotation.set(0, -Math.PI / 2, 0);
          xrayLightFieldGroup.scale.set(fieldSize.width, fieldSize.height, 1);

          xrayTargetCrosshairGroup.position.set(
            ERECT_PATIENT_X - 0.135,
            targetErectWorldY,
            ERECT_Z + targetErectWorldZ
          );
          xrayTargetCrosshairGroup.rotation.set(0, -Math.PI / 2, 0);
        } else {
          xrayLightFieldGroup.position.set(
            gantryCarriage.position.x,
            1.16,
            tubeAssembly.position.z
          );
          xrayLightFieldGroup.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
          xrayLightFieldGroup.scale.set(fieldSize.width, fieldSize.height, 1);

          xrayTargetCrosshairGroup.position.set(
            targetTableWorldX,
            1.165,
            targetTableWorldZ
          );
          xrayTargetCrosshairGroup.rotation.set(-Math.PI / 2, 0, 0);
        }
        matXrayTargetMark.color.setHex(
          centerMetrics.aligned ? 0x10b981 : 0x38bdf8
        );
      }

      // 7. Exposure Beam Flash + Warning Beacon (hidden during non-ionizing Ultrasound)
      beamCone.visible = !isUltrasoundExam;
      beamMat.opacity = THREE.MathUtils.damp(
        beamMat.opacity,
        isExposingRef.current && !isUltrasoundExam ? 0.72 : 0.14,
        15,
        delta
      );
      matWarningBeacon.emissiveIntensity = THREE.MathUtils.damp(
        matWarningBeacon.emissiveIntensity,
        isExposingRef.current && !isUltrasoundExam ? 2.5 : 0.14,
        14,
        delta
      );

      // 8. Upgrades & Lead Shield
      ctMriGantryGroup.visible = isBoreScan;
      processorGroup.visible =
        ownedUpgradesRef.current.includes('auto_processor');
      leadApronMesh.visible =
        !isUltrasoundExam &&
        patientWorldAnchor.visible &&
        shieldUsedRef.current &&
        selectedRegionRef.current !== 'pelvis' &&
        selectedRegionRef.current !== 'hip' &&
        selectedRegionRef.current !== 'sacrum_coccyx';

      const activeRegion = selectedRegionRef.current;
      const activeSide = selectedSideRef.current;
      const activeBilateral = isBilateralRegion(activeRegion);
      hotspotRings.forEach(({region, side, mesh}) => {
        if (!patientWorldAnchor.visible) {
          mesh.visible = false;
          return;
        }
        const isSel =
          region === activeRegion &&
          (!activeBilateral || activeSide === 'NONE' || side === activeSide);
        mesh.visible = isSel;
        if (!isSel) return;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.color.setHex(0x22d3ee);
        mat.opacity = 0.88;
        const s = 1.06 + Math.sin(elapsed * 4) * 0.06;
        mesh.scale.set(s, s, 1);
      });

      renderer.render(scene, camera);

      // Adaptive performance guard: only downgrade automatically when not explicitly on Ultra
      const renderMs = performance.now() - frameStartMs;
      if (
        !runtimeLowSpec &&
        graphicsQualityRef.current !== 'ultra' &&
        renderMs > 30
      ) {
        slowFrameStreak += 1;
        if (slowFrameStreak >= 20) {
          runtimeLowSpec = true;
          renderer.shadowMap.enabled = false;
          keyLight.castShadow = false;
          renderer.setPixelRatio(
            graphicsQualityRef.current === 'low' ? 0.75 : 1
          );
        }
      } else if (slowFrameStreak > 0 && renderMs < 18) {
        slowFrameStreak -= 1;
      }

      // Project large, high-contrast 3D speech bubble clearly above patient's head
      const bubbleEl = speechBubbleRef.current;
      if (bubbleEl) {
        if (patientSpeechRef.current && patientWorldAnchor.visible) {
          pHeadGroup.getWorldPosition(_headWorldPos);
          _headWorldPos.y += isErect ? 0.54 : 0.44;
          _headProj.copy(_headWorldPos).project(camera);
          const cw = container?.clientWidth || 0;
          const ch = container?.clientHeight || 0;
          if (
            cw > 0 &&
            ch > 0 &&
            _headProj.z > -1 &&
            _headProj.z < 1 &&
            Math.abs(_headProj.x) <= 1.25 &&
            Math.abs(_headProj.y) <= 1.25
          ) {
            const padX = Math.min(145, cw * 0.28);
            const sx = THREE.MathUtils.clamp(
              (_headProj.x * 0.5 + 0.5) * cw,
              padX,
              Math.max(padX, cw - padX)
            );
            const topSafe = ch < 560 ? 64 : 96;
            const bottomSafe = ch < 560 ? 66 : 92;
            const sy = THREE.MathUtils.clamp(
              (-_headProj.y * 0.5 + 0.5) * ch,
              topSafe,
              Math.max(topSafe, ch - bottomSafe)
            );
            bubbleEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
            bubbleEl.style.opacity = '1';
          } else {
            bubbleEl.style.opacity = '0';
          }
        } else {
          bubbleEl.style.opacity = '0';
        }
      }

      scheduleNextFrame();
    }

    if (!pausedRef.current && !document.hidden) {
      loopRunning = true;
      tick();
    }

    return () => {
      disposed = true;
      loopRunning = false;
      clearLongPressTimer();
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(initResizeRaf);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleContainerResize);
      window.removeEventListener('orientationchange', handleContainerResize);
      window.visualViewport?.removeEventListener('resize', handleContainerResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      applyBrightnessRef.current = null;
      applyGraphicsQualityRef.current = null;
      envRenderTarget?.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#162230] select-none overflow-hidden">
      {!webglUnavailable ? (
        <div ref={mountRef} className="w-full h-full" />
      ) : (
        <div className="w-full h-full flex items-center justify-center p-6">
          <img
            src={CLINIC_ROOM_IMAGE}
            alt={language === 'ar' ? 'غرفة الأشعة' : 'Radiology Room'}
            decoding="async"
            className="w-full h-full object-cover opacity-80"
          />
        </div>
      )}

      {/* Floating Large High-Contrast 3D Patient Dialogue Speech Bubble */}
      <div
        ref={speechBubbleRef}
        style={{opacity: 0, left: 0, top: 0}}
        className="hud-speech-bubble pointer-events-none absolute z-30 transition-opacity duration-200 min-w-[205px] sm:min-w-[260px] max-w-[310px] sm:max-w-[420px]"
      >
        {patientSpeech && (
          <div className="hud-speech-card relative rounded-2xl bg-[#F8FAFC] border-[3px] border-cyan-500 px-4 py-3 sm:px-5 sm:py-3.5 text-slate-950 shadow-[0_18px_46px_rgba(0,0,0,0.82)] text-center">
            <div className="hud-speech-tag inline-block rounded-md bg-cyan-600 px-2 py-0.5 text-[10px] sm:text-xs font-extrabold tracking-wide text-white mb-1.5">
              {language === 'ar' ? 'المريض يتحدث' : 'PATIENT'}
            </div>
            <p className="hud-speech-text text-sm sm:text-base md:text-lg font-extrabold leading-relaxed text-slate-950">
              {patientSpeech}
            </p>
            <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-4 h-4 rotate-45 bg-[#F8FAFC] border-r-[3px] border-b-[3px] border-cyan-500" />
          </div>
        )}
      </div>

      {/* Contextual 3D Interaction Hover Prompt (No backdrop-blur over WebGL) */}
      {hoveredLabel && (
        <div className="hud-hover-label pointer-events-none fixed sm:absolute top-24 left-1/2 -translate-x-1/2 z-20 rounded-lg bg-[#080F1B]/95 border border-cyan-500/70 px-4 py-2 text-xs font-bold text-cyan-200 shadow-lg whitespace-nowrap">
          {hoveredLabel}
        </div>
      )}
    </div>
  );
};
