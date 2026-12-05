import React, { useState } from 'react';
import { Award, Check, Lock, Palette, Settings2, ShieldAlert, Wrench, X } from 'lucide-react';
import {
  type RacingEventKind,
  type RacingHandlingProfile,
  type RacingVehicleClass
} from '../engine/racingContracts';
import {
  computeGarageTuning,
  createDefaultGarageLoadout,
  createDefaultRacingCareer,
  RACING_LIVERIES,
  RACING_PAINTS,
  RACING_UPGRADE_PARTS,
  VEHICLE_CLASS_SPECS
} from '../engine/racingGarage';
import { useEngineStore } from '../state/useEngineStore';
import { ActionButton, FilterChip } from './ui/Primitives';

interface RacingGarageModalProps {
  open: boolean;
  onClose: () => void;
  onRestartRace?: () => void;
}

const VEHICLE_CLASSES: RacingVehicleClass[] = ['car', 'motorcycle', 'suv', 'truck', 'offroad'];
const HANDLING_PROFILES: { id: RacingHandlingProfile; label: string }[] = [
  { id: 'arcade', label: 'Arcade' },
  { id: 'simulation', label: 'Simulation' },
  { id: 'drift', label: 'Drift' }
];
const EVENT_KINDS: { id: RacingEventKind; label: string }[] = [
  { id: 'circuit', label: 'Circuit' },
  { id: 'street', label: 'Street' },
  { id: 'offroad', label: 'Off-Road' },
  { id: 'drift-challenge', label: 'Drift Attack' },
  { id: 'time-trial', label: 'Time Trial' }
];

