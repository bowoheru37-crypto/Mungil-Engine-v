import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Moon,
  Play,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Users,
  Volume2,
  VolumeX,
  Wand2,
  Wrench
} from 'lucide-react';
import { GameCanvasRenderers } from '../canvas/gameCanvasRenderers';
import { ArtStyles } from '../engine/artStyles';
import { ENGINE_REFERENCE_PATTERNS } from '../engine/catalogs';
import { Generators } from '../engine/generators';
import { I18n } from '../engine/i18n';
import { VEHICLE_CLASS_SPECS } from '../engine/racingGarage';
import { SoundEngine } from '../engine/soundEngine';
import {
  AiPlayMode,
  ArtStyleId,
  CharacterAnimState,
  DEVICE_TIERS,
  EnginePatternId,
  LANGUAGE_OPTIONS,
  RENDER_MODES,
  RenderMode
} from '../engine/types';
import { useEngineStore } from '../state/useEngineStore';
import { ActionButton, Card, FilterChip } from './ui/Primitives';

const DEMO_POSES: CharacterAnimState[] = ['idle', 'walk', 'jump', 'attack', 'dash'];

type MobileTabId = 'buat' | 'edit' | 'optima' | 'bagikan';

const QUICK_REFINE_ACTIONS: { label: string; instruction: string }[] = [
  { label: 'Optimasi Itel A70', instruction: 'optimasi untuk itel a70 eco 30 fps' },
  { label: 'Hujan Neon', instruction: 'ubah ke hujan malam cyberpunk neon' },
  { label: '1v1 Frame Duel', instruction: 'ubah ke duel 1v1 boss arena anime' },
  { label: 'Visual Story', instruction: 'ubah ke cerita visual novel watercolor' },
  { label: 'Perbaiki & Polish', instruction: 'perbaiki hitbox polish dan percepat dash' }
];

