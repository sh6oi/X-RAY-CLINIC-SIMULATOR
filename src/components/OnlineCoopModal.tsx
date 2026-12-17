import React, {useEffect, useMemo, useState} from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  Coins,
  DoorOpen,
  Eye,
  KeyRound,
  LogOut,
  ShieldAlert,
  Shirt,
  Shuffle,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  PlayerBodyShape,
  PlayerFaceShape,
  PlayerFacialHair,
  PlayerGlassesStyle,
  PlayerOutfitPreset,
  PlayerSkinConfig,
} from '../types/radiology';
import {
  BODY_SHAPE_OPTIONS,
  EYE_COLOR_OPTIONS,
  FACE_SHAPE_OPTIONS,
  FACIAL_HAIR_OPTIONS,
  GLASSES_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIR_STYLE_OPTIONS,
  HIJAB_COLOR_OPTIONS,
  OUTFIT_STYLE_OPTIONS,
  PANTS_COLOR_OPTIONS,
  SHARED_CLINIC_PRICE,
  SHOE_COLOR_OPTIONS,
  SKIN_TONE_OPTIONS,
  TOP_COLOR_OPTIONS,
  sanitizePlayerSkin,
} from '../data/playerSkins';
import {
  SHARED_ROOMS_RTDB_RULE_SNIPPET,
  normalizeRoomCode,
} from '../coopFirebase';
import {useStageScroll} from '../hooks/useStageScroll';
import {useLanguage} from '../i18n/translations';
import {SkinPreview3D} from './SkinPreview3D';

type ModalSection = 'SKIN' | 'LOBBY';
type SkinCategoryTab = 'IDENTITY' | 'FACE_HAIR' | 'OUTFIT';

interface OnlineCoopModalProps {
  open: boolean;
  onClose: () => void;
  soloCash: number;
  ownedRoomCode?: string;
  initialSkin: PlayerSkinConfig;
  skinConfirmed: boolean;
  inCoopMode: boolean;
  activeRoomCode: string | null;
  activePartnerName: string | null;
  busy: boolean;
  errorMsg: string | null;
  permissionDenied: boolean;
  onSaveSkin: (skin: PlayerSkinConfig) => void;
  onBuyPrivateClinic: (skin: PlayerSkinConfig) => Promise<void>;
  onOpenOwnedClinic: (skin: PlayerSkinConfig) => Promise<void>;
  onJoinFriendClinic: (code: string, skin: PlayerSkinConfig) => Promise<void>;
  onExitCoopClinic: () => Promise<void>;
}