export const RacingGarageModal: React.FC<RacingGarageModalProps> = ({
  open,
  onClose,
  onRestartRace
}) => {
  const {
    state,
    selectRacingVehicleClass,
    setRacingHandlingAndEvent,
    selectRacingCosmetic,
    purchaseRacingUpgrade,
    showBanner
  } = useEngineStore();

  const [feedback, setFeedback] = useState<string | null>(null);

  if (!open) return null;

  const loadout = state.racingGarage ?? createDefaultGarageLoadout('car');
  const career = state.racingCareer ?? createDefaultRacingCareer();
  const tuning = computeGarageTuning(loadout);
  const activeBiome = state.activeRacingContract?.route.biome ?? 'circuit';
  const bestBiomeMs = career.bestTimeByBiomeMs[activeBiome];
  const bestBiomeDrift = career.bestDriftByBiome[activeBiome] ?? 0;

  const statRows = [
    {
      label: 'Top Speed',
      before: `${Math.round(tuning.beforeTuning.maxForwardSpeedMps * 3.6)} km/h`,
      after: `${Math.round(tuning.afterTuning.maxForwardSpeedMps * 3.6)} km/h`,
      delta: tuning.deltas.maxForwardSpeedMps > 0 ? `+${Math.round(tuning.deltas.maxForwardSpeedMps * 3.6)} km/h` : '0',
      pct: Math.min(100, (tuning.afterTuning.maxForwardSpeedMps / 100) * 100)
    },
    {
      label: 'Akselerasi',
      before: `${tuning.beforeTuning.accelerationMps2.toFixed(1)}`,
      after: `${tuning.afterTuning.accelerationMps2.toFixed(1)}`,
      delta: tuning.deltas.accelerationMps2 > 0 ? `+${tuning.deltas.accelerationMps2.toFixed(1)}` : '0',
      pct: Math.min(100, (tuning.afterTuning.accelerationMps2 / 18) * 100)
    },
    {
      label: 'Pengereman',
      before: `${tuning.beforeTuning.brakingMps2.toFixed(1)}`,
      after: `${tuning.afterTuning.brakingMps2.toFixed(1)}`,
      delta: tuning.deltas.brakingMps2 > 0 ? `+${tuning.deltas.brakingMps2.toFixed(1)}` : '0',
      pct: Math.min(100, (tuning.afterTuning.brakingMps2 / 30) * 100)
    },
    {
      label: 'Kemudi',
      before: `${tuning.beforeTuning.steeringResponse.toFixed(2)}`,
      after: `${tuning.afterTuning.steeringResponse.toFixed(2)}`,
      delta: tuning.deltas.steeringResponse > 0 ? `+${tuning.deltas.steeringResponse.toFixed(2)}` : '0',
      pct: Math.min(100, (tuning.afterTuning.steeringResponse / 3.5) * 100)
    }
  ];

  const handleBuyOrEquip = (partId: string) => {
    const res = purchaseRacingUpgrade(partId);
    if (!res.ok) {
      const msg = res.reason ?? 'Upgrade ditolak.';
      setFeedback(msg);
      showBanner(msg);
    } else {
      const msg = 'Upgrade terpasang & profil kendaraan diperbarui.';
      setFeedback(msg);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Garasi & Kustomisasi Balap"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(5, 8, 16, 0.86)' }}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
      >
        <div
          className="flex items-center justify-between gap-2 border-b px-4 py-3"
          style={{ borderColor: 'var(--me-border)' }}
        >
          <div className="min-w-0">
            <h2 className="font-display truncate text-base font-bold sm:text-lg">
              Garasi &amp; Karier Balap Lokal
            </h2>
            <p className="tabular-nums text-xs" style={{ color: 'var(--me-primary)' }}>
              Kredit: {career.credits} CR · Menang {career.wins}/{career.racesCompleted} · Biome:{' '}
              {activeBiome.toUpperCase()}
              {bestBiomeMs ? ` · Best ${(bestBiomeMs / 1000).toFixed(1)}s` : ''}
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup Garasi"
            onClick={onClose}
            className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border"
            style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-left">
          {/* Truthful Phase E boundary note */}
          <div
            className="flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px]"
            style={{
              backgroundColor: 'rgba(245, 158, 11, 0.08)',
              borderColor: 'rgba(245, 158, 11, 0.4)',
              color: 'var(--me-text-muted)'
            }}
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Mode Balap Lokal &amp; AI Rivals (Phase B–D aktif). Matchmaking online (Phase E) dinonaktifkan sampai
              server auth &amp; validasi otoritatif tersedia.
            </span>
          </div>

          {feedback && (
            <div
              role="status"
              className="rounded-xl border px-3 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'rgba(56, 189, 248, 0.12)',
                borderColor: 'var(--me-primary)',
                color: 'var(--me-text)'
              }}
            >
              {feedback}
            </div>
          )}

          {/* Vehicle Class */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Settings2 className="h-3.5 w-3.5" style={{ color: 'var(--me-primary)' }} />
              <span>Kelas Kendaraan</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {VEHICLE_CLASSES.map((cls) => (
                <FilterChip
                  key={cls}
                  selected={loadout.vehicleClass === cls}
                  onClick={() => selectRacingVehicleClass(cls)}
                  className="text-xs"
                >
                  {VEHICLE_CLASS_SPECS[cls].label.split(' ')[0]}
                </FilterChip>
              ))}
            </div>
            <p className="text-[11px]" style={{ color: 'var(--me-text-muted)' }}>
              {VEHICLE_CLASS_SPECS[loadout.vehicleClass].summary}
            </p>
          </div>

          {/* Handling & Event */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="text-xs font-bold">Profil Handling</div>
              <div className="grid grid-cols-3 gap-1.5">
                {HANDLING_PROFILES.map((hp) => (
                  <FilterChip
                    key={hp.id}
                    selected={loadout.handling === hp.id}
                    onClick={() => setRacingHandlingAndEvent({ handling: hp.id })}
                    className="text-xs"
                  >
                    {hp.label}
                  </FilterChip>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-bold">Mode Event</div>
              <div className="flex flex-wrap gap-1.5">
                {EVENT_KINDS.map((ev) => (
                  <FilterChip
                    key={ev.id}
                    selected={loadout.event === ev.id}
                    onClick={() => setRacingHandlingAndEvent({ event: ev.id })}
                    className="text-xs"
                  >
                    {ev.label}
                  </FilterChip>
                ))}
              </div>
            </div>
          </div>

          {/* Cosmetics (strictly zero physics stat delta) */}
          <div
            className="space-y-2 rounded-xl border p-3"
            style={{ backgroundColor: 'var(--me-bg)', borderColor: 'var(--me-border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Palette className="h-3.5 w-3.5" style={{ color: 'var(--me-primary)' }} />
                <span>Kosmetik Visual (Cat &amp; Livery)</span>
              </div>
              <span className="text-[10px] font-semibold text-emerald-400">0 perubahan stat fisik</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {RACING_PAINTS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectRacingCosmetic({ paintId: p.id })}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold"
                  style={{
                    backgroundColor: loadout.paintId === p.id ? 'rgba(56, 189, 248, 0.16)' : 'var(--me-surface)',
                    borderColor: loadout.paintId === p.id ? 'var(--me-primary)' : 'var(--me-border)'
                  }}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-white/40"
                    style={{ backgroundColor: p.primaryHex }}
                  />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {RACING_LIVERIES.map((liv) => (
                <FilterChip
                  key={liv.id}
                  selected={loadout.liveryId === liv.id}
                  onClick={() => selectRacingCosmetic({ liveryId: liv.id })}
                  className="text-xs"
                >
                  {liv.label}
                </FilterChip>
              ))}
            </div>
          </div>

          {/* Stat Preview Before/After */}
          <div
            className="space-y-2 rounded-xl border p-3"
            style={{ backgroundColor: 'var(--me-bg)', borderColor: 'var(--me-border)' }}
          >
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Perbandingan Stat Mekanik (Before → After)</span>
              {bestBiomeDrift > 0 && (
                <span className="tabular-nums text-[11px]" style={{ color: 'var(--me-primary)' }}>
                  Best Drift {activeBiome}: {bestBiomeDrift}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {statRows.map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="tabular-nums flex items-center justify-between text-[11px]">
                    <span style={{ color: 'var(--me-text-muted)' }}>{row.label}</span>
                    <span className="font-semibold">
                      {row.before} → <strong style={{ color: 'var(--me-primary)' }}>{row.after}</strong>{' '}
                      {row.delta !== '0' && <span className="text-emerald-400">({row.delta})</span>}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${row.pct}%`, backgroundColor: 'var(--me-primary)' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Mechanical Upgrades */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Wrench className="h-3.5 w-3.5" style={{ color: 'var(--me-primary)' }} />
              <span>Upgrade Mekanik Tervalidasi ({career.credits} CR)</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {RACING_UPGRADE_PARTS.map((part) => {
                const compatible = part.compatibleClasses.includes(loadout.vehicleClass);
                const owned = loadout.ownedPartIds.includes(part.id);
                const equipped = loadout.installedParts[part.slot] === part.id;
                const prereqMissing =
                  Boolean(part.prerequisitePartId) &&
                  !loadout.ownedPartIds.includes(part.prerequisitePartId!) &&
                  loadout.installedParts[part.slot] !== part.prerequisitePartId;
                const affordable = career.credits >= part.cost;

                return (
                  <div
                    key={part.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border p-2.5"
                    style={{
                      backgroundColor: equipped ? 'rgba(16, 185, 129, 0.08)' : 'var(--me-surface-variant)',
                      borderColor: equipped ? '#10b981' : 'var(--me-border)',
                      opacity: compatible ? 1 : 0.62
                    }}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold">{part.name}</span>
                        <span
                          className="tabular-nums text-[10px] font-bold uppercase"
                          style={{ color: equipped ? '#10b981' : 'var(--me-primary)' }}
                        >
                          {part.slot} · T{part.tier}
                        </span>
                      </div>
                      <p className="text-[11px]" style={{ color: 'var(--me-text-muted)' }}>
                        {part.summary}
                      </p>
                      {!compatible && (
                        <p className="text-[10px] font-semibold text-rose-400">
                          Tidak kompatibel dengan {VEHICLE_CLASS_SPECS[loadout.vehicleClass].label}
                        </p>
                      )}
                      {compatible && prereqMissing && (
                        <p className="text-[10px] font-semibold text-amber-400">
                          Butuh prerequisite: {part.prerequisitePartId}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!compatible || (prereqMissing && !owned)}
                      onClick={() => handleBuyOrEquip(part.id)}
                      className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-55"
                      style={{
                        backgroundColor: equipped
                          ? '#10b981'
                          : owned
                            ? 'var(--me-primary)'
                            : affordable && compatible && !prereqMissing
                              ? 'var(--me-surface)'
                              : 'var(--me-bg)',
                        borderColor: equipped ? '#10b981' : 'var(--me-border)',
                        color: equipped || owned ? '#090f1d' : 'var(--me-text)'
                      }}
                    >
                      {equipped ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Terpasang</span>
                        </>
                      ) : owned ? (
                        <span>Pasang (Milik Sendiri)</span>
                      ) : !compatible || prereqMissing ? (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          <span>Terkunci · {part.cost} CR</span>
                        </>
                      ) : (
                        <span>Beli &amp; Pasang · {part.cost} CR</span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {career.recentReplayTags.length > 0 && (
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Award className="h-3.5 w-3.5" style={{ color: 'var(--me-primary)' }} />
                <span>Riwayat Balap Lokal Terbaru</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {career.recentReplayTags.slice(0, 4).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border px-2 py-1 text-[10px] font-medium"
                    style={{ backgroundColor: 'var(--me-bg)', borderColor: 'var(--me-border)' }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div
          className="flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3"
          style={{ borderColor: 'var(--me-border)' }}
        >
          {onRestartRace && (
            <ActionButton
              variant="tonal"
              onClick={() => {
                onClose();
                onRestartRace();
              }}
            >
              Terapkan &amp; Mulai Balapan
            </ActionButton>
          )}
          <ActionButton onClick={onClose}>Selesai</ActionButton>
        </div>
      </div>
    </div>
  );
};