export const LandingScreen: React.FC = () => {
  const {
    state,
    lastForgeBundle,
    snapshotHistory,
    lastProjectDiffs,
    runtimeCaps,
    openStudioTab,
    openTitleStage,
    startOrRestartLevel,
    forgeInstaplayPrompt,
    refineActiveGame,
    rollbackLastEdit,
    getSharePayload,
    getShareableGameUrl,
    shareActiveGame,
    loadProgress,
    setDeviceTier,
    updateSettings,
    exportFile,
    copyText,
    showBanner
  } = useEngineStore();

  const tr = I18n.t(state.lang);
  const [mobileTab, setMobileTab] = useState<MobileTabId>('buat');
  const [promptText, setPromptText] = useState(
    'Action Platformer Petualangan Desa Fajar dengan Dash Parry'
  );
  const [refineText, setRefineText] = useState('');
  const [selectedEngine, setSelectedEngine] = useState<EnginePatternId>(
    lastForgeBundle?.enginePattern ?? 'godot'
  );
  const [dimMode, setDimMode] = useState<RenderMode>(state.renderMode);
  const [pickStyle, setPickStyle] = useState<ArtStyleId>(state.styleId);
  const [pickAi, setPickAi] = useState<AiPlayMode>('coop');
  const [showAdvancedOpts, setShowAdvancedOpts] = useState(false);
  const [preview3D, setPreview3D] = useState(true);
  const [poseIdx, setPoseIdx] = useState(0);

  const sharePayload = getSharePayload();
  const shareUrl = getShareableGameUrl(true);
  const socialTargets = useMemo(
    () => Generators.buildSocialShareTargets(sharePayload, shareUrl),
    [sharePayload, shareUrl]
  );

  // Ref-driven preview canvas loop: zero React setState per frame
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewConfigRef = useRef({
    styleId: state.styleId,
    customPalettes: state.customPalettes,
    styleOverrides: state.styleOverrides,
    activeLevel: state.activeLevel,
    weather: state.weather,
    customCharacter: state.customCharacter,
    dprCap: state.deviceProfile.dprCap,
    targetFps: state.deviceProfile.targetFps,
    preview3D,
    poseIdx
  });
  previewConfigRef.current = {
    styleId: state.styleId,
    customPalettes: state.customPalettes,
    styleOverrides: state.styleOverrides,
    activeLevel: state.activeLevel,
    weather: state.weather,
    customCharacter: state.customCharacter,
    dprCap: state.deviceProfile.dprCap,
    targetFps: state.deviceProfile.targetFps,
    preview3D,
    poseIdx
  };

  useEffect(() => {
    let rafId = 0;
    let lastMs = performance.now();
    let lastDrawMs = 0;
    let animTime = 0;

    const tick = (nowMs: number) => {
      const cfg = previewConfigRef.current;
      const frameBudgetMs = cfg.targetFps <= 32 ? 33.3 : 16.6;
      if (nowMs - lastDrawMs < frameBudgetMs * 0.85) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastDrawMs = nowMs;
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      animTime += dt;

      const canvas = previewCanvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width >= 2 && rect.height >= 2) {
          const dpr = Math.min(window.devicePixelRatio || 1, cfg.dprCap);
          const targetW = Math.round(rect.width * dpr);
          const targetH = Math.round(rect.height * dpr);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const style = ArtStyles.getStyleSpec(cfg.styleId, cfg.customPalettes);
            ctx.save();
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const w = rect.width;
            const h = rect.height;
            const skyTop = ArtStyles.applyStyleTint(
              cfg.activeLevel === 3 ? '#0A0714' : cfg.activeLevel === 2 ? '#0F172A' : style.palette[0],
              cfg.styleOverrides
            );
            const skyBot = ArtStyles.applyStyleTint(
              cfg.activeLevel === 3 ? '#1E1133' : cfg.activeLevel === 2 ? '#1E3A5F' : '#D9F2FF',
              cfg.styleOverrides
            );
            const grad = ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, skyTop);
            grad.addColorStop(1, skyBot);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            GameCanvasRenderers.drawMode7Horizon(
              ctx,
              w,
              h - 68,
              h - 34,
              animTime * 48,
              style,
              cfg.activeLevel,
              cfg.styleOverrides
            );
            GameCanvasRenderers.drawGroundTile(ctx, 0, h - 36, w, 36, style, cfg.activeLevel, cfg.styleOverrides);
            GameCanvasRenderers.drawTreeAsset(ctx, 58, h - 36, 0.85, style, cfg.styleOverrides);
            GameCanvasRenderers.drawGateAsset(ctx, w - 68, h - 98, 36, 62, true, style, animTime, cfg.styleOverrides);
            GameCanvasRenderers.drawBowoCharacter(
              ctx,
              w * 0.36,
              h - 54,
              26,
              style,
              DEMO_POSES[cfg.poseIdx % DEMO_POSES.length],
              1,
              animTime,
              cfg.preview3D,
              cfg.preview3D ? Math.sin(animTime * 1.4) * 0.45 : 0.28,
              -0.12,
              cfg.styleOverrides,
              cfg.customCharacter
            );
            GameCanvasRenderers.drawEnemyEntity(
              ctx,
              cfg.activeLevel === 3 ? 'boss_kala' : 'slime',
              w * 0.65,
              h - (cfg.activeLevel === 3 ? 60 : 48),
              cfg.activeLevel === 3 ? 21 : 14,
              style,
              animTime,
              0,
              Math.sin(animTime * 2) > 0.4 ? 0.5 : 0,
              0,
              2,
              cfg.styleOverrides
            );

            if (cfg.weather === 'Hujan') {
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
              ctx.lineWidth = 1.2;
              for (let i = 0; i < 16; i++) {
                const rx = ((i * 39 + animTime * 90) % w);
                const ry = ((i * 27 + animTime * 220) % (h - 24));
                ctx.beginPath();
                ctx.moveTo(rx, ry);
                ctx.lineTo(rx - 4, ry + 10);
                ctx.stroke();
              }
            } else if (cfg.weather === 'Salju') {
              ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
              for (let i = 0; i < 14; i++) {
                const sx = ((i * 47 + Math.sin(animTime + i) * 14) % w);
                const sy = ((i * 29 + animTime * 48) % (h - 20));
                ctx.fillRect(sx, sy, 2.5, 2.5);
              }
            }
            ctx.restore();
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const activeEngineSpec =
    ENGINE_REFERENCE_PATTERNS.find((e) => e.id === (lastForgeBundle?.enginePattern ?? selectedEngine)) ??
    ENGINE_REFERENCE_PATTERNS[0];

  const handleSelectEngine = (id: EnginePatternId) => {
    SoundEngine.playSfx('ui_click');
    const pat = ENGINE_REFERENCE_PATTERNS.find((e) => e.id === id);
    if (!pat) return;
    setSelectedEngine(id);
    setPromptText(pat.samplePrompt);
    setDimMode(pat.recommendedRenderMode);
    setPickStyle(pat.recommendedStyleId);
  };

  const handleRefine = (instructionText: string) => {
    const clean = instructionText.trim() || 'perbaiki dan optimasi itel a70';
    SoundEngine.playSfx('ui_tab');
    const res = refineActiveGame(clean);
    setSelectedEngine(res.bundle.enginePattern);
    setDimMode(res.updates.renderMode);
    setPickStyle(res.updates.styleId);
    setPickAi(res.updates.aiMode);
    setRefineText('');
  };

  const handleDownloadHtml = () => {
    const style = ArtStyles.getStyleSpec(state.styleId, state.customPalettes);
    const html = Generators.buildStandalonePlayableHtml({
      title: state.gameName,
      genreId: state.activeGenreId,
      stylePalette: style.palette,
      level: state.activeLevel,
      bytecodeSrc: state.customBytecodeSrc,
      weather: state.weather,
      speedMul: state.speedMul,
      gravityMul: state.gravityMul,
      enginePattern: lastForgeBundle?.enginePattern ?? selectedEngine,
      worldVariation: state.activeWorldVariation ?? null,
      racingContract: state.activeRacingContract ?? null
    });
    const slug = state.gameName.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24) || 'mungil_game';
    exportFile(`${slug}_playable.html`, html, 'text/html');
  };

  return (
    <div
      className="min-h-screen pb-24 md:pb-10"
      style={{ backgroundColor: 'var(--me-bg)', color: 'var(--me-text)' }}
    >
      {/* Clean 3-Zone Sticky Header (h-14 on mobile = 6.6% of 844px) */}
      <header
        className="sticky top-0 z-30 border-b"
        style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-border)' }}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-4">
          <div className="min-w-0">
            <h1 className="font-display truncate text-base font-bold sm:text-lg" style={{ color: 'var(--me-text)' }}>
              Mungil Engine
            </h1>
            <p className="tabular-nums truncate text-[11px]" style={{ color: 'var(--me-text-muted)' }}>
              {state.isOnline ? tr.onlineBadge : tr.offlineBadge} · {state.deviceProfile.activeTier.toUpperCase()}{' '}
              {state.deviceProfile.targetFps} FPS
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              aria-label="Toggle Sound"
              onClick={() => {
                SoundEngine.playSfx('ui_toggle');
                updateSettings((s) => ({ ...s, muted: !s.muted }));
              }}
              className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--me-surface-variant)',
                borderColor: 'var(--me-border)',
                color: 'var(--me-text)'
              }}
            >
              {state.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              aria-label="Toggle Theme"
              onClick={() => {
                SoundEngine.playSfx('ui_toggle');
                updateSettings((s) => ({ ...s, darkTheme: !s.darkTheme }));
              }}
              className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--me-surface-variant)',
                borderColor: 'var(--me-border)',
                color: 'var(--me-text)'
              }}
            >
              {state.darkTheme ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <ActionButton
              variant="outline"
              onClick={() => {
                SoundEngine.playSfx('ui_click');
                openStudioTab('play');
              }}
              className="min-h-11 whitespace-nowrap px-3"
            >
              <Wrench className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{tr.openStudio}</span>
              <span className="sm:hidden">Studio</span>
            </ActionButton>
            <ActionButton
              onClick={() => {
                SoundEngine.playSfx('ui_click');
                startOrRestartLevel(state.activeLevel);
              }}
              className="min-h-11 whitespace-nowrap px-3.5"
            >
              <Play className="h-4 w-4 shrink-0 fill-current" />
              <span>Play</span>
            </ActionButton>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3 pt-4 sm:px-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* LEFT COLUMN: 1-Prompt Creator, Refine/Fix/Optimize, & Chapters */}
          <div className="space-y-4 lg:col-span-7">
            {/* BUAT TAB (Always visible on desktop, visible on mobile 'buat') */}
            <section className={mobileTab === 'buat' ? 'block space-y-4' : 'hidden space-y-4 md:block'}>
              <Card className="space-y-3.5">
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-bold sm:text-xl">
                    Buat Game Dari 1 Prompt
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--me-text-muted)' }}>
                    8 Arsitektur Game Terpadu (2D / 2.5D / 3D) — optimal untuk HP Itel A70
                  </p>
                </div>

                {/* 8-Engine Quick Selector */}
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5 md:flex-wrap md:overflow-visible">
                  {ENGINE_REFERENCE_PATTERNS.map((eng) => (
                    <FilterChip
                      key={eng.id}
                      selected={selectedEngine === eng.id}
                      onClick={() => handleSelectEngine(eng.id)}
                      title={`${eng.specialty} — ${eng.mobileBudgetNote}`}
                      className="shrink-0 whitespace-nowrap"
                    >
                      {eng.chipLabel ?? eng.name}
                    </FilterChip>
                  ))}
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium" style={{ color: 'var(--me-text-muted)' }}>
                    Jelaskan game yang ingin Anda buat ({activeEngineSpec.name} · {activeEngineSpec.specialty})
                  </span>
                  <textarea
                    rows={2}
                    value={promptText}
                    onChange={(e) => setPromptText(e.target.value)}
                    placeholder="Contoh: Duel 1v1 Anime di malam hujan cyberpunk atau Visual Novel hutan lentera..."
                    className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-sky-400/60"
                    style={{
                      backgroundColor: 'var(--me-bg)',
                      borderColor: 'var(--me-border)',
                      color: 'var(--me-text)'
                    }}
                  />
                </label>

                {/* Progressive Disclosure for Style / Dimension / AI */}
                <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedOpts((v) => !v)}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-xs font-semibold"
                    style={{ color: 'var(--me-primary)' }}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {showAdvancedOpts
                        ? 'Tutup Opsi Gaya'
                        : `Opsi Cepat: ${dimMode} · ${pickStyle} · AI ${pickAi}`}
                    </span>
                  </button>
                  <span className="tabular-nums text-[11px]" style={{ color: 'var(--me-text-muted)' }}>
                    {activeEngineSpec.mobileBudgetNote}
                  </span>
                </div>

                {showAdvancedOpts && (
                  <div className="space-y-2.5 border-t pt-2.5" style={{ borderColor: 'var(--me-border)' }}>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold" style={{ color: 'var(--me-text-muted)' }}>
                          Dimension
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {RENDER_MODES.map((m) => (
                            <FilterChip
                              key={m}
                              selected={dimMode === m}
                              onClick={() => setDimMode(m)}
                              className="whitespace-nowrap px-2"
                            >
                              {m}
                            </FilterChip>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold" style={{ color: 'var(--me-text-muted)' }}>
                          AI Agent Mode
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(['off', 'coop', 'autopilot'] as AiPlayMode[]).map((ai) => (
                            <FilterChip
                              key={ai}
                              selected={pickAi === ai}
                              onClick={() => setPickAi(ai)}
                              className="whitespace-nowrap px-2 capitalize"
                            >
                              {ai}
                            </FilterChip>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold" style={{ color: 'var(--me-text-muted)' }}>
                        Art Style
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        {(['pixel', 'cyberpunk', 'anime', 'watercolor'] as ArtStyleId[]).map((st) => (
                          <FilterChip
                            key={st}
                            selected={pickStyle === st}
                            onClick={() => setPickStyle(st)}
                            className="whitespace-nowrap capitalize"
                          >
                            {st}
                          </FilterChip>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <ActionButton
                    fullWidth
                    onClick={() => {
                      SoundEngine.playSfx('shard');
                      forgeInstaplayPrompt(
                        promptText,
                        { renderMode: dimMode, styleId: pickStyle, aiMode: pickAi, enginePattern: selectedEngine },
                        true
                      );
                    }}
                    className="whitespace-nowrap"
                  >
                    <Wand2 className="h-4 w-4 shrink-0" />
                    <span>Buat &amp; Mainkan</span>
                  </ActionButton>
                  <ActionButton
                    variant="tonal"
                    fullWidth
                    onClick={() => {
                      SoundEngine.playSfx('ui_tab');
                      const b = forgeInstaplayPrompt(
                        promptText,
                        { renderMode: dimMode, styleId: pickStyle, aiMode: pickAi, enginePattern: selectedEngine },
                        false
                      );
                      showBanner(`Synthesized "${b.blueprint.title}" (${b.enginePattern.toUpperCase()})`);
                    }}
                    className="whitespace-nowrap"
                  >
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>Bangun Blueprint</span>
                  </ActionButton>
                </div>
              </Card>
            </section>

            {/* EDIT / REFINE / FIX / OPTIMIZE SECTION (Always visible on desktop, visible on mobile 'edit') */}
            <section className={mobileTab === 'edit' ? 'block space-y-4' : 'hidden space-y-4 md:block'}>
              <Card className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display truncate text-base font-bold">
                      Edit, Refine &amp; Optimasi: {state.gameName}
                    </h3>
                    <p className="tabular-nums text-xs" style={{ color: 'var(--me-primary)' }}>
                      Rev.{lastForgeBundle?.revision ?? 1} · {activeEngineSpec.name} · {state.activeGenreId.toUpperCase()} ·{' '}
                      {state.styleId} · {state.weather}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    {snapshotHistory.length > 0 && (
                      <ActionButton
                        variant="tonal"
                        onClick={() => {
                          SoundEngine.playSfx('ui_toggle');
                          rollbackLastEdit();
                        }}
                        className="min-h-11 px-3"
                      >
                        <RotateCcw className="h-4 w-4 shrink-0" />
                        <span>Undo ({snapshotHistory.length})</span>
                      </ActionButton>
                    )}
                    <ActionButton variant="tonal" onClick={() => openStudioTab('editor')} className="min-h-11 px-3">
                      <SlidersHorizontal className="h-4 w-4 shrink-0" />
                      <span>13 Editor</span>
                    </ActionButton>
                    <ActionButton variant="outline" onClick={() => openStudioTab('scene')} className="min-h-11 px-3">
                      Scene
                    </ActionButton>
                    <ActionButton variant="outline" onClick={() => openStudioTab('lab')} className="min-h-11 px-3">
                      <Code2 className="h-4 w-4 shrink-0" />
                      <span>VM</span>
                    </ActionButton>
                  </div>
                </div>

                {/* Single-Prompt Iterative Refiner */}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={refineText}
                    onChange={(e) => setRefineText(e.target.value)}
                    placeholder="cth. malam hujan neon, mode 1v1 duel, optimasi Itel A70"
                    className="min-h-12 flex-1 rounded-xl border px-3 text-sm outline-none focus:ring-2 focus:ring-sky-400/60"
                    style={{
                      backgroundColor: 'var(--me-bg)',
                      borderColor: 'var(--me-border)',
                      color: 'var(--me-text)'
                    }}
                  />
                  <ActionButton
                    onClick={() => handleRefine(refineText)}
                    className="shrink-0 whitespace-nowrap"
                  >
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>Terapkan Refine</span>
                  </ActionButton>
                </div>

                {/* 1-Tap Quick Polish & Engine Mode Mutators */}
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                  {QUICK_REFINE_ACTIONS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleRefine(item.instruction)}
                      className="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-xl border px-3 text-xs font-semibold transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--me-surface-variant)',
                        borderColor: 'var(--me-border)',
                        color: 'var(--me-text)'
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Concise Revision Changelog, Field Diff & Rollback Guard */}
                {lastForgeBundle && (
                  <div className="space-y-1.5 border-t pt-2.5" style={{ borderColor: 'var(--me-border)' }}>
                    <div className="text-xs font-semibold" style={{ color: 'var(--me-text-muted)' }}>
                      Riwayat Perubahan, Diff &amp; Validasi Hardware
                    </div>
                    {lastProjectDiffs.length > 0 && (
                      <div className="font-mono-code text-[11px]" style={{ color: 'var(--me-primary)' }}>
                        Diff: {lastProjectDiffs.slice(0, 3).map((d) => `${d.field}: ${d.from}->${d.to}`).join(' · ')}
                      </div>
                    )}
                    <ul className="space-y-1 text-xs">
                      {lastForgeBundle.changelog.slice(0, 3).map((line, i) => (
                        <li key={`${i}_${line}`} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="tabular-nums pt-1 text-[11px]" style={{ color: 'var(--me-text-muted)' }}>
                      Speed {state.speedMul}x · Gravity {state.gravityMul}x ·{' '}
                      {lastForgeBundle.blueprint.budgetReport.drawCallsEst} DC &lt;= 35 ·{' '}
                      {lastForgeBundle.blueprint.budgetReport.heapMbEst} MB Heap
                    </div>
                    {state.activeGenreId === 'racing' && state.activeRacingContract ? (
                      <div className="tabular-nums text-[11px] font-medium" style={{ color: 'var(--me-primary)' }}>
                        Balap: {VEHICLE_CLASS_SPECS[state.activeRacingContract.vehicleClass]?.label ?? state.activeRacingContract.vehicleClass} ·{' '}
                        {state.activeRacingContract.route.biome.toUpperCase()} · {state.activeRacingContract.laps} Lap ·{' '}
                        {state.activeRacingContract.aiRivals} AI · {state.activeRacingContract.camera.toUpperCase()}
                      </div>
                    ) : state.activeWorldVariation ? (
                      <div className="truncate text-[11px] font-medium" style={{ color: 'var(--me-primary)' }}>
                        Seeded World: {state.activeWorldVariation.biome} ({state.activeWorldVariation.tileSet}) ·{' '}
                        {state.activeWorldVariation.landmarks.join(', ')}
                      </div>
                    ) : null}
                  </div>
                )}
              </Card>
            </section>

            {/* CAMPAIGN CHAPTERS & 8-ENGINE LIST (Desktop + Mobile Optima tab) */}
            <section className={mobileTab === 'optima' ? 'block space-y-4' : 'hidden space-y-4 md:block'}>
              <Card className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold">Chapter Campaign &amp; 8 Engine Runtime</h3>
                    <p className="text-xs" style={{ color: 'var(--me-text-muted)' }}>
                      Pilih babak langsung main atau uji arsitektur engine di perangkat ringan
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1, 2, 3].map((lvl) => (
                      <FilterChip
                        key={lvl}
                        selected={state.activeLevel === lvl}
                        onClick={() => {
                          SoundEngine.playSfx('ui_click');
                          updateSettings((s) => ({ ...s, activeLevel: lvl }));
                        }}
                      >
                        {tr.levelLabel} {lvl}
                      </FilterChip>
                    ))}
                  </div>
                </div>

                <div className="divide-y" style={{ borderColor: 'var(--me-border)' }}>
                  {[
                    { lvl: 1, name: 'Desa Fajar', detail: '2 Light Shards · Tutorial Dash Parry' },
                    { lvl: 2, name: 'Jembatan Badai', detail: '2 Saklar · Proyektil Wisp · 3 Shards' },
                    { lvl: 3, name: 'Menara Kala', detail: 'Duel Boss Kala 3-Fase · Counter Burst' }
                  ].map((ch) => (
                    <button
                      key={ch.lvl}
                      type="button"
                      onClick={() => {
                        SoundEngine.playSfx('ui_click');
                        startOrRestartLevel(ch.lvl);
                      }}
                      className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 py-2.5 text-left transition-opacity hover:opacity-85"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold" style={{ color: state.activeLevel === ch.lvl ? 'var(--me-primary)' : 'var(--me-text)' }}>
                          Lv.{ch.lvl} {ch.name}
                        </div>
                        <div className="truncate text-xs" style={{ color: 'var(--me-text-muted)' }}>
                          {ch.detail}
                        </div>
                      </div>
                      <span
                        className="shrink-0 text-xs font-semibold"
                        style={{ color: 'var(--me-primary)' }}
                      >
                        Mainkan →
                      </span>
                    </button>
                  ))}
                </div>
              </Card>
            </section>
          </div>

          {/* RIGHT COLUMN: Live Stage Preview, Optima Tier, Social Share & Studio Links */}
          <div className="space-y-4 lg:col-span-5">
            {/* LIVE PREVIEW STAGE (Visible on desktop + mobile 'buat' or 'optima') */}
            <section
              className={
                mobileTab === 'buat' || mobileTab === 'optima' ? 'block space-y-4' : 'hidden space-y-4 md:block'
              }
            >
              <Card className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display truncate text-base font-bold">Live Preview Stage</h3>
                    <p className="tabular-nums truncate text-[11px]" style={{ color: 'var(--me-text-muted)' }}>
                      {state.styleId.toUpperCase()} · {state.renderMode} · {state.weather}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <ActionButton
                      variant="tonal"
                      onClick={() => {
                        SoundEngine.playSfx('ui_toggle');
                        setPreview3D((p) => !p);
                      }}
                      className="min-h-11 px-3 text-xs whitespace-nowrap"
                    >
                      {preview3D ? '3D-Stack' : '2D'}
                    </ActionButton>
                    <ActionButton
                      variant="tonal"
                      onClick={() => {
                        SoundEngine.playSfx('ui_click');
                        setPoseIdx((i) => (i + 1) % DEMO_POSES.length);
                      }}
                      className="min-h-11 px-3 text-xs whitespace-nowrap capitalize"
                    >
                      {DEMO_POSES[poseIdx % DEMO_POSES.length]}
                    </ActionButton>
                  </div>
                </div>

                <canvas
                  ref={previewCanvasRef}
                  className="h-44 w-full rounded-xl border sm:h-48"
                  style={{ borderColor: 'var(--me-border)' }}
                />

                {/* Device Optimization Tier (Itel A70 Safe Guard) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold" style={{ color: 'var(--me-text-muted)' }}>
                      Performa Perangkat (Itel A70)
                    </span>
                    <span className="tabular-nums font-semibold" style={{ color: 'var(--me-primary)' }}>
                      {state.deviceProfile.activeTier.toUpperCase()} · {state.deviceProfile.targetFps} FPS
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {DEVICE_TIERS.map((tier) => (
                      <FilterChip
                        key={tier}
                        selected={state.requestedTier === tier}
                        onClick={() => {
                          SoundEngine.playSfx('ui_toggle');
                          setDeviceTier(tier);
                        }}
                      >
                        {tier.toUpperCase()}
                      </FilterChip>
                    ))}
                  </div>
                </div>

                {/* Language Switcher (shown cleanly on Optima / Desktop) */}
                <div className={mobileTab === 'optima' ? 'grid grid-cols-5 gap-1.5' : 'hidden gap-1.5 md:grid md:grid-cols-5'}>
                  {LANGUAGE_OPTIONS.map((lc) => (
                    <FilterChip
                      key={lc.code}
                      selected={state.lang === lc.code}
                      onClick={() => {
                        SoundEngine.playSfx('ui_toggle');
                        updateSettings((s) => ({ ...s, lang: lc.code }));
                      }}
                    >
                      {lc.code.toUpperCase()}
                    </FilterChip>
                  ))}
                </div>

                {/* Measured Runtime Capabilities vs Policy Target (Honest Telemetry) */}
                <div
                  className={
                    mobileTab === 'optima'
                      ? 'space-y-1 border-t pt-2.5 text-[11px]'
                      : 'hidden space-y-1 border-t pt-2.5 text-[11px] md:block'
                  }
                  style={{ borderColor: 'var(--me-border)', color: 'var(--me-text-muted)' }}
                >
                  <div className="font-semibold" style={{ color: 'var(--me-text)' }}>
                    Deteksi Runtime Browser Aktual
                  </div>
                  <div className="tabular-nums">
                    CPU {runtimeCaps.cores} cores · Touch {runtimeCaps.maxTouchPoints} pts · DPR {runtimeCaps.dpr}x ·{' '}
                    WebAudio {runtimeCaps.webAudio ? 'ON' : 'NO'} · IDB {runtimeCaps.indexedDb ? 'ON' : 'MEM'} ·{' '}
                    Gamepad {runtimeCaps.gamepadApi ? 'READY' : 'NO'} · WebM {runtimeCaps.mediaRecorderWebM ? 'ON' : 'PNG'}
                  </div>
                  <div>{runtimeCaps.policyNote}</div>
                </div>
              </Card>
            </section>

            {/* SHARE & EXPORT DOCK (Visible on desktop + mobile 'bagikan') */}
            <section className={mobileTab === 'bagikan' ? 'block space-y-4' : 'hidden space-y-4 md:block'}>
              {state.latestSave?.exists && (
                <button
                  type="button"
                  onClick={() => {
                    SoundEngine.playSfx('ui_click');
                    loadProgress(state.latestSave!.id, true);
                  }}
                  className="flex min-h-12 w-full cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--me-secondary) 14%, var(--me-surface))',
                    borderColor: 'color-mix(in srgb, var(--me-secondary) 45%, var(--me-border))'
                  }}
                >
                  <span className="text-sm font-semibold" style={{ color: 'var(--me-secondary)' }}>
                    {tr.continueSaved}
                  </span>
                  <span className="tabular-nums text-xs" style={{ color: 'var(--me-text-muted)' }}>
                    Lv.{state.latestSave.level} · HP {state.latestSave.hp}
                  </span>
                </button>
              )}

              <Card className="space-y-3">
                <div>
                  <h3 className="font-display text-base font-bold">Bagikan ke Web &amp; Media Sosial</h3>
                  <p className="text-xs" style={{ color: 'var(--me-text-muted)' }}>
                    Salin tautan langsung main, bagikan ke sosmed, atau unduh file HTML5 offline.
                  </p>
                </div>

                <div
                  className="font-mono-code truncate rounded-xl border px-3 py-2 text-xs"
                  style={{ backgroundColor: 'var(--me-bg)', borderColor: 'var(--me-border)', color: 'var(--me-primary)' }}
                >
                  {shareUrl}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <ActionButton onClick={() => void shareActiveGame()} className="whitespace-nowrap">
                    <Share2 className="h-4 w-4 shrink-0" />
                    <span>Bagikan Game</span>
                  </ActionButton>
                  <ActionButton
                    variant="tonal"
                    onClick={() => copyText('Playable Share Link', shareUrl)}
                    className="whitespace-nowrap"
                  >
                    <Copy className="h-4 w-4 shrink-0" />
                    <span>Salin Link</span>
                  </ActionButton>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-2">
                  {socialTargets.map((item) => (
                    <a
                      key={item.id}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--me-surface-variant)',
                        borderColor: 'var(--me-border)',
                        color: 'var(--me-text)'
                      }}
                    >
                      <span>{item.label}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 border-t pt-2.5" style={{ borderColor: 'var(--me-border)' }}>
                  <ActionButton variant="outline" onClick={handleDownloadHtml} className="whitespace-nowrap text-xs">
                    <Download className="h-4 w-4 shrink-0" />
                    <span>HTML5 Offline</span>
                  </ActionButton>
                  <ActionButton
                    variant="outline"
                    onClick={() => openStudioTab('export')}
                    className="whitespace-nowrap text-xs"
                  >
                    <span>APK / .PAK Pack</span>
                  </ActionButton>
                </div>

                <ActionButton
                  variant="tonal"
                  fullWidth
                  onClick={() => openStudioTab('arena')}
                  className="whitespace-nowrap text-xs"
                >
                  <Users className="h-4 w-4 shrink-0" />
                  <span>Main Bareng Multiplayer Room (WS)</span>
                </ActionButton>
              </Card>

              <Card className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold">Studio Lanjutan</h3>
                  <button
                    type="button"
                    onClick={openTitleStage}
                    className="cursor-pointer text-xs font-semibold"
                    style={{ color: 'var(--me-primary)' }}
                  >
                    Title Stage →
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <ActionButton variant="outline" onClick={() => openStudioTab('generators')} className="text-xs">
                    Asset Generators
                  </ActionButton>
                  <ActionButton variant="outline" onClick={() => openStudioTab('agent')} className="text-xs">
                    Qolbu AI &amp; MCP
                  </ActionButton>
                  <ActionButton variant="outline" onClick={() => openStudioTab('arena')} className="text-xs">
                    Arena AI Co-Op
                  </ActionButton>
                  <ActionButton variant="outline" onClick={() => openStudioTab('controls')} className="text-xs">
                    Touch Controls
                  </ActionButton>
                </div>
              </Card>
            </section>
          </div>
        </div>
      </main>

      {/* ERGONOMIC MOBILE THUMB-ZONE BOTTOM DOCK (md:hidden, h-14 = 56px) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid h-14 grid-cols-4 border-t md:hidden"
        style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-border)' }}
      >
        {(
          [
            { id: 'buat', label: 'Buat', icon: Wand2 },
            { id: 'edit', label: 'Edit', icon: Sparkles },
            { id: 'optima', label: 'Optima', icon: Cpu },
            { id: 'bagikan', label: 'Bagikan', icon: Share2 }
          ] as { id: MobileTabId; label: string; icon: React.ComponentType<{ className?: string }> }[]
        ).map((item) => {
          const Icon = item.icon;
          const active = mobileTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                SoundEngine.playSfx('ui_tab');
                setMobileTab(item.id);
              }}
              className="flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors"
              style={{ color: active ? 'var(--me-primary)' : 'var(--me-text-muted)' }}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
