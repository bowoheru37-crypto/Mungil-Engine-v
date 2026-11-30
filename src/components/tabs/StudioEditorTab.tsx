import React, { useEffect, useState } from 'react';
import { Play, RotateCcw, Users, Volume2 } from 'lucide-react';
import { GameCanvasRenderers } from '../../canvas/gameCanvasRenderers';
import { ArtStyles } from '../../engine/artStyles';
import {
  EDITOR_MODULES,
  EditorModuleId,
  MOVE_STATE_NAMES,
  MoveStateName,
  applyUnifiedConfigSummary,
  computeMoveTotalFrames,
  generateSeededEditorMap,
  paintEditorMapCell,
  updateMoveStateSpec
} from '../../engine/editorSuite';
import { Generators } from '../../engine/generators';
import { QolbuCore } from '../../engine/qolbuCore';
import { QolbuSpace3DMath } from '../../engine/qolbuSpace3D';
import { SoundEngine } from '../../engine/soundEngine';
import {
  CharacterAnimState,
  DEVICE_TIERS,
  WEATHER_KINDS
} from '../../engine/types';
import { useEngineStore } from '../../state/useEngineStore';
import { ActionButton, Card, FilterChip, HiDpiCanvas, SliderField, SwitchRow, TextField } from '../ui/Primitives';
import { StudioSceneEditorTab } from './StudioSceneEditorTab';

const MAP_BRUSHES = [
  { id: 0, label: '0: Hapus', color: '#0f172a' },
  { id: 1, label: '1: Tanah', color: '#34d399' },
  { id: 2, label: '2: Platform', color: '#38bdf8' },
  { id: 3, label: '3: Bahaya', color: '#f43f5e' },
  { id: 4, label: '4: Shard', color: '#fbbf24' }
];

const MOVE_TO_ANIM: Record<MoveStateName, CharacterAnimState> = {
  idle: 'idle',
  walk: 'walk',
  jump: 'jump',
  dash: 'dash',
  attack: 'attack',
  parry: 'dash',
  burst: 'attack'
};

const KEY_CHOICES = ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space', 'KeyJ', 'KeyK', 'KeyL', 'KeyZ', 'KeyX', 'KeyC', 'KeyH'];

