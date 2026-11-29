import { DeviceProfile, DeviceTierId } from './types';

export interface ViewportBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface DynamicResUpdate {
  nextScale: number;
  emaMs: number;
}

export const Culling = {
  isRectInViewport(
    x: number,
    y: number,
    w: number,
    h: number,
    vp: ViewportBounds,
    margin = 48
  ): boolean {
    return (
      x + w >= vp.left - margin &&
      x <= vp.right + margin &&
      y + h >= vp.top - margin &&
      y <= vp.bottom + margin
    );
  },

  isCircleInViewport(
    cx: number,
    cy: number,
    r: number,
    vp: ViewportBounds,
    margin = 48
  ): boolean {
    return (
      cx + r >= vp.left - margin &&
      cx - r <= vp.right + margin &&
      cy + r >= vp.top - margin &&
      cy - r <= vp.bottom + margin
    );
  },

  isPointInViewport(
    x: number,
    y: number,
    vp: ViewportBounds,
    margin = 32
  ): boolean {
    return (
      x >= vp.left - margin &&
      x <= vp.right + margin &&
      y >= vp.top - margin &&
      y <= vp.bottom + margin
    );
  }
};

export const DeviceProfiler = {
  detectHardwareTier(): DeviceTierId {
    if (typeof navigator === 'undefined') return 'eco';
    const nav = navigator as Navigator & { deviceMemory?: number };
    return this.classifyHardwareTier(nav.deviceMemory ?? 3, nav.hardwareConcurrency ?? 4);
  },

  // Browser deviceMemory is deliberately coarse; treat 4 GB devices as Eco.
  // This is a conservative profile selector, not a benchmark of physical RAM.
  classifyHardwareTier(memGb: number, cores: number): DeviceTierId {
    const safeMemory = Number.isFinite(memGb) && memGb > 0 ? memGb : 3;
    const safeCores = Number.isFinite(cores) && cores > 0 ? cores : 4;
    if (safeMemory <= 4 || safeCores <= 4) return 'eco';
    if (safeMemory <= 6 || safeCores <= 6) return 'mid';
    return 'hd';
  },

  createDeviceProfile(
    requestedTier: DeviceTierId,
    powerSaveAuto: boolean
  ): DeviceProfile {
    const activeTier = requestedTier === 'auto' ? this.detectHardwareTier() : requestedTier;
    if (activeTier === 'eco') {
      return {
        requestedTier,
        activeTier: 'eco',
        targetFps: 30,
        dprCap: 1.25,
        dynamicScale: 0.8,
        shadowBlur: 0,
        particleMax: 45,
        powerSaveAuto,
        renderer: 'HTML5 Canvas 2D (Itel A70 Eco)'
      };
    }
    if (activeTier === 'mid') {
      return {
        requestedTier,
        activeTier: 'mid',
        targetFps: powerSaveAuto ? 45 : 60,
        dprCap: 1.6,
        dynamicScale: 0.92,
        shadowBlur: 2,
        particleMax: 96,
        powerSaveAuto,
        renderer: 'HTML5 Canvas 2D (Mid Tier)'
      };
    }
    return {
      requestedTier,
      activeTier: 'hd',
      targetFps: 60,
      dprCap: 2.0,
      dynamicScale: 1.0,
      shadowBlur: 6,
      particleMax: 160,
      powerSaveAuto,
      renderer: 'HTML5 Canvas 2D (HD 60Hz)'
    };
  },

  updateDynamicResolution(
    profile: DeviceProfile,
    frameMs: number,
    currentScale: number,
    previousEmaMs = frameMs
  ): DynamicResUpdate {
    const safeFps = Number.isFinite(profile.targetFps) && profile.targetFps > 0
      ? profile.targetFps
      : 30;
    const safeFrameMs = Number.isFinite(frameMs) && frameMs > 0 ? frameMs : 1000 / safeFps;
    const profileScale = Number.isFinite(profile.dynamicScale) ? profile.dynamicScale : 1;
    const safeScale = Number.isFinite(currentScale)
      ? Math.min(1, Math.max(0.6, currentScale))
      : Math.min(1, Math.max(0.6, profileScale));
    const safePreviousEma = Number.isFinite(previousEmaMs) && previousEmaMs > 0
      ? previousEmaMs
      : safeFrameMs;
    const emaMs = safePreviousEma + (safeFrameMs - safePreviousEma) * 0.18;
    const budgetMs = 1000 / safeFps;
    let nextScale = safeScale;

    // Hysteresis avoids scale oscillation around the frame budget.
    if (emaMs > budgetMs * 1.08) {
      nextScale = Math.max(0.6, safeScale - 0.05);
    } else if (emaMs < budgetMs * 0.72) {
      nextScale = Math.min(1, safeScale + 0.02);
    }
    return {
      nextScale: Math.round(nextScale * 100) / 100,
      emaMs
    };
  }
};
