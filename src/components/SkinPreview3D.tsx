import React, {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {PlayerSkinConfig} from '../types/radiology';
import {
  encodeSkinCompact,
  skinConfigToVisualProfile,
} from '../data/playerSkins';
import {
  createRealisticCharacterRig,
  type DisposableItem,
  type RealisticCharacterRig,
} from '../three/realisticCharacterRig';
import {toStagePoint} from '../utils/stageViewport';

interface SkinPreview3DProps {
  skin: PlayerSkinConfig;
  focusMode: 'full' | 'face';
  isAr: boolean;
}

export const SkinPreview3D: React.FC<SkinPreview3DProps> = ({
  skin,
  focusMode,
  isAr,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<RealisticCharacterRig | null>(null);
  const skinRef = useRef<PlayerSkinConfig>(skin);
  const focusModeRef = useRef<'full' | 'face'>(focusMode);
  const appliedSkinKeyRef = useRef<string>('');
  const targetRotYRef = useRef<number>(0.18);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  skinRef.current = skin;
  focusModeRef.current = focusMode;

  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    const key = encodeSkinCompact(skin);
    if (appliedSkinKeyRef.current === key) return;
    appliedSkinKeyRef.current = key;
    const {profile, bodyScale, headScale} = skinConfigToVisualProfile(skin);
    rig.applyCustomProfile(profile, {
      bodyScale,
      headScale,
      hidePatientWristband: true,
    });
    rig.root.position.y = 1.004 * bodyScale[1];
    requestRenderRef.current?.();
  }, [skin]);

  useEffect(() => {
    requestRenderRef.current?.();
  }, [focusMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const disposables: DisposableItem[] = [];
    const track = <T extends DisposableItem>(item: T): T => {
      disposables.push(item);
      return item;
    };

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1526);
    scene.fog = new THREE.FogExp2(0x0b1526, 0.08);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = track(
      pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture
    );
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 1.05, 3.55);
    camera.lookAt(0, 0.85, 0);

    // 3-Point Clinical Studio Lighting
    const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x162235, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.75);
    keyLight.position.set(2.2, 3.4, 2.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 10;
      keyLight.shadow.camera.left = -1.6;
      keyLight.shadow.camera.right = 1.6;
      keyLight.shadow.camera.top = 2.4;
      keyLight.shadow.camera.bottom = -0.4;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-2.4, 2.2, -2.6);
    scene.add(rimLight);

    // Pedestal Turntable
    const pedestalGroup = new THREE.Group();
    const baseDisc = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.68, 0.74, 0.07, 40)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x132036,
          roughness: 0.42,
          metalness: 0.55,
        })
      )
    );
    baseDisc.position.y = -0.035;
    baseDisc.receiveShadow = true;
    pedestalGroup.add(baseDisc);

    const accentRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.69, 0.012, 12, 48)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.65,
          roughness: 0.25,
          metalness: 0.8,
        })
      )
    );
    accentRing.rotation.x = Math.PI / 2;
    accentRing.position.y = 0.002;
    pedestalGroup.add(accentRing);

    // Soft contact shadow disc
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
      grad.addColorStop(0, 'rgba(0,0,0,0.62)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.24)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const contactShadowTex = track(new THREE.CanvasTexture(shadowCanvas));
    const contactShadow = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.0, 1.0)),
      track(
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.8,
        })
      )
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.004;
    pedestalGroup.add(contactShadow);
    scene.add(pedestalGroup);

    const texAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const rig = createRealisticCharacterRig({
      texAniso,
      isLowPower: isSoftwareGl,
      isSoftwareGl,
      maxDetailLod: 0,
      lodDistances: [0, 8, 16],
      track,
    });
    rigRef.current = rig;
    scene.add(rig.root);

    const initialSkin = skinRef.current;
    appliedSkinKeyRef.current = encodeSkinCompact(initialSkin);
    const {profile, bodyScale, headScale} = skinConfigToVisualProfile(initialSkin);
    rig.applyCustomProfile(profile, {
      bodyScale,
      headScale,
      hidePatientWristband: true,
    });
    rig.root.position.set(0, 1.004 * bodyScale[1], 0);
    rig.bones.leftUpperArm.rotation.z = 0.08;
    rig.bones.rightUpperArm.rotation.z = -0.08;
    rig.bones.leftForearm.rotation.x = -0.08;
    rig.bones.rightForearm.rotation.x = -0.08;

    let currentAspect = 0.8;
    const resize = () => {
      const w = Math.max(96, container.clientWidth);
      const h = Math.max(110, container.clientHeight);
      currentAspect = w / h;
      camera.aspect = currentAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => resize())
        : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', resize);

    // Drag-to-rotate 360° (stage-aware so portrait-rotated phones drag naturally left/right)
    let dragging = false;
    let lastStageX = 0;
    let curRotY = targetRotYRef.current;
    let curCamY = 1.05;
    let curCamZ = 3.55;
    let curLookY = 0.85;

    const onPointerDown = (e: PointerEvent) => {
      e.stopPropagation();
      dragging = true;
      lastStageX = toStagePoint(e.clientX, e.clientY).x;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      e.stopPropagation();
      const stageX = toStagePoint(e.clientX, e.clientY).x;
      const dx = stageX - lastStageX;
      lastStageX = stageX;
      targetRotYRef.current += dx * 0.013;
    };
    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);

    let disposed = false;
    let frameId = 0;
    const clock = new THREE.Clock();

    const scheduleNext = () => {
      if (disposed) return;
      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext | null;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const status = sync
              ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
              : gl.SIGNALED;
            if (status === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 8);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(tick, 90);
            }
          };
          frameId = window.setTimeout(poll, 8);
          return;
        }
        frameId = window.setTimeout(tick, 120);
        return;
      }
      frameId = requestAnimationFrame(tick);
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      const isFace = focusModeRef.current === 'face';
      // Adapt camera distance smoothly for narrow or compact phone preview panels
      const narrowCompensation =
        currentAspect < 0.72 ? 0.72 / Math.max(0.46, currentAspect) : 1;
      const goalCamY = isFace ? 1.58 : 1.05;
      const goalCamZ = (isFace ? 1.12 : 3.55) * narrowCompensation;
      const goalLookY = isFace ? 1.54 : 0.85;

      curCamY = THREE.MathUtils.damp(curCamY, goalCamY, 8, delta);
      curCamZ = THREE.MathUtils.damp(curCamZ, goalCamZ, 8, delta);
      curLookY = THREE.MathUtils.damp(curLookY, goalLookY, 8, delta);
      curRotY = THREE.MathUtils.damp(curRotY, targetRotYRef.current, 10, delta);

      camera.position.set(0, curCamY, curCamZ);
      camera.lookAt(0, curLookY, 0);

      rig.root.rotation.y = curRotY;
      rig.setChestBreath(Math.sin(elapsed * 2.1));
      const blink = Math.sin(elapsed * 0.9 + 0.5) > 0.985;
      rig.setBlink(blink, delta);
      rig.updateLod(camera, 0);

      renderer.render(scene, camera);
      scheduleNext();
    };

    requestRenderRef.current = () => {
      if (!disposed) {
        renderer.render(scene, camera);
      }
    };

    tick();

    return () => {
      disposed = true;
      requestRenderRef.current = null;
      rigRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      disposables.forEach((d) => {
        try {
          d.dispose();
        } catch {
          // Ignore disposal errors
        }
      });
      renderer.dispose();
    };
  }, []);

  if (webglFailed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-[#0B1526] text-slate-400 text-xs p-3 text-center">
        <span>
          {isAr
            ? 'معاينة الشخصية ثلاثية الأبعاد غير متاحة على هذا الجهاز'
            : '3D Character preview unavailable on this device'}
        </span>
      </div>
    );
  }

  return (
    <div
      data-no-stage-scroll
      className="relative w-full h-full min-h-0 rounded-xl overflow-hidden border border-slate-800 bg-[#0B1526]"
    >
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />
      <div className="hud-coop-drag-hint pointer-events-none absolute bottom-1.5 inset-x-1.5 text-center text-[9.5px] sm:text-[10px] text-slate-300/90 bg-[#070E1A]/75 rounded-md py-0.5 px-2 truncate">
        {isAr ? 'اسحب لتدوير 360°' : 'Drag to rotate 360°'}
      </div>
    </div>
  );
};