export const StudioEditorTab: React.FC = () => {
  const {
    state,
    runtimeCaps,
    updateSettings,
    updateEditorConfig,
    resetEditorConfig,
    setDeviceTier,
    startOrRestartLevel,
    openStudioTab,
    showBanner
  } = useEngineStore();

  const cfg = state.editorConfig;
  const style = ArtStyles.getStyleSpec(state.styleId, state.customPalettes);

  const [activeMod, setActiveMod] = useState<EditorModuleId>('map');
  const [mapBrush, setMapBrush] = useState(2);
  const [mapHeight, setMapHeight] = useState(2);
  const [paintingMap, setPaintingMap] = useState(false);

  const [charYaw, setCharYaw] = useState(0.35);
  const [activeMove, setActiveMove] = useState<MoveStateName>('attack');
  const [animSec, setAnimSec] = useState(0);

  const [newRuleCond, setNewRuleCond] = useState('shard_collect');
  const [newRuleAct, setNewRuleAct] = useState('score_100');

  useEffect(() => {
    if (activeMod !== 'character' && activeMod !== 'moves') return;
    let rafId = 0;
    let lastMs = performance.now();
    const tick = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      setAnimSec((t) => t + dt);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeMod]);

  const paintMapAt = (clientX: number, clientY: number, rect: DOMRect) => {
    const col = Math.floor(((clientX - rect.left) / Math.max(1, rect.width)) * cfg.map.cols);
    const row = Math.floor(((clientY - rect.top) / Math.max(1, rect.height)) * cfg.map.rows);
    updateEditorConfig((prev) => paintEditorMapCell(prev, col, row, mapBrush, mapHeight));
  };

  const activeModuleDef = EDITOR_MODULES.find((m) => m.id === activeMod) ?? EDITOR_MODULES[0];
  const moveSpec = cfg.moves.states[activeMove];

  return (
    <div className="space-y-4 pb-8">
      {/* Unified 13-Editor Header & Module Selector Strip */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display truncate text-base font-bold">
              Suite 13 Editor Terpadu ({activeModuleDef.label})
            </h2>
            <p className="tabular-nums truncate text-xs" style={{ color: 'var(--me-text-muted)' }}>
              {applyUnifiedConfigSummary(cfg)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <ActionButton
              variant="outline"
              onClick={resetEditorConfig}
              className="min-h-11 whitespace-nowrap px-3 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>Reset</span>
            </ActionButton>
            <ActionButton
              onClick={() => startOrRestartLevel(state.activeLevel)}
              className="min-h-11 whitespace-nowrap px-3.5 text-xs"
            >
              <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
              <span>Uji Main</span>
            </ActionButton>
          </div>
        </div>

        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible">
          {EDITOR_MODULES.map((mod, idx) => (
            <FilterChip
              key={mod.id}
              selected={activeMod === mod.id}
              onClick={() => {
                SoundEngine.playSfx('ui_tab');
                setActiveMod(mod.id);
              }}
              className="shrink-0 whitespace-nowrap"
            >
              {idx + 1}. {mod.shortLabel}
            </FilterChip>
          ))}
        </div>
        <p className="text-xs" style={{ color: 'var(--me-primary)' }}>
          {activeModuleDef.desc}
        </p>
      </Card>

      {/* 1. MAP EDITOR (2D / 3D) */}
      {activeMod === 'map' && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(['2D', '3D'] as const).map((dim) => (
                <FilterChip
                  key={dim}
                  selected={cfg.map.dimension === dim}
                  onClick={() => updateEditorConfig((p) => ({ ...p, map: { ...p.map, dimension: dim } }))}
                  className="whitespace-nowrap"
                >
                  Map {dim}
                </FilterChip>
              ))}
            </div>
            <div className="flex gap-1.5">
              {(['dawn', 'storm', 'obsidian'] as const).map((b) => (
                <FilterChip
                  key={b}
                  selected={cfg.map.biome === b}
                  onClick={() => updateEditorConfig((p) => ({ ...p, map: { ...p.map, biome: b } }))}
                  className="whitespace-nowrap uppercase"
                >
                  {b}
                </FilterChip>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pb-0.5">
            {MAP_BRUSHES.map((b) => (
              <FilterChip
                key={b.id}
                selected={mapBrush === b.id}
                onClick={() => setMapBrush(b.id)}
                className="shrink-0 whitespace-nowrap"
              >
                {b.label}
              </FilterChip>
            ))}
          </div>

          {cfg.map.dimension === '3D' && (
            <SliderField
              label={`Tinggi Ekstrusi 3D Blok: ${mapHeight} unit`}
              value={mapHeight}
              min={1}
              max={4}
              step={1}
              onChange={setMapHeight}
            />
          )}

          <HiDpiCanvas
            dprCap={state.deviceProfile.dprCap}
            className="aspect-[12/8] w-full cursor-crosshair touch-none rounded-xl border bg-[#060b16]"
            onPointerDown={(e, rect) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setPaintingMap(true);
              paintMapAt(e.clientX, e.clientY, rect);
            }}
            onPointerMove={(e, rect) => {
              if (paintingMap) paintMapAt(e.clientX, e.clientY, rect);
            }}
            onPointerUp={() => setPaintingMap(false)}
            onDraw={(ctx, w, h) => {
              const bg = cfg.map.biome === 'obsidian' ? '#090714' : cfg.map.biome === 'storm' ? '#0a1628' : '#060d1c';
              ctx.fillStyle = bg;
              ctx.fillRect(0, 0, w, h);
              const cw = w / cfg.map.cols;
              const ch = h / cfg.map.rows;
              for (let r = 0; r < cfg.map.rows; r++) {
                for (let c = 0; c < cfg.map.cols; c++) {
                  const idx = r * cfg.map.cols + c;
                  const tile = cfg.map.cells[idx] ?? 0;
                  const ht = cfg.map.heights[idx] ?? 1;
                  const colHex = MAP_BRUSHES[tile]?.color ?? '#0f172a';
                  const x = c * cw;
                  const y = r * ch;

                  if (tile > 0) {
                    ctx.fillStyle = colHex;
                    ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
                    if (cfg.map.dimension === '3D') {
                      const depth = ht * 3.5;
                      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
                      ctx.beginPath();
                      ctx.moveTo(x + 1, y + 1);
                      ctx.lineTo(x + 1 + depth, y + 1 - depth);
                      ctx.lineTo(x + cw - 1 + depth, y + 1 - depth);
                      ctx.lineTo(x + cw - 1, y + 1);
                      ctx.closePath();
                      ctx.fill();

                      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
                      ctx.beginPath();
                      ctx.moveTo(x + cw - 1, y + 1);
                      ctx.lineTo(x + cw - 1 + depth, y + 1 - depth);
                      ctx.lineTo(x + cw - 1 + depth, y + ch - 1 - depth);
                      ctx.lineTo(x + cw - 1, y + ch - 1);
                      ctx.closePath();
                      ctx.fill();
                    }
                  }
                  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
                  ctx.lineWidth = 1;
                  ctx.strokeRect(x, y, cw, ch);
                }
              }
            }}
          />

          <SwitchRow
            label="Aktifkan Platform Tile Tipe 2 di Game Runtime"
            subtitle="Tile Platform biru menjadi pijakan padat nyata saat bermain"
            checked={cfg.map.customSolidEnabled}
            onChange={(on) =>
              updateEditorConfig((p) => ({ ...p, map: { ...p.map, customSolidEnabled: on } }))
            }
          />

          <div className="grid grid-cols-2 gap-2">
            <ActionButton
              variant="tonal"
              onClick={() => {
                const nextSeed = cfg.map.seed + 37;
                updateEditorConfig((p) => generateSeededEditorMap(p, nextSeed, p.map.biome));
                showBanner(`Seed Map #${nextSeed} dibuat`);
              }}
            >
              Generate Map Seed
            </ActionButton>
            <ActionButton
              onClick={() => startOrRestartLevel(state.activeLevel)}
            >
              Terapkan &amp; Mainkan
            </ActionButton>
          </div>
        </Card>
      )}

      {/* 2. CHARACTER DESIGN (2D / 3D-STACK) */}
      {activeMod === 'character' && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--me-text-muted)' }}>
              Mode Dimensi Karakter
            </span>
            <div className="flex gap-1.5">
              {(['2D', '3D-Stack'] as const).map((dim) => (
                <FilterChip
                  key={dim}
                  selected={cfg.character.dimension === dim}
                  onClick={() => updateEditorConfig((p) => ({ ...p, character: { ...p.character, dimension: dim } }))}
                >
                  {dim}
                </FilterChip>
              ))}
            </div>
          </div>

          <HiDpiCanvas
            dprCap={state.deviceProfile.dprCap}
            className="h-44 w-full rounded-xl border bg-[#070d19]"
            onDraw={(ctx, w, h) => {
              ctx.fillStyle = '#070d19';
              ctx.fillRect(0, 0, w, h);
              const previewHero = {
                id: state.customCharacter?.id ?? 'editor_hero_preview',
                seed: state.customCharacter?.seed ?? 707,
                dimension: cfg.character.dimension,
                name: cfg.character.name,
                archetype: cfg.character.archetype,
                weapon: cfg.character.weapon,
                primaryColor: cfg.character.primaryColor,
                cloakColor: cfg.character.cloakColor,
                accentColor: cfg.character.accentColor,
                hpBonus: state.customCharacter?.hpBonus ?? 10,
                speedMul: cfg.physics.moveSpeedScale,
                spriteGrid: state.customCharacter?.spriteGrid ?? []
              };
              GameCanvasRenderers.drawBowoCharacter(
                ctx,
                w * 0.5,
                h * 0.58,
                Math.round(40 * cfg.character.scale),
                style,
                'idle',
                1,
                animSec,
                cfg.character.dimension === '3D-Stack',
                charYaw,
                -0.18 * cfg.character.cloakLength,
                state.styleOverrides,
                previewHero
              );
            }}
          />

          <SliderField
            label={`Putar Pratinjau Yaw: ${charYaw.toFixed(2)} rad`}
            value={charYaw}
            min={-1.6}
            max={1.6}
            step={0.05}
            onChange={setCharYaw}
          />

          <TextField
            label="Nama Karakter"
            value={cfg.character.name}
            onChange={(name) => updateEditorConfig((p) => ({ ...p, character: { ...p.character, name } }))}
          />

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(['Guardian', 'Blader', 'Chrono', 'Lumina'] as const).map((arch) => (
              <FilterChip
                key={arch}
                selected={cfg.character.archetype === arch}
                onClick={() => updateEditorConfig((p) => ({ ...p, character: { ...p.character, archetype: arch } }))}
              >
                {arch}
              </FilterChip>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(['Lantern Blade', 'Star Staff', 'Shadow Fang', 'Crystal Bow'] as const).map((wp) => (
              <FilterChip
                key={wp}
                selected={cfg.character.weapon === wp}
                onClick={() => updateEditorConfig((p) => ({ ...p, character: { ...p.character, weapon: wp } }))}
                className="whitespace-nowrap"
              >
                {wp}
              </FilterChip>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { key: 'primaryColor', label: 'Utama' },
                { key: 'cloakColor', label: 'Jubah' },
                { key: 'accentColor', label: 'Aksen' }
              ] as const
            ).map((c) => (
              <label key={c.key} className="flex min-h-11 items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-xs" style={{ borderColor: 'var(--me-border)' }}>
                <span>{c.label}</span>
                <input
                  type="color"
                  value={cfg.character[c.key]}
                  onChange={(e) =>
                    updateEditorConfig((p) => ({
                      ...p,
                      character: { ...p.character, [c.key]: e.target.value }
                    }))
                  }
                  className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <SliderField
              label={`Skala Tubuh: ${cfg.character.scale.toFixed(2)}x`}
              value={cfg.character.scale}
              min={0.7}
              max={1.5}
              step={0.05}
              onChange={(scale) => updateEditorConfig((p) => ({ ...p, character: { ...p.character, scale } }))}
            />
            <SliderField
              label={`Panjang Jubah: ${cfg.character.cloakLength.toFixed(2)}x`}
              value={cfg.character.cloakLength}
              min={0.6}
              max={1.6}
              step={0.05}
              onChange={(cloakLength) =>
                updateEditorConfig((p) => ({ ...p, character: { ...p.character, cloakLength } }))
              }
            />
          </div>

          <ActionButton
            fullWidth
            onClick={() => {
              const charSpec = {
                id: state.customCharacter?.id ?? 'editor_hero',
                seed: state.customCharacter?.seed ?? 707,
                dimension: cfg.character.dimension,
                name: cfg.character.name,
                archetype: cfg.character.archetype,
                weapon: cfg.character.weapon,
                primaryColor: cfg.character.primaryColor,
                cloakColor: cfg.character.cloakColor,
                accentColor: cfg.character.accentColor,
                hpBonus: state.customCharacter?.hpBonus ?? 10,
                speedMul: cfg.physics.moveSpeedScale,
                spriteGrid: state.customCharacter?.spriteGrid ?? []
              };
              updateSettings((s) => ({
                ...s,
                customCharacter: charSpec,
                renderMode: cfg.character.dimension === '3D-Stack' ? '3D-Stack' : '2.5D'
              }));
              showBanner(`Karakter "${cfg.character.name}" diterapkan ke Hero!`);
            }}
          >
            Terapkan Karakter ke Hero
          </ActionButton>
        </Card>
      )}

      {/* 3. PHYSICS EDITOR (2D / 3D) */}
      {activeMod === 'physics' && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(['2D', '3D'] as const).map((dim) => (
                <FilterChip
                  key={dim}
                  selected={cfg.physics.dimension === dim}
                  onClick={() => updateEditorConfig((p) => ({ ...p, physics: { ...p.physics, dimension: dim } }))}
                >
                  Physics {dim}
                </FilterChip>
              ))}
            </div>
            <div className="flex gap-1.5">
              {(['Arcade', 'Realistic', 'Zero-G'] as const).map((pm) => (
                <FilterChip
                  key={pm}
                  selected={state.physicsMode === pm}
                  onClick={() => {
                    const grav = pm === 'Zero-G' ? 0.25 : pm === 'Realistic' ? 1.2 : 1.0;
                    updateSettings((s) => ({ ...s, physicsMode: pm }));
                    updateEditorConfig((p) => ({ ...p, physics: { ...p.physics, gravityScale: grav } }));
                  }}
                >
                  {pm}
                </FilterChip>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SliderField
              label={`Gravity Scale: ${cfg.physics.gravityScale.toFixed(2)}x`}
              value={cfg.physics.gravityScale}
              min={0.1}
              max={2.5}
              step={0.05}
              onChange={(gravityScale) =>
                updateEditorConfig((p) => ({ ...p, physics: { ...p.physics, gravityScale } }))
              }
            />
            <SliderField
              label={`Kecepatan Gerak: ${cfg.physics.moveSpeedScale.toFixed(2)}x`}
              value={cfg.physics.moveSpeedScale}
              min={0.5}
              max={2.0}
              step={0.05}
              onChange={(moveSpeedScale) =>
                updateEditorConfig((p) => ({ ...p, physics: { ...p.physics, moveSpeedScale } }))
              }
            />
            <SliderField
              label={`Daya Lompat (Impulse): ${cfg.physics.jumpImpulse}`}
              value={cfg.physics.jumpImpulse}
              min={220}
              max={560}
              step={5}
              onChange={(jumpImpulse) =>
                updateEditorConfig((p) => ({ ...p, physics: { ...p.physics, jumpImpulse } }))
              }
            />
            <SliderField
              label={`Coyote Time: ${cfg.physics.coyoteMs} ms`}
              value={cfg.physics.coyoteMs}
              min={0}
              max={260}
              step={10}
              onChange={(coyoteMs) =>
                updateEditorConfig((p) => ({ ...p, physics: { ...p.physics, coyoteMs } }))
              }
            />
            <SliderField
              label={`Jump Buffer: ${cfg.physics.jumpBufferMs} ms`}
              value={cfg.physics.jumpBufferMs}
              min={0}
              max={260}
              step={10}
              onChange={(jumpBufferMs) =>
                updateEditorConfig((p) => ({ ...p, physics: { ...p.physics, jumpBufferMs } }))
              }
            />
            <SliderField
              label={`Air Drag / Gesekan Udara: ${cfg.physics.airDrag.toFixed(2)}`}
              value={cfg.physics.airDrag}
              min={0.08}
              max={0.8}
              step={0.02}
              onChange={(airDrag) =>
                updateEditorConfig((p) => ({ ...p, physics: { ...p.physics, airDrag } }))
              }
            />
            <SliderField
              label={`Pantulan (Restitution): ${cfg.physics.restitution.toFixed(2)}`}
              value={cfg.physics.restitution}
              min={0}
              max={0.85}
              step={0.05}
              onChange={(restitution) =>
                updateEditorConfig((p) => ({ ...p, physics: { ...p.physics, restitution } }))
              }
            />
          </div>
        </Card>
      )}

      {/* 4. MOVES STATE EDITOR (2D / 3D) */}
      {activeMod === 'moves' && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(['2D', '3D'] as const).map((dim) => (
                <FilterChip
                  key={dim}
                  selected={cfg.moves.dimension === dim}
                  onClick={() => updateEditorConfig((p) => ({ ...p, moves: { ...p.moves, dimension: dim } }))}
                >
                  Moves {dim}
                </FilterChip>
              ))}
            </div>
            <div className="tabular-nums text-xs font-semibold" style={{ color: 'var(--me-primary)' }}>
              Total: {computeMoveTotalFrames(moveSpec)} frames ({Math.round((computeMoveTotalFrames(moveSpec) / 60) * 1000)}ms)
            </div>
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {MOVE_STATE_NAMES.map((st) => (
              <FilterChip
                key={st}
                selected={activeMove === st}
                onClick={() => setActiveMove(st)}
                className="shrink-0 uppercase"
              >
                {st}
              </FilterChip>
            ))}
          </div>

          <HiDpiCanvas
            dprCap={state.deviceProfile.dprCap}
            className="h-36 w-full rounded-xl border bg-[#070d19]"
            onDraw={(ctx, w, h) => {
              ctx.fillStyle = '#070d19';
              ctx.fillRect(0, 0, w, h);
              GameCanvasRenderers.drawBowoCharacter(
                ctx,
                w * 0.44,
                h * 0.62,
                34,
                style,
                MOVE_TO_ANIM[activeMove],
                1,
                animSec,
                cfg.moves.dimension === '3D',
                cfg.moves.dimension === '3D' ? 0.42 : 0.25,
                -0.18,
                state.styleOverrides,
                state.customCharacter
              );
              if (moveSpec.damage > 0) {
                ctx.fillStyle = 'rgba(244, 63, 94, 0.24)';
                ctx.strokeStyle = '#f43f5e';
                ctx.lineWidth = 2;
                ctx.fillRect(w * 0.52, h * 0.35, 58, 44);
                ctx.strokeRect(w * 0.52, h * 0.35, 58, 44);
              }
            }}
          />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <SwitchRow
              label="Double Jump (Lompat Udara)"
              checked={cfg.moves.doubleJumpEnabled}
              onChange={(doubleJumpEnabled) =>
                updateEditorConfig((p) => ({ ...p, moves: { ...p.moves, doubleJumpEnabled } }))
              }
            />
            <SwitchRow
              label="Air Dash"
              checked={cfg.moves.airDashEnabled}
              onChange={(airDashEnabled) =>
                updateEditorConfig((p) => ({ ...p, moves: { ...p.moves, airDashEnabled } }))
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SliderField
              label={`Startup Frames: ${moveSpec.startupFrames}f`}
              value={moveSpec.startupFrames}
              min={0}
              max={30}
              step={1}
              onChange={(startupFrames) =>
                updateEditorConfig((p) => updateMoveStateSpec(p, activeMove, { startupFrames }))
              }
            />
            <SliderField
              label={`Active Frames: ${moveSpec.activeFrames}f`}
              value={moveSpec.activeFrames}
              min={1}
              max={60}
              step={1}
              onChange={(activeFrames) =>
                updateEditorConfig((p) => updateMoveStateSpec(p, activeMove, { activeFrames }))
              }
            />
            <SliderField
              label={`Recovery Frames: ${moveSpec.recoveryFrames}f`}
              value={moveSpec.recoveryFrames}
              min={0}
              max={45}
              step={1}
              onChange={(recoveryFrames) =>
                updateEditorConfig((p) => updateMoveStateSpec(p, activeMove, { recoveryFrames }))
              }
            />
            <SliderField
              label={`Damage: ${moveSpec.damage}`}
              value={moveSpec.damage}
              min={0}
              max={120}
              step={2}
              onChange={(damage) =>
                updateEditorConfig((p) => updateMoveStateSpec(p, activeMove, { damage }))
              }
            />
            <SliderField
              label={`Hitstop Freeze: ${moveSpec.hitstopMs} ms`}
              value={moveSpec.hitstopMs}
              min={0}
              max={180}
              step={5}
              onChange={(hitstopMs) =>
                updateEditorConfig((p) => updateMoveStateSpec(p, activeMove, { hitstopMs }))
              }
            />
            <SliderField
              label={`Invincible I-Frames: ${moveSpec.iFramesMs} ms`}
              value={moveSpec.iFramesMs}
              min={0}
              max={800}
              step={20}
              onChange={(iFramesMs) =>
                updateEditorConfig((p) => updateMoveStateSpec(p, activeMove, { iFramesMs }))
              }
            />
            <SliderField
              label={`Knockback Impulse: ${moveSpec.knockback}`}
              value={moveSpec.knockback}
              min={0}
              max={600}
              step={10}
              onChange={(knockback) =>
                updateEditorConfig((p) => updateMoveStateSpec(p, activeMove, { knockback }))
              }
            />
            <SliderField
              label={`Energy Cost: ${moveSpec.energyCost}`}
              value={moveSpec.energyCost}
              min={0}
              max={100}
              step={5}
              onChange={(energyCost) =>
                updateEditorConfig((p) => updateMoveStateSpec(p, activeMove, { energyCost }))
              }
            />
          </div>
        </Card>
      )}

      {/* 5. CAMERA PERSPEKTIF EDITOR */}
      {activeMod === 'camera' && (
        <Card className="space-y-3">
          <HiDpiCanvas
            dprCap={state.deviceProfile.dprCap}
            className="h-36 w-full rounded-xl border bg-[#070d19]"
            onDraw={(ctx, w, h) => {
              ctx.fillStyle = '#070d19';
              ctx.fillRect(0, 0, w, h);
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
              ctx.lineWidth = 1;
              for (let x = 24; x < w; x += 28) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, h);
                ctx.stroke();
              }
              const boxW = Math.min(w - 16, (w * 0.72) / cfg.camera.zoom);
              const boxH = Math.min(h - 14, (h * 0.74) / cfg.camera.zoom);
              const boxX = (w - boxW) * 0.5 + cfg.camera.lookAheadPx * 0.45;
              const boxY = (h - boxH) * 0.5;
              ctx.strokeStyle = '#fbbf24';
              ctx.lineWidth = 2;
              ctx.strokeRect(boxX, boxY, boxW, boxH);
              ctx.fillStyle = '#38bdf8';
              ctx.beginPath();
              ctx.arc(w * 0.45, h * 0.54, 10, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#e2e8f0';
              ctx.font = 'bold 11px sans-serif';
              ctx.fillText(`FOV ${cfg.camera.fovDeg}° · Tilt ${cfg.camera.tiltDeg}° · Zoom ${cfg.camera.zoom.toFixed(2)}x`, 12, 18);
            }}
          />

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {QolbuCore.ENGINE_CONNECTORS.map((conn) => (
              <FilterChip
                key={conn.id}
                selected={state.perspectiveConnector === conn.id}
                onClick={() => updateSettings((s) => ({ ...s, perspectiveConnector: conn.id }))}
                className="shrink-0 whitespace-nowrap"
              >
                {conn.title}
              </FilterChip>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {QolbuSpace3DMath.CAMERA_3_PRESETS.map((cam) => (
              <FilterChip
                key={cam.id}
                selected={state.cameraPreset === cam.id}
                onClick={() => updateSettings((s) => ({ ...s, cameraPreset: cam.id }))}
              >
                {cam.id.toUpperCase()}
              </FilterChip>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SliderField
              label={`Zoom Kamera: ${cfg.camera.zoom.toFixed(2)}x`}
              value={cfg.camera.zoom}
              min={0.75}
              max={1.45}
              step={0.05}
              onChange={(zoom) => updateEditorConfig((p) => ({ ...p, camera: { ...p.camera, zoom } }))}
            />
            <SliderField
              label={`FOV Sudut Pandang: ${cfg.camera.fovDeg}°`}
              value={cfg.camera.fovDeg}
              min={45}
              max={95}
              step={1}
              onChange={(fovDeg) => updateEditorConfig((p) => ({ ...p, camera: { ...p.camera, fovDeg } }))}
            />
            <SliderField
              label={`Tilt Pitch: ${cfg.camera.tiltDeg}°`}
              value={cfg.camera.tiltDeg}
              min={0}
              max={45}
              step={1}
              onChange={(tiltDeg) => updateEditorConfig((p) => ({ ...p, camera: { ...p.camera, tiltDeg } }))}
            />
            <SliderField
              label={`Follow Damping Lag: ${cfg.camera.followLag.toFixed(2)}`}
              value={cfg.camera.followLag}
              min={0.05}
              max={0.4}
              step={0.01}
              onChange={(followLag) => updateEditorConfig((p) => ({ ...p, camera: { ...p.camera, followLag } }))}
            />
            <SliderField
              label={`Look-Ahead X: ${cfg.camera.lookAheadPx}px`}
              value={cfg.camera.lookAheadPx}
              min={0}
              max={120}
              step={2}
              onChange={(lookAheadPx) =>
                updateEditorConfig((p) => ({ ...p, camera: { ...p.camera, lookAheadPx } }))
              }
            />
            <SliderField
              label={`Intensitas Camera Shake: ${cfg.camera.shakeScale.toFixed(2)}x`}
              value={cfg.camera.shakeScale}
              min={0}
              max={1.5}
              step={0.05}
              onChange={(shakeScale) =>
                updateEditorConfig((p) => ({ ...p, camera: { ...p.camera, shakeScale } }))
              }
            />
          </div>
        </Card>
      )}

      {/* 6. SCENE EDITOR (2D / 3D) */}
      {activeMod === 'scene' && (
        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="grid grid-cols-3 gap-1.5">
              {(['2D', '2.5D', '3D-Stack'] as const).map((rm) => (
                <FilterChip
                  key={rm}
                  selected={state.renderMode === rm}
                  onClick={() => updateSettings((s) => ({ ...s, renderMode: rm }))}
                >
                  Scene {rm}
                </FilterChip>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {WEATHER_KINDS.map((wk) => (
                <FilterChip
                  key={wk}
                  selected={state.weather === wk}
                  onClick={() => updateSettings((s) => ({ ...s, weather: wk }))}
                >
                  {wk}
                </FilterChip>
              ))}
            </div>
          </Card>
          <StudioSceneEditorTab />
        </div>
      )}

      {/* 7. MODE EDITOR */}
      {activeMod === 'mode' && (
        <Card className="space-y-3">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {(
              [
                { id: 'campaign', label: 'Campaign Story' },
                { id: 'duel_1v1', label: 'Duel 1v1 Boss' },
                { id: 'wave_survival', label: 'Wave Survival' },
                { id: 'time_attack', label: 'Time Attack' },
                { id: 'coop_ai', label: 'Co-Op Luma AI' },
                { id: 'autopilot', label: 'AI Autopilot' }
              ] as const
            ).map((m) => (
              <FilterChip
                key={m.id}
                selected={cfg.mode.rulePreset === m.id}
                onClick={() => {
                  updateEditorConfig((p) => ({ ...p, mode: { ...p.mode, rulePreset: m.id } }));
                  if (m.id === 'coop_ai') updateSettings((s) => ({ ...s, aiMode: 'coop' }));
                  else if (m.id === 'autopilot') updateSettings((s) => ({ ...s, aiMode: 'autopilot' }));
                  else if (m.id === 'duel_1v1') updateSettings((s) => ({ ...s, activeGenreId: 'fighting' }));
                }}
              >
                {m.label}
              </FilterChip>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(['Easy', 'Normal', 'Hard'] as const).map((diff) => (
              <FilterChip
                key={diff}
                selected={cfg.mode.difficulty === diff}
                onClick={() => updateEditorConfig((p) => ({ ...p, mode: { ...p.mode, difficulty: diff } }))}
              >
                {diff}
              </FilterChip>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SliderField
              label={`Batas Waktu: ${cfg.mode.timeLimitSec} detik`}
              value={cfg.mode.timeLimitSec}
              min={45}
              max={600}
              step={15}
              onChange={(timeLimitSec) =>
                updateEditorConfig((p) => ({ ...p, mode: { ...p.mode, timeLimitSec } }))
              }
            />
            <SliderField
              label={`Target Skor Menang: ${cfg.mode.targetScore}`}
              value={cfg.mode.targetScore}
              min={300}
              max={9999}
              step={100}
              onChange={(targetScore) =>
                updateEditorConfig((p) => ({ ...p, mode: { ...p.mode, targetScore } }))
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ActionButton onClick={() => startOrRestartLevel(state.activeLevel)}>
              <Play className="h-4 w-4 shrink-0 fill-current" />
              <span>Mainkan Mode Ini</span>
            </ActionButton>
            <ActionButton variant="tonal" onClick={() => openStudioTab('arena')}>
              <Users className="h-4 w-4 shrink-0" />
              <span>Buka Arena Multiplayer WS</span>
            </ActionButton>
          </div>
        </Card>
      )}

      {/* 8. FITUR EDITOR */}
      {activeMod === 'features' && (
        <Card className="space-y-1.5">
          {(
            [
              { key: 'dashParry', label: 'Dash Parry & Pantul Proyektil', sub: 'Dash tepat waktu memantulkan peluru musuh' },
              { key: 'comboMultiplier', label: 'Combo Damage Multiplier', sub: 'Serangan beruntun menaikkan skor & bonus hit' },
              { key: 'floorSwitches', label: 'Saklar Lantai Pembuka Gerbang', sub: 'Gerbang membutuhkan saklar aktif di map' },
              { key: 'healingPotions', label: 'Healing Potions (Key H / Touch)', sub: 'Izinkan penggunaan ramuan pemulih HP' },
              { key: 'weatherParticles', label: 'Efek Partikel Cuaca & Kilatan', sub: 'Hujan, salju, dan percikan dash aktif' },
              { key: 'companionAutoHeal', label: 'Luma AI Auto-Heal (<40% HP)', sub: 'Rekan AI menyembuhkan Bowo otomatis' },
              { key: 'bossThreePhase', label: 'Boss Kala 3-Fase Adaptif', sub: 'Boss berevolusi di HP 66% & 33%' },
              { key: 'branchingDialogue', label: 'Dialog Pilihan Visual Novel', sub: 'Cabang cerita interaktif untuk story mode' },
              { key: 'autoCheckpoint', label: 'Auto-Checkpoint Per Chapter', sub: 'Simpan otomatis progres saat gerbang terbuka' }
            ] as const
          ).map((f) => (
            <SwitchRow
              key={f.key}
              label={f.label}
              subtitle={f.sub}
              checked={cfg.features[f.key]}
              onChange={(val) =>
                updateEditorConfig((p) => ({
                  ...p,
                  features: { ...p.features, [f.key]: val }
                }))
              }
            />
          ))}
        </Card>
      )}

      {/* 9. MEKANIK EDITOR */}
      {activeMod === 'mechanics' && (
        <Card className="space-y-3">
          <div className="grid grid-cols-3 gap-1.5">
            {(['low', 'balanced', 'intense'] as const).map((d) => (
              <FilterChip
                key={d}
                selected={cfg.mechanics.spawnDensity === d}
                onClick={() =>
                  updateEditorConfig((p) => ({ ...p, mechanics: { ...p.mechanics, spawnDensity: d } }))
                }
                className="capitalize"
              >
                Spawn: {d}
              </FilterChip>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {([15, 30, 60] as const).map((hz) => (
              <FilterChip
                key={hz}
                selected={cfg.mechanics.aiTickHz === hz}
                onClick={() => updateEditorConfig((p) => ({ ...p, mechanics: { ...p.mechanics, aiTickHz: hz } }))}
              >
                AI {hz}Hz
              </FilterChip>
            ))}
          </div>

          <hr style={{ borderColor: 'var(--me-border)' }} />

          <div className="text-xs font-bold">No-Code Event Rule Builder (WHEN → THEN)</div>
          <div className="grid grid-cols-3 gap-1.5">
            {['shard_collect', 'enemy_defeated', 'switch_activated'].map((c) => (
              <FilterChip key={c} selected={newRuleCond === c} onClick={() => setNewRuleCond(c)}>
                {c.split('_')[0]}
              </FilterChip>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {['score_100', 'heal_10', 'bonus_coin'].map((a) => (
              <FilterChip key={a} selected={newRuleAct === a} onClick={() => setNewRuleAct(a)}>
                {a}
              </FilterChip>
            ))}
          </div>
          <ActionButton
            fullWidth
            onClick={() => {
              const rule = {
                id: `rule_${Date.now() % 9999}`,
                condition: newRuleCond,
                action: newRuleAct,
                enabled: true
              };
              updateSettings((s) => ({ ...s, eventRules: [...s.eventRules, rule] }));
              showBanner(`Rule added: WHEN ${newRuleCond} -> ${newRuleAct}`);
            }}
          >
            Tambah Aturan Mekanik
          </ActionButton>
          <div className="space-y-1">
            {state.eventRules.map((rule) => (
              <SwitchRow
                key={rule.id}
                label={`WHEN ${rule.condition} -> ${rule.action}`}
                checked={rule.enabled}
                onChange={(enabled) =>
                  updateSettings((s) => ({
                    ...s,
                    eventRules: s.eventRules.map((r) => (r.id === rule.id ? { ...r, enabled } : r))
                  }))
                }
              />
            ))}
          </div>
        </Card>
      )}

      {/* 10. SCREEN EDITOR */}
      {activeMod === 'screen' && (
        <Card className="space-y-3">
          {/* Live HUD Mock Preview Box */}
          <div
            className="relative h-28 w-full overflow-hidden rounded-xl border p-2.5"
            style={{ backgroundColor: '#070d19', borderColor: 'var(--me-border)' }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5 text-[11px] text-slate-100">
                <div className="font-bold">
                  Lv.{state.activeLevel} {state.gameName}
                  {cfg.screen.showHpEnergy ? ' · HP 100/100 · EN 100' : ''}
                </div>
                {cfg.screen.hudLayout !== 'minimal' && (cfg.screen.showScoreCoins || cfg.screen.showFpsMeter) && (
                  <div style={{ color: '#38bdf8' }}>
                    {cfg.screen.showScoreCoins ? 'Shards 1/2 · Coins 12 · Score 420' : ''}
                    {cfg.screen.showScoreCoins && cfg.screen.showFpsMeter ? ' · ' : ''}
                    {cfg.screen.showFpsMeter ? '30 FPS' : ''}
                  </div>
                )}
                {cfg.screen.showObjective && cfg.screen.hudLayout !== 'minimal' && (
                  <div className="text-[10px] text-slate-300">Kumpulkan Shard &amp; buka Gerbang</div>
                )}
              </div>
              {cfg.screen.showMinimap && (
                <div className="h-9 w-16 shrink-0 rounded border border-sky-400/50 bg-slate-900/90 p-1 text-[9px] text-sky-300">
                  RADAR
                </div>
              )}
            </div>
            <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between text-[10px] text-slate-400">
              <span>Layout: {cfg.screen.hudLayout.toUpperCase()}</span>
              <span>{cfg.screen.titleSubtitle}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(['minimal', 'standard', 'boss_focus'] as const).map((hl) => (
              <FilterChip
                key={hl}
                selected={cfg.screen.hudLayout === hl}
                onClick={() => updateEditorConfig((p) => ({ ...p, screen: { ...p.screen, hudLayout: hl } }))}
                className="uppercase"
              >
                {hl.replace('_', ' ')}
              </FilterChip>
            ))}
          </div>

          <TextField
            label="Subjudul Layar Title"
            value={cfg.screen.titleSubtitle}
            onChange={(titleSubtitle) =>
              updateEditorConfig((p) => ({ ...p, screen: { ...p.screen, titleSubtitle } }))
            }
          />

          <div className="grid grid-cols-3 gap-1.5">
            {(['auto', 'portrait', 'landscape'] as const).map((ori) => (
              <FilterChip
                key={ori}
                selected={cfg.screen.orientationLock === ori}
                onClick={() =>
                  updateEditorConfig((p) => ({ ...p, screen: { ...p.screen, orientationLock: ori } }))
                }
                className="capitalize"
              >
                {ori}
              </FilterChip>
            ))}
          </div>

          <SwitchRow
            label="Tampilkan HP & Energy"
            checked={cfg.screen.showHpEnergy}
            onChange={(showHpEnergy) =>
              updateEditorConfig((p) => ({ ...p, screen: { ...p.screen, showHpEnergy } }))
            }
          />
          <SwitchRow
            label="Tampilkan Skor, Koin & Shards"
            checked={cfg.screen.showScoreCoins}
            onChange={(showScoreCoins) =>
              updateEditorConfig((p) => ({ ...p, screen: { ...p.screen, showScoreCoins } }))
            }
          />
          <SwitchRow
            label="Tampilkan Meter FPS"
            checked={cfg.screen.showFpsMeter}
            onChange={(showFpsMeter) =>
              updateEditorConfig((p) => ({ ...p, screen: { ...p.screen, showFpsMeter } }))
            }
          />
          <SwitchRow
            label="Tampilkan Objective Quest"
            checked={cfg.screen.showObjective}
            onChange={(showObjective) =>
              updateEditorConfig((p) => ({ ...p, screen: { ...p.screen, showObjective } }))
            }
          />
          <SwitchRow
            label="Tampilkan Radar Minimap di Kanvas"
            checked={cfg.screen.showMinimap}
            onChange={(showMinimap) =>
              updateEditorConfig((p) => ({ ...p, screen: { ...p.screen, showMinimap } }))
            }
          />
        </Card>
      )}

      {/* 11. AUDIO EDITOR */}
      {activeMod === 'audio' && (
        <Card className="space-y-3">
          <SwitchRow
            label="Mute Seluruh Audio"
            checked={state.muted}
            onChange={(muted) => updateSettings((s) => ({ ...s, muted }))}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SliderField
              label={`Volume BGM: ${Math.round(cfg.audio.bgmVolume * 100)}%`}
              value={cfg.audio.bgmVolume}
              min={0}
              max={1}
              step={0.05}
              onChange={(bgmVolume) => updateEditorConfig((p) => ({ ...p, audio: { ...p.audio, bgmVolume } }))}
            />
            <SliderField
              label={`Volume SFX: ${Math.round(cfg.audio.sfxVolume * 100)}%`}
              value={cfg.audio.sfxVolume}
              min={0}
              max={1}
              step={0.05}
              onChange={(sfxVolume) => updateEditorConfig((p) => ({ ...p, audio: { ...p.audio, sfxVolume } }))}
            />
            <SliderField
              label={`Tempo Tracker: ${cfg.audio.bpm} BPM`}
              value={cfg.audio.bpm}
              min={80}
              max={180}
              step={2}
              onChange={(bpm) => updateEditorConfig((p) => ({ ...p, audio: { ...p.audio, bpm } }))}
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(['triangle', 'square', 'sawtooth'] as const).map((wave) => (
              <FilterChip
                key={wave}
                selected={cfg.audio.preferredWave === wave}
                onClick={() => updateEditorConfig((p) => ({ ...p, audio: { ...p.audio, preferredWave: wave } }))}
                className="capitalize"
              >
                {wave}
              </FilterChip>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(['pentatonic', 'dorian', 'phrygian'] as const).map((sc) => (
              <FilterChip
                key={sc}
                selected={cfg.audio.scale === sc}
                onClick={() => updateEditorConfig((p) => ({ ...p, audio: { ...p.audio, scale: sc } }))}
                className="capitalize"
              >
                {sc}
              </FilterChip>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <ActionButton
              onClick={() => {
                const track = Generators.generateMusicTrack(707, cfg.audio.scale, cfg.audio.bpm);
                SoundEngine.playCustomTrack(track);
                showBanner(`Memutar BGM ${cfg.audio.scale} (${cfg.audio.bpm} BPM)`);
              }}
            >
              <Volume2 className="h-4 w-4 shrink-0" />
              <span>Tes BGM</span>
            </ActionButton>
            <ActionButton variant="tonal" onClick={() => SoundEngine.playSfx('parry', 0)}>
              Tes SFX
            </ActionButton>
            <ActionButton variant="outline" onClick={() => SoundEngine.stopTracker()}>
              Stop
            </ActionButton>
          </div>
        </Card>
      )}

      {/* 12. IO CONTROLLER EDITOR */}
      {activeMod === 'io' && (
        <Card className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <FilterChip
              selected={state.touchConfig.joystickSide === 'left'}
              onClick={() =>
                updateSettings((s) => ({ ...s, touchConfig: { ...s.touchConfig, joystickSide: 'left' } }))
              }
            >
              Joystick Kiri
            </FilterChip>
            <FilterChip
              selected={state.touchConfig.joystickSide === 'right'}
              onClick={() =>
                updateSettings((s) => ({ ...s, touchConfig: { ...s.touchConfig, joystickSide: 'right' } }))
              }
            >
              Joystick Kanan
            </FilterChip>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SliderField
              label={`Ukuran Tombol Aksi: ${state.touchConfig.buttonSize}px`}
              value={state.touchConfig.buttonSize}
              min={48}
              max={76}
              step={2}
              onChange={(buttonSize) =>
                updateSettings((s) => ({ ...s, touchConfig: { ...s.touchConfig, buttonSize } }))
              }
            />
            <SliderField
              label={`Diameter Joystick: ${state.touchConfig.joystickDiameter}px`}
              value={state.touchConfig.joystickDiameter}
              min={84}
              max={148}
              step={4}
              onChange={(joystickDiameter) =>
                updateSettings((s) => ({ ...s, touchConfig: { ...s.touchConfig, joystickDiameter } }))
              }
            />
            <SliderField
              label={`Deadzone Touch: ${Math.round(state.touchConfig.deadzone * 100)}%`}
              value={state.touchConfig.deadzone}
              min={0.05}
              max={0.35}
              step={0.02}
              onChange={(deadzone) =>
                updateSettings((s) => ({ ...s, touchConfig: { ...s.touchConfig, deadzone } }))
              }
            />
            <SliderField
              label={`Deadzone Gamepad: ${Math.round(cfg.io.gamepadDeadzone * 100)}%`}
              value={cfg.io.gamepadDeadzone}
              min={0.05}
              max={0.4}
              step={0.02}
              onChange={(gamepadDeadzone) =>
                updateEditorConfig((p) => ({ ...p, io: { ...p.io, gamepadDeadzone } }))
              }
            />
          </div>

          <SwitchRow
            label="Getar Haptik Sentuh"
            checked={state.touchConfig.haptics}
            onChange={(haptics) =>
              updateSettings((s) => ({ ...s, touchConfig: { ...s.touchConfig, haptics } }))
            }
          />
          <SwitchRow
            label="Deteksi Otomatis Controller / Gamepad USB-BT"
            checked={cfg.io.autoPollGamepad}
            onChange={(autoPollGamepad) =>
              updateEditorConfig((p) => ({ ...p, io: { ...p.io, autoPollGamepad } }))
            }
          />

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                { key: 'moveLeftKey', label: 'Kiri' },
                { key: 'moveRightKey', label: 'Kanan' },
                { key: 'jumpKey', label: 'Lompat' },
                { key: 'attackKey', label: 'Serang' },
                { key: 'dashKey', label: 'Dash' },
                { key: 'burstKey', label: 'Burst' },
                { key: 'potionKey', label: 'Potion' }
              ] as const
            ).map((kb) => (
              <label key={kb.key} className="block space-y-1 text-xs">
                <span style={{ color: 'var(--me-text-muted)' }}>{kb.label}</span>
                <select
                  value={cfg.io[kb.key]}
                  onChange={(e) =>
                    updateEditorConfig((p) => ({
                      ...p,
                      io: { ...p.io, [kb.key]: e.target.value }
                    }))
                  }
                  className="min-h-11 w-full rounded-xl border px-2 text-xs"
                  style={{
                    backgroundColor: 'var(--me-bg)',
                    borderColor: 'var(--me-border)',
                    color: 'var(--me-text)'
                  }}
                >
                  {KEY_CHOICES.map((kc) => (
                    <option key={kc} value={kc}>
                      {kc}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </Card>
      )}

      {/* 13. OPTIMASI EDITOR */}
      {activeMod === 'optimize' && (
        <Card className="space-y-3">
          <div className="grid grid-cols-4 gap-1.5">
            {DEVICE_TIERS.map((tier) => (
              <FilterChip
                key={tier}
                selected={state.requestedTier === tier}
                onClick={() => setDeviceTier(tier)}
              >
                {tier.toUpperCase()}
              </FilterChip>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {QolbuCore.VISUAL_QUALITY_PROFILES.map((vp) => (
              <FilterChip
                key={vp.id}
                selected={state.visualQuality === vp.id}
                onClick={() => updateSettings((s) => ({ ...s, visualQuality: vp.id }))}
                className="whitespace-nowrap"
              >
                {vp.label}
              </FilterChip>
            ))}
          </div>

          <SwitchRow
            label="Power-Save Auto Clamp (Itel A70 Safe)"
            checked={state.powerSaveAuto}
            onChange={(on) => setDeviceTier(state.requestedTier, on)}
          />
          <SwitchRow
            label="Kurangi Efek Camera Shake"
            checked={state.reduceShake}
            onChange={(reduceShake) => updateSettings((s) => ({ ...s, reduceShake }))}
          />
          <SwitchRow
            label="High Contrast Aksesibilitas"
            checked={state.highContrast}
            onChange={(highContrast) => updateSettings((s) => ({ ...s, highContrast }))}
          />

          <div
            className="tabular-nums space-y-1 rounded-xl border p-3 text-xs"
            style={{ backgroundColor: 'var(--me-bg)', borderColor: 'var(--me-border)', color: 'var(--me-text-muted)' }}
          >
            <div className="font-bold" style={{ color: 'var(--me-primary)' }}>
              Profil Aktif: {state.deviceProfile.activeTier.toUpperCase()} · {state.deviceProfile.targetFps} FPS · DPR{' '}
              {state.deviceProfile.dprCap}x · Max Partikel {state.deviceProfile.particleMax}
            </div>
            <div>
              Hardware Aktual: {runtimeCaps.cores} cores · Touch {runtimeCaps.maxTouchPoints} pts · DPR {runtimeCaps.dpr}x ·
              WebAudio {runtimeCaps.webAudio ? 'ON' : 'OFF'}
            </div>
            <div>{runtimeCaps.policyNote}</div>
          </div>
        </Card>
      )}
    </div>
  );
};