export const OnlineCoopModal: React.FC<OnlineCoopModalProps> = ({
  open,
  onClose,
  soloCash,
  ownedRoomCode,
  initialSkin,
  skinConfirmed,
  inCoopMode,
  activeRoomCode,
  activePartnerName,
  busy,
  errorMsg,
  permissionDenied,
  onSaveSkin,
  onBuyPrivateClinic,
  onOpenOwnedClinic,
  onJoinFriendClinic,
  onExitCoopClinic,
}) => {
  const {lang} = useLanguage();
  const isAr = lang === 'ar';

  const [section, setSection] = useState<ModalSection>(
    skinConfirmed ? 'LOBBY' : 'SKIN'
  );
  const [skinTab, setSkinTab] = useState<SkinCategoryTab>('IDENTITY');
  const [focusMode, setFocusMode] = useState<'full' | 'face'>('full');
  const [draftSkin, setDraftSkin] = useState<PlayerSkinConfig>(() =>
    sanitizePlayerSkin(initialSkin)
  );
  const [hasConfirmedInSession, setHasConfirmedInSession] =
    useState<boolean>(skinConfirmed);
  const [joinCode, setJoinCode] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedRules, setCopiedRules] = useState<boolean>(false);

  useEffect(() => {
    if (!open) return;
    setDraftSkin(sanitizePlayerSkin(initialSkin));
    setHasConfirmedInSession(skinConfirmed);
    setSection(inCoopMode || skinConfirmed ? 'LOBBY' : 'SKIN');
  }, [open, initialSkin, skinConfirmed, inCoopMode]);

  const {
    scrollRef: skinScrollRef,
    scrollHandlers: skinScrollHandlers,
    scrollToTop: scrollSkinToTop,
  } = useStageScroll<HTMLDivElement>(open && section === 'SKIN');
  const {scrollRef: lobbyScrollRef, scrollHandlers: lobbyScrollHandlers} =
    useStageScroll<HTMLDivElement>(open && section === 'LOBBY');

  const effectiveConfirmed = skinConfirmed || hasConfirmedInSession;
  const canAffordClinic = soloCash >= SHARED_CLINIC_PRICE;

  const currentHairOption = useMemo(
    () =>
      HAIR_STYLE_OPTIONS.find((h) => h.id === draftSkin.hairStyle) ??
      HAIR_STYLE_OPTIONS[0],
    [draftSkin.hairStyle]
  );

  const visibleHairStyles = useMemo(
    () =>
      HAIR_STYLE_OPTIONS.filter(
        (h) => h.genderHint === 'ANY' || h.genderHint === draftSkin.gender
      ),
    [draftSkin.gender]
  );

  if (!open) return null;

  const updateSkin = (patch: Partial<PlayerSkinConfig>) => {
    setDraftSkin((prev) => {
      const next = {...prev, ...patch};
      if (patch.gender && patch.gender !== prev.gender) {
        if (patch.gender === 'F') {
          next.facialHair = 'none';
          next.hairStyle = 4; // Modest Hijab default
          next.outfitStyle = 'modest_tunic';
          next.longSleeves = true;
        } else {
          next.earrings = false;
          next.hairStyle = 0; // Side Part default
          next.outfitStyle = 'scrubs_classic';
          next.longSleeves = false;
        }
      }
      return sanitizePlayerSkin(next);
    });
  };

  const handleRandomizeSkin = () => {
    const gender: 'M' | 'F' = Math.random() > 0.5 ? 'M' : 'F';
    const hairPool = HAIR_STYLE_OPTIONS.filter(
      (h) => h.genderHint === 'ANY' || h.genderHint === gender
    );
    const chosenHair = hairPool[Math.floor(Math.random() * hairPool.length)];
    const bodyChoices: PlayerBodyShape[] = ['slim', 'average', 'athletic', 'broad'];
    const faceChoices: PlayerFaceShape[] = ['oval', 'round', 'angular', 'narrow'];
    const facialChoices: PlayerFacialHair[] = [
      'none',
      'stubble',
      'mustache',
      'beard',
      'full_beard',
    ];
    const glassChoices: PlayerGlassesStyle[] = ['none', 'rect', 'round'];
    const outfitChoices: PlayerOutfitPreset[] =
      gender === 'F'
        ? ['modest_tunic', 'cardigan_blouse', 'lab_coat', 'scrubs_classic']
        : ['scrubs_classic', 'lab_coat', 'oxford_clinic', 'polo_uniform', 'knit_sweater'];

    const chosenOutfit =
      outfitChoices[Math.floor(Math.random() * outfitChoices.length)];
    const outfitMeta = OUTFIT_STYLE_OPTIONS.find((o) => o.id === chosenOutfit);

    setDraftSkin(
      sanitizePlayerSkin({
        gender,
        bodyShape: bodyChoices[Math.floor(Math.random() * bodyChoices.length)],
        faceShape: faceChoices[Math.floor(Math.random() * faceChoices.length)],
        skinTone: Math.floor(Math.random() * SKIN_TONE_OPTIONS.length),
        eyeColor: Math.floor(Math.random() * EYE_COLOR_OPTIONS.length),
        hairStyle: chosenHair.id,
        hairColor: Math.floor(Math.random() * HAIR_COLOR_OPTIONS.length),
        hijabColor: Math.floor(Math.random() * HIJAB_COLOR_OPTIONS.length),
        facialHair:
          gender === 'F'
            ? 'none'
            : facialChoices[Math.floor(Math.random() * facialChoices.length)],
        glasses: glassChoices[Math.floor(Math.random() * glassChoices.length)],
        earrings: gender === 'F' ? Math.random() > 0.45 : false,
        outfitStyle: chosenOutfit,
        longSleeves: outfitMeta?.defaultLongSleeves ?? true,
        topColor: Math.floor(Math.random() * TOP_COLOR_OPTIONS.length),
        pantsColor: Math.floor(Math.random() * PANTS_COLOR_OPTIONS.length),
        shoeColor: Math.floor(Math.random() * SHOE_COLOR_OPTIONS.length),
      })
    );
  };

  const handleConfirmSkin = () => {
    const clean = sanitizePlayerSkin(draftSkin);
    onSaveSkin(clean);
    setHasConfirmedInSession(true);
    setSection('LOBBY');
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2200);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(SHARED_ROOMS_RTDB_RULE_SNIPPET);
      setCopiedRules(true);
      window.setTimeout(() => setCopiedRules(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const displayRoomCode = activeRoomCode || ownedRoomCode || '';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="hud-coop-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-1.5 sm:p-4 select-none"
    >
      <div className="hud-coop-window w-full max-w-5xl h-[min(calc(var(--stage-h,100vh)-12px),680px)] max-h-[calc(var(--stage-h,100vh)-12px)] rounded-2xl border border-slate-800 bg-[#0B1322] text-slate-100 shadow-2xl flex flex-col overflow-hidden">
        {/* Single-Row Compact Header Bar */}
        <header className="hud-coop-header px-3 sm:px-5 py-2 sm:py-3 border-b border-slate-800 bg-[#0E182B] flex flex-nowrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0 shrink">
            <Users className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
            <h2 className="hud-coop-title-long font-display font-bold text-sm sm:text-base text-white truncate">
              {isAr
                ? 'اللعب الأونلاين والعيادة المشتركة'
                : 'Online Co-op Shared Clinic'}
            </h2>
            <h2 className="hud-coop-title-short hidden font-display font-bold text-xs text-white whitespace-nowrap">
              {isAr ? 'أونلاين' : 'Online'}
            </h2>
          </div>

          {/* Section Switcher */}
          <div className="hud-coop-switcher flex items-center gap-1 p-0.5 sm:p-1 rounded-lg bg-[#080F1D] border border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => setSection('SKIN')}
              className={`hud-coop-step-btn px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-md text-[11px] sm:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                section === 'SKIN'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? '1. السكن' : '1. Skin'}</span>
            </button>
            <button
              type="button"
              disabled={!effectiveConfirmed}
              onClick={() => setSection('LOBBY')}
              className={`hud-coop-step-btn px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-md text-[11px] sm:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                !effectiveConfirmed
                  ? 'text-slate-600 cursor-not-allowed'
                  : section === 'LOBBY'
                    ? 'bg-cyan-500 text-slate-950 cursor-pointer'
                    : 'text-slate-400 hover:text-white cursor-pointer'
              }`}
            >
              <DoorOpen className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? '2. العيادة المشتركة' : '2. Shared Clinic'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="hud-coop-close p-1.5 sm:p-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer transition-colors shrink-0"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Body */}
        {section === 'SKIN' ? (
          <div className="hud-coop-skin-grid flex-1 min-h-0 grid grid-cols-1 grid-rows-[minmax(195px,42%)_minmax(0,1fr)] sm:grid-rows-1 sm:grid-cols-[245px_minmax(0,1fr)] lg:grid-cols-[305px_minmax(0,1fr)] overflow-hidden">
            {/* Preview Column: Interactive 3D Character */}
            <div className="hud-coop-preview-col p-2.5 sm:p-4 border-b sm:border-b-0 sm:border-e border-slate-800 bg-[#08101E] flex flex-col gap-2 min-h-0 overflow-hidden">
              <div className="hud-coop-preview-bar flex items-center justify-between gap-1.5 shrink-0">
                <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0D1729] border border-slate-800 min-w-0">
                  <button
                    type="button"
                    onClick={() => setFocusMode('full')}
                    className={`hud-coop-focus-btn px-2 py-1 rounded text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      focusMode === 'full'
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {isAr ? 'كامل' : 'Full'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFocusMode('face')}
                    className={`hud-coop-focus-btn px-2 py-1 rounded text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      focusMode === 'face'
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {isAr ? 'الوجه' : 'Face'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleRandomizeSkin}
                  className="hud-coop-random-btn px-2 py-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-[10.5px] sm:text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Shuffle className="w-3 h-3 text-cyan-400 shrink-0" />
                  <span>{isAr ? 'عشوائي' : 'Random'}</span>
                </button>
              </div>

              <div className="hud-coop-preview-stage flex-1 min-h-0 w-full">
                <SkinPreview3D
                  skin={draftSkin}
                  focusMode={focusMode}
                  isAr={isAr}
                />
              </div>

              <button
                type="button"
                onClick={handleConfirmSkin}
                className="hud-coop-save-btn w-full py-2 sm:py-2.5 px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {isAr ? 'حفظ السكن والمتابعة' : 'Save Skin & Continue'}
                </span>
              </button>
            </div>

            {/* Controls Column: Skin Customization Options */}
            <div className="hud-coop-controls-col flex flex-col min-h-0 h-full overflow-hidden">
              {/* Category Sub-Tabs (Always 3 Even Tabs — Zero Cutoff) */}
              <div className="hud-coop-subtabs px-3 sm:px-4 py-2 border-b border-slate-800/80 grid grid-cols-3 gap-1.5 shrink-0 bg-[#0D1628]">
                {(
                  [
                    {
                      id: 'IDENTITY',
                      ar: 'الجسم والوجه',
                      en: 'Body & Face',
                      icon: User,
                    },
                    {
                      id: 'FACE_HAIR',
                      ar: 'العين والشعر',
                      en: 'Eyes & Hair',
                      icon: Eye,
                    },
                    {
                      id: 'OUTFIT',
                      ar: 'الملابس',
                      en: 'Clothing',
                      icon: Shirt,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = skinTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setSkinTab(tab.id);
                        scrollSkinToTop();
                        if (tab.id === 'FACE_HAIR') setFocusMode('face');
                        if (tab.id === 'OUTFIT') setFocusMode('full');
                      }}
                      className={`hud-coop-subtab px-2 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors min-w-0 ${
                        active
                          ? 'bg-slate-800 text-cyan-300 border border-cyan-500/45'
                          : 'text-slate-400 hover:text-slate-200 border border-slate-800/70 bg-[#0B1322]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{isAr ? tab.ar : tab.en}</span>
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Options */}
              <div
                ref={skinScrollRef}
                {...skinScrollHandlers}
                className="hud-coop-controls-scroll stage-scroll-area flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-4"
              >
                {!effectiveConfirmed && (
                  <p className="hud-coop-intro text-[11px] sm:text-xs text-cyan-200/90 leading-relaxed pb-2 border-b border-slate-800">
                    {isAr
                      ? 'حدّد شكل شخصيتك أولاً — سيراك صديقك بهذا الشكل مباشرة داخل العيادة المشتركة.'
                      : 'Customize your radiographer look first — your friend sees this 3D character live in the shared clinic.'}
                  </p>
                )}

                {skinTab === 'IDENTITY' && (
                  <>
                    {/* Gender */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                        {isAr ? 'الجنس' : 'Gender'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            {id: 'M', ar: 'ذكر', en: 'Male'},
                            {id: 'F', ar: 'أنثى', en: 'Female'},
                          ] as const
                        ).map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => updateSkin({gender: g.id})}
                            className={`hud-coop-opt-btn py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                              draftSkin.gender === g.id
                                ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                : 'border-slate-800 bg-[#0E182B] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {isAr ? g.ar : g.en}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Body Shape */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                        {isAr ? 'شكل الجسم' : 'Body Shape'}
                      </label>
                      <div className="hud-coop-choice-grid grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {BODY_SHAPE_OPTIONS.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => {
                              setFocusMode('full');
                              updateSkin({bodyShape: b.id});
                            }}
                            className={`hud-coop-opt-btn py-2 px-2 rounded-lg border text-xs font-semibold truncate cursor-pointer transition-colors ${
                              draftSkin.bodyShape === b.id
                                ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                : 'border-slate-800 bg-[#0E182B] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {isAr ? b.labelAr : b.labelEn}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Face Shape */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                        {isAr ? 'شكل الوجه' : 'Face Shape'}
                      </label>
                      <div className="hud-coop-choice-grid grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {FACE_SHAPE_OPTIONS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setFocusMode('face');
                              updateSkin({faceShape: f.id});
                            }}
                            className={`hud-coop-opt-btn py-2 px-2 rounded-lg border text-xs font-semibold truncate cursor-pointer transition-colors ${
                              draftSkin.faceShape === f.id
                                ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                : 'border-slate-800 bg-[#0E182B] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {isAr ? f.labelAr : f.labelEn}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Skin Tone */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                        {isAr ? 'لون البشرة' : 'Skin Tone'}
                      </label>
                      <div className="hud-coop-swatch-grid grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {SKIN_TONE_OPTIONS.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => updateSkin({skinTone: st.id})}
                            className={`hud-coop-swatch-btn p-1.5 sm:p-2 rounded-lg border flex flex-col items-center justify-center gap-1 min-w-0 cursor-pointer transition-colors ${
                              draftSkin.skinTone === st.id
                                ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                : 'border-slate-800 bg-[#0E182B] text-slate-400 hover:border-slate-700'
                            }`}
                          >
                            <span
                              className="w-6 h-6 rounded-full border border-white/25 shrink-0"
                              style={{backgroundColor: st.swatch}}
                            />
                            <span className="text-[10px] font-medium truncate max-w-full">
                              {isAr ? st.labelAr : st.labelEn}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {skinTab === 'FACE_HAIR' && (
                  <>
                    {/* Eye Color */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                        {isAr ? 'لون العين' : 'Eye Color'}
                      </label>
                      <div className="hud-coop-swatch-grid grid grid-cols-4 sm:grid-cols-7 gap-2">
                        {EYE_COLOR_OPTIONS.map((eye) => (
                          <button
                            key={eye.id}
                            type="button"
                            onClick={() => {
                              setFocusMode('face');
                              updateSkin({eyeColor: eye.id});
                            }}
                            className={`hud-coop-swatch-btn p-1.5 rounded-lg border flex flex-col items-center justify-center gap-1 min-w-0 cursor-pointer transition-colors ${
                              draftSkin.eyeColor === eye.id
                                ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                : 'border-slate-800 bg-[#0E182B] text-slate-400 hover:border-slate-700'
                            }`}
                          >
                            <span
                              className="w-6 h-6 rounded-full border-2 border-slate-200/40 shrink-0"
                              style={{backgroundColor: eye.swatch}}
                            />
                            <span className="text-[10px] truncate max-w-full">
                              {isAr ? eye.labelAr : eye.labelEn}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Hair Style */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                        {isAr ? 'شكل الشعر / الحجاب' : 'Hair Style'}
                      </label>
                      <div className="hud-coop-choice-grid-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {visibleHairStyles.map((hs) => (
                          <button
                            key={hs.id}
                            type="button"
                            onClick={() => updateSkin({hairStyle: hs.id})}
                            className={`hud-coop-opt-btn py-2 px-2.5 rounded-lg border text-xs font-semibold truncate cursor-pointer transition-colors ${
                              draftSkin.hairStyle === hs.id
                                ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                : 'border-slate-800 bg-[#0E182B] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {isAr ? hs.labelAr : hs.labelEn}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Hair Color OR Hijab Color */}
                    {currentHairOption.usesHijab ? (
                      <div className="space-y-1.5">
                        <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                          {isAr ? 'لون الحجاب' : 'Hijab Color'}
                        </label>
                        <div className="hud-coop-swatch-grid grid grid-cols-4 sm:grid-cols-6 gap-2">
                          {HIJAB_COLOR_OPTIONS.map((hc) => (
                            <button
                              key={hc.id}
                              type="button"
                              onClick={() => updateSkin({hijabColor: hc.id})}
                              className={`hud-coop-swatch-btn p-1.5 rounded-lg border flex flex-col items-center justify-center gap-1 min-w-0 cursor-pointer transition-colors ${
                                draftSkin.hijabColor === hc.id
                                  ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                  : 'border-slate-800 bg-[#0E182B] text-slate-400'
                              }`}
                            >
                              <span
                                className="w-6 h-6 rounded-full border border-white/25 shrink-0"
                                style={{backgroundColor: hc.swatch}}
                              />
                              <span className="text-[10px] truncate max-w-full">
                                {isAr ? hc.labelAr : hc.labelEn}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                          {isAr ? 'لون الشعر' : 'Hair Color'}
                        </label>
                        <div className="hud-coop-swatch-grid grid grid-cols-4 sm:grid-cols-6 gap-2">
                          {HAIR_COLOR_OPTIONS.map((hc) => (
                            <button
                              key={hc.id}
                              type="button"
                              onClick={() => updateSkin({hairColor: hc.id})}
                              className={`hud-coop-swatch-btn p-1.5 rounded-lg border flex flex-col items-center justify-center gap-1 min-w-0 cursor-pointer transition-colors ${
                                draftSkin.hairColor === hc.id
                                  ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                  : 'border-slate-800 bg-[#0E182B] text-slate-400'
                              }`}
                            >
                              <span
                                className="w-6 h-6 rounded-full border border-white/25 shrink-0"
                                style={{backgroundColor: hc.swatch}}
                              />
                              <span className="text-[10px] truncate max-w-full">
                                {isAr ? hc.labelAr : hc.labelEn}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Facial Hair (Male) */}
                    {draftSkin.gender === 'M' && (
                      <div className="space-y-1.5">
                        <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                          {isAr ? 'اللحية والشارب' : 'Facial Hair'}
                        </label>
                        <div className="hud-coop-choice-grid-3 grid grid-cols-3 sm:grid-cols-5 gap-2">
                          {FACIAL_HAIR_OPTIONS.map((fh) => (
                            <button
                              key={fh.id}
                              type="button"
                              onClick={() => updateSkin({facialHair: fh.id})}
                              className={`hud-coop-opt-btn py-2 px-2 rounded-lg border text-xs font-semibold truncate cursor-pointer transition-colors ${
                                draftSkin.facialHair === fh.id
                                  ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                  : 'border-slate-800 bg-[#0E182B] text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {isAr ? fh.labelAr : fh.labelEn}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Eyewear & Earrings */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                          {isAr ? 'النظارات الطبية' : 'Eyeglasses'}
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {GLASSES_OPTIONS.map((gl) => (
                            <button
                              key={gl.id}
                              type="button"
                              onClick={() => updateSkin({glasses: gl.id})}
                              className={`hud-coop-opt-btn py-2 px-1.5 rounded-lg border text-[11px] font-semibold truncate cursor-pointer transition-colors ${
                                draftSkin.glasses === gl.id
                                  ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                  : 'border-slate-800 bg-[#0E182B] text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {isAr ? gl.labelAr : gl.labelEn}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                          {isAr ? 'تفاصيل إضافية' : 'Face Accessories'}
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            updateSkin({earrings: !draftSkin.earrings})
                          }
                          className={`hud-coop-opt-btn w-full py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                            draftSkin.earrings
                              ? 'border-cyan-400 bg-cyan-500/15 text-white'
                              : 'border-slate-800 bg-[#0E182B] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <span className="truncate">
                            {isAr ? 'أقراط لؤلؤية' : 'Pearl Earrings'}
                          </span>
                          <span className="shrink-0">
                            {draftSkin.earrings
                              ? isAr
                                ? 'مفعّل'
                                : 'On'
                              : isAr
                                ? 'إيقاف'
                                : 'Off'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {skinTab === 'OUTFIT' && (
                  <>
                    {/* Outfit Style */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                        {isAr ? 'نوع الملابس' : 'Clothing Style'}
                      </label>
                      <div className="hud-coop-choice-grid-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {OUTFIT_STYLE_OPTIONS.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() =>
                              updateSkin({
                                outfitStyle: o.id,
                                longSleeves: o.defaultLongSleeves,
                              })
                            }
                            className={`hud-coop-opt-btn py-2 px-2 rounded-lg border text-xs font-semibold truncate cursor-pointer transition-colors ${
                              draftSkin.outfitStyle === o.id
                                ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                : 'border-slate-800 bg-[#0E182B] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {isAr ? o.labelAr : o.labelEn}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Sleeve Length */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                        {isAr ? 'طول الأكمام' : 'Sleeve Length'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => updateSkin({longSleeves: false})}
                          className={`hud-coop-opt-btn py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                            !draftSkin.longSleeves
                              ? 'border-cyan-400 bg-cyan-500/15 text-white'
                              : 'border-slate-800 bg-[#0E182B] text-slate-400'
                          }`}
                        >
                          {isAr ? 'كم قصير' : 'Short Sleeves'}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateSkin({longSleeves: true})}
                          className={`hud-coop-opt-btn py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                            draftSkin.longSleeves
                              ? 'border-cyan-400 bg-cyan-500/15 text-white'
                              : 'border-slate-800 bg-[#0E182B] text-slate-400'
                          }`}
                        >
                          {isAr ? 'كم طويل' : 'Long Sleeves'}
                        </button>
                      </div>
                    </div>

                    {/* Top Color */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                        {isAr ? 'لون الملابس العلوية / السكراب' : 'Top / Scrubs Color'}
                      </label>
                      <div className="hud-coop-swatch-grid grid grid-cols-4 sm:grid-cols-5 gap-2">
                        {TOP_COLOR_OPTIONS.map((tc) => (
                          <button
                            key={tc.id}
                            type="button"
                            onClick={() => updateSkin({topColor: tc.id})}
                            className={`hud-coop-swatch-btn p-1.5 rounded-lg border flex flex-col items-center justify-center gap-1 min-w-0 cursor-pointer transition-colors ${
                              draftSkin.topColor === tc.id
                                ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                : 'border-slate-800 bg-[#0E182B] text-slate-400'
                            }`}
                          >
                            <span
                              className="w-6 h-6 rounded-full border border-white/25 shrink-0"
                              style={{backgroundColor: tc.swatch}}
                            />
                            <span className="text-[10px] truncate max-w-full">
                              {isAr ? tc.labelAr : tc.labelEn}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Pants Color */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                        {isAr ? 'لون البنطال' : 'Pants Color'}
                      </label>
                      <div className="hud-coop-swatch-grid grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {PANTS_COLOR_OPTIONS.map((pc) => (
                          <button
                            key={pc.id}
                            type="button"
                            onClick={() => updateSkin({pantsColor: pc.id})}
                            className={`hud-coop-swatch-btn p-1.5 rounded-lg border flex flex-col items-center justify-center gap-1 min-w-0 cursor-pointer transition-colors ${
                              draftSkin.pantsColor === pc.id
                                ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                : 'border-slate-800 bg-[#0E182B] text-slate-400'
                            }`}
                          >
                            <span
                              className="w-6 h-6 rounded-full border border-white/25 shrink-0"
                              style={{backgroundColor: pc.swatch}}
                            />
                            <span className="text-[10px] truncate max-w-full">
                              {isAr ? pc.labelAr : pc.labelEn}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Shoe Color */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] sm:text-xs font-bold text-slate-300 block">
                        {isAr ? 'لون الحذاء' : 'Shoes Color'}
                      </label>
                      <div className="hud-coop-swatch-grid grid grid-cols-4 sm:grid-cols-5 gap-2">
                        {SHOE_COLOR_OPTIONS.map((sc) => (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => updateSkin({shoeColor: sc.id})}
                            className={`hud-coop-swatch-btn p-1.5 rounded-lg border flex flex-col items-center justify-center gap-1 min-w-0 cursor-pointer transition-colors ${
                              draftSkin.shoeColor === sc.id
                                ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                : 'border-slate-800 bg-[#0E182B] text-slate-400'
                            }`}
                          >
                            <span
                              className="w-6 h-6 rounded-full border border-white/25 shrink-0"
                              style={{backgroundColor: sc.swatch}}
                            />
                            <span className="text-[10px] truncate max-w-full">
                              {isAr ? sc.labelAr : sc.labelEn}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* LOBBY SECTION */
          <div
            ref={lobbyScrollRef}
            {...lobbyScrollHandlers}
            className="hud-coop-lobby-scroll stage-scroll-area flex-1 min-h-0 overflow-y-auto p-3 sm:p-6 space-y-3 sm:space-y-5"
          >
            {/* Active Co-Op Banner when currently inside a shared clinic */}
            {inCoopMode && activeRoomCode && (
              <div className="hud-coop-active-banner rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-emerald-200 flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="truncate">
                      {isAr
                        ? 'أنت حالياً داخل العيادة المشتركة'
                        : 'You are currently in a Shared Clinic'}
                    </span>
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-300 flex flex-wrap items-center gap-2">
                    <span>{isAr ? 'رمز الغرفة:' : 'Room Code:'}</span>
                    <span
                      dir="ltr"
                      className="font-mono-num font-bold text-cyan-300 tracking-widest text-xs sm:text-sm"
                    >
                      {activeRoomCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {activePartnerName
                        ? isAr
                          ? `الشريك: ${activePartnerName}`
                          : `Partner: ${activePartnerName}`
                        : isAr
                          ? 'بانتظار دخول صديقك...'
                          : 'Waiting for your friend...'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyCode(activeRoomCode)}
                    className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] sm:text-xs font-bold text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {copiedCode ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <ClipboardCopy className="w-3.5 h-3.5 text-cyan-400" />
                    )}
                    <span>
                      {copiedCode
                        ? isAr
                          ? 'تم النسخ'
                          : 'Copied'
                        : isAr
                          ? 'نسخ الرمز'
                          : 'Copy Code'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onExitCoopClinic()}
                    className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] sm:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>
                      {isAr
                        ? 'الخروج للفردي'
                        : 'Exit to Solo'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Shared Economy Rules Summary */}
            <div className="hud-coop-rules-bar flex items-center justify-between gap-3 pb-2.5 sm:pb-3 border-b border-slate-800 text-xs text-slate-300">
              <div className="space-y-0.5 min-w-0">
                <div className="font-bold text-white text-xs sm:text-sm">
                  {isAr
                    ? 'نظام العيادة المشتركة (البداية من الصفر مع صديقك)'
                    : 'Shared Clinic Rules (Fresh Start Together)'}
                </div>
                <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                  {isAr
                    ? 'الأموال والأفلام والمعدات مشتركة من الصفر، وعند الخروج تعود أموالك الفردية كما هي.'
                    : 'Cash, films, and upgrades start fresh together. Leaving restores your solo clinic untouched.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSection('SKIN')}
                className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-700 bg-[#0E182B] hover:bg-slate-800 text-cyan-300 text-[11px] sm:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0"
              >
                <User className="w-3.5 h-3.5" />
                <span>{isAr ? 'تعديل السكن' : 'Edit Skin'}</span>
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200 font-medium">
                {errorMsg}
              </div>
            )}

            {permissionDenied && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-3 sm:p-4 space-y-2">
                <div className="flex items-start gap-2 text-amber-200 text-xs">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 min-w-0">
                    <div className="font-bold text-amber-100">
                      {isAr
                        ? 'مطلوب تفعيل قاعدة sharedRooms في Firebase Realtime Database'
                        : 'Publish the sharedRooms rule in Firebase Realtime Database'}
                    </div>
                    <p className="text-amber-200/85">
                      {isAr
                        ? 'افتح Firebase Console → Realtime Database → Rules وأضف قاعدة sharedRooms التالية ثم اضغط Publish:'
                        : 'Open Firebase Console → Realtime Database → Rules, add this sharedRooms block next to clinics, and click Publish:'}
                    </p>
                  </div>
                </div>
                <pre
                  dir="ltr"
                  className="p-2 rounded-lg bg-[#070C16] border border-slate-800 text-[10.5px] font-mono text-cyan-200 overflow-x-auto select-all"
                >
                  {SHARED_ROOMS_RTDB_RULE_SNIPPET}
                </pre>
                <button
                  type="button"
                  onClick={() => void handleCopyRules()}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedRules ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <ClipboardCopy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedRules
                      ? isAr
                        ? 'تم نسخ القاعدة'
                        : 'Copied'
                      : isAr
                        ? 'نسخ قاعدة sharedRooms'
                        : 'Copy sharedRooms Rule'}
                  </span>
                </button>
              </div>
            )}

            {/* Two-Column Action Cards: Host (Buy/Open) vs Join Friend */}
            <div className="hud-coop-lobby-grid grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 items-stretch">
              {/* Card 1: Buy or Open Private Shared Clinic */}
              <div className="hud-coop-card rounded-xl border border-slate-800 bg-[#0E182B] p-3.5 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4 min-w-0">
                <div className="space-y-2.5 sm:space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-sm sm:text-base text-white truncate">
                      {ownedRoomCode
                        ? isAr
                          ? 'عيادتك الخاصة المشتركة'
                          : 'Your Private Shared Clinic'
                        : isAr
                          ? 'شراء عيادة خاصة أونلاين'
                          : 'Buy Private Shared Clinic'}
                    </h3>
                    <span className="font-mono-num font-bold text-xs sm:text-sm text-emerald-400 whitespace-nowrap shrink-0">
                      {ownedRoomCode
                        ? isAr
                          ? 'مملوكة'
                          : 'Owned'
                        : `$${SHARED_CLINIC_PRICE.toLocaleString('en-US')}`}
                    </span>
                  </div>

                  {ownedRoomCode ? (
                    <>
                      <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                        {isAr
                          ? 'افتح عيادتك وشارك الرمز مع صديقك ليدخل معك إلى نفس الغرفة:'
                          : 'Open your clinic and share this room code with your friend:'}
                      </p>

                      <div className="rounded-xl border border-cyan-500/30 bg-[#08101E] p-2.5 sm:p-3.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] sm:text-[11px] text-slate-400">
                            {isAr ? 'رمز العيادة الخاص بك' : 'Your Clinic Code'}
                          </div>
                          <div
                            dir="ltr"
                            className="font-mono-num text-base sm:text-xl font-extrabold tracking-[0.2em] text-cyan-300 mt-0.5 truncate"
                          >
                            {displayRoomCode}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleCopyCode(displayRoomCode)}
                          className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] sm:text-xs font-bold text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          {copiedCode ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <ClipboardCopy className="w-3.5 h-3.5 text-cyan-400" />
                          )}
                          <span>
                            {copiedCode
                              ? isAr
                                ? 'نُسخ'
                                : 'Copied'
                              : isAr
                                ? 'نسخ'
                                : 'Copy'}
                          </span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                        {isAr
                          ? 'اشترِ عيادة أونلاين خاصة مقابل 10,000 دولار لتحصل على رمز غرفة دائم للعب مع صديقك.'
                          : 'Buy your own private clinic for $10,000 to get a permanent code for co-op play.'}
                      </p>

                      <div className="flex items-center justify-between text-[11px] sm:text-xs py-2 px-3 rounded-lg bg-[#08101E] border border-slate-800">
                        <span className="text-slate-400">
                          {isAr ? 'رصيدك الفردي الحالي' : 'Your Solo Cash'}
                        </span>
                        <span
                          className={`font-mono-num font-bold flex items-center gap-1 ${
                            canAffordClinic
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          <Coins className="w-3.5 h-3.5" />
                          ${soloCash.toLocaleString('en-US')}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {ownedRoomCode ? (
                  <button
                    type="button"
                    disabled={busy || inCoopMode}
                    onClick={() => void onOpenOwnedClinic(draftSkin)}
                    className="hud-coop-cta-btn w-full py-2.5 px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <DoorOpen className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {busy
                        ? isAr
                          ? 'جاري فتح العيادة...'
                          : 'Opening Clinic...'
                        : inCoopMode
                          ? isAr
                            ? 'أنت داخل عيادة مشتركة حالياً'
                            : 'Already in Shared Clinic'
                          : isAr
                            ? 'فتح العيادة المشتركة والدخول'
                            : 'Open & Enter Shared Clinic'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy || !canAffordClinic || inCoopMode}
                    onClick={() => void onBuyPrivateClinic(draftSkin)}
                    className="hud-coop-cta-btn w-full py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Coins className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {busy
                        ? isAr
                          ? 'جاري الشراء وإنشاء الرمز...'
                          : 'Purchasing & Creating Code...'
                        : canAffordClinic
                          ? isAr
                            ? 'شراء العيادة الخاصة ($10,000)'
                            : 'Buy Private Clinic ($10,000)'
                          : isAr
                            ? `تحتاج $${(SHARED_CLINIC_PRICE - soloCash).toLocaleString('en-US')} إضافية`
                            : `Need $${(SHARED_CLINIC_PRICE - soloCash).toLocaleString('en-US')} more`}
                    </span>
                  </button>
                )}
              </div>

              {/* Card 2: Join Friend's Shared Clinic */}
              <div className="hud-coop-card rounded-xl border border-slate-800 bg-[#0E182B] p-3.5 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4 min-w-0">
                <div className="space-y-2.5 sm:space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-sm sm:text-base text-white truncate">
                      {isAr
                        ? 'الدخول إلى عيادة صديقك'
                        : "Join a Friend's Clinic"}
                    </h3>
                    <KeyRound className="w-4 h-4 text-cyan-400 shrink-0" />
                  </div>

                  <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                    {isAr
                      ? 'اطلب من صديقك فتح عيادته أولاً، ثم اكتب رمز الغرفة هنا واضغط دخول:'
                      : 'Ask your friend to open their clinic first, then enter their room code below:'}
                  </p>

                  <div className="space-y-1">
                    <label
                      htmlFor="coop-room-code-input"
                      className="text-[11px] sm:text-xs font-semibold text-slate-300 block"
                    >
                      {isAr ? 'كود العيادة المشتركة' : 'Shared Clinic Code'}
                    </label>
                    <input
                      id="coop-room-code-input"
                      type="text"
                      dir="ltr"
                      inputMode="text"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      spellCheck={false}
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) =>
                        setJoinCode(normalizeRoomCode(e.target.value))
                      }
                      placeholder="XR4K9M"
                      disabled={inCoopMode || busy}
                      className="hud-coop-code-input w-full rounded-xl border border-slate-700 bg-[#08101E] px-3 py-2 sm:py-3 text-center font-mono-num text-base sm:text-lg font-extrabold tracking-[0.22em] text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-400 disabled:opacity-50"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy || inCoopMode || joinCode.length < 4}
                  onClick={() => void onJoinFriendClinic(joinCode, draftSkin)}
                  className="hud-coop-cta-btn w-full py-2.5 px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {busy
                      ? isAr
                        ? 'جاري الاتصال بالعيادة...'
                        : 'Joining Clinic...'
                      : isAr
                        ? 'دخول العيادة المشتركة'
                        : 'Join Shared Clinic'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
