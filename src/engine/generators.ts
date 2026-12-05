import { ArtStyles } from './artStyles';
import { BytecodeVm } from './bytecodeVm';
import { simKindForGenre } from './gameSimulationData';
import { buildRuntimeWorldLayoutFromVariation } from './proceduralWorld';
import { type RacingContract } from './racingContracts';
import {
  AiPlayMode,
  ArtStyleId,
  AtelierSetupSpec,
  CutsceneKeyframe,
  EnginePatternId,
  GeneratedCharacterSpec,
  GeneratedCutsceneSpec,
  GeneratedDubbingSpec,
  GeneratedGameplayBundleSpec,
  GeneratedImageSpriteSpec,
  GeneratedPlatformTargetSpec,
  GeneratedPropSpec,
  GeneratedRig3DSpec,
  GeneratedSfxSpec,
  GeneratedStateMachineSpec,
  GeneratedTerrainSpec,
  GeneratedTrackSpec,
  GeneratedWorldVariationSpec,
  PhysicsMode,
  RenderMode,
  ShareableGamePayload,
  WeatherKind
} from './types';

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}

function hslToHex(hDeg: number, sPct: number, lPct: number): string {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const s = Math.max(0, Math.min(1, sPct / 100));
  const l = Math.max(0, Math.min(1, lPct / 100));
  const toByteHex = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0');
  if (s === 0) {
    const gray = toByteHex(l);
    return `#${gray}${gray}${gray}`;
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return `#${toByteHex(hue2rgb(h + 1 / 3))}${toByteHex(hue2rgb(h))}${toByteHex(hue2rgb(h - 1 / 3))}`;
}

/**
 * Resolve palette themes from complete words/phrases only.
 * Avoids substring collisions such as "es" inside "heroes" or "api" inside "rapid".
 */
export function getPromptPaletteTheme(prompt: string): 'fire' | 'ice' | 'forest' | 'void' | null {
  const text = prompt.toLowerCase();
  if (/(^|[^\p{L}\p{N}_])(?:fire|api|crimson)(?=$|[^\p{L}\p{N}_])/u.test(text)) return 'fire';
  if (/(^|[^\p{L}\p{N}_])(?:ice|frost|salju)(?=$|[^\p{L}\p{N}_])/u.test(text)) return 'ice';
  if (/(^|[^\p{L}\p{N}_])(?:forest|hutan|emerald)(?=$|[^\p{L}\p{N}_])/u.test(text)) return 'forest';
  if (/(^|[^\p{L}\p{N}_])(?:void|shadow|obsidian)(?=$|[^\p{L}\p{N}_])/u.test(text)) return 'void';
  return null;
}

export function generatePaletteHarmonyFromPrompt(
  seed: number,
  prompt: string,
  styleId: ArtStyleId = 'pixel'
): { theme: ReturnType<typeof getPromptPaletteTheme>; scheme: string; primary: string; cloak: string; accent: string } {
  const rng = BytecodeVm.createSeedRng((seed ^ hashString(prompt)) >>> 0 || 1);
  const schemes = ['complementary', 'split_comp', 'triadic', 'tetradic', 'analogous'] as const;
  const scheme = schemes[Math.floor(rng() * schemes.length)] ?? 'complementary';
  const theme = getPromptPaletteTheme(prompt);
  let baseHue = (seed * 137.507764 + rng() * 54) % 360;
  if (theme === 'fire') baseHue = (6 + rng() * 26) % 360;
  else if (theme === 'ice') baseHue = 195 + rng() * 32;
  else if (theme === 'forest') baseHue = 128 + rng() * 36;
  else if (theme === 'void') baseHue = 264 + rng() * 34;

  const sat = styleId === 'cyberpunk' ? 92 : styleId === 'watercolor' ? 68 : 80;
  const off1 = scheme === 'complementary' ? 180 : scheme === 'split_comp' ? 150 : scheme === 'triadic' ? 120 : scheme === 'tetradic' ? 90 : 32;
  const off2 = scheme === 'complementary' ? 200 : scheme === 'split_comp' ? 210 : scheme === 'triadic' ? 240 : scheme === 'tetradic' ? 180 : -32;
  return {
    theme,
    scheme,
    primary: hslToHex(baseHue, sat, 49),
    cloak: hslToHex(baseHue + off2, Math.max(45, sat - 10), 44),
    accent: hslToHex(baseHue + off1, Math.min(98, sat + 10), 60)
  };
}

const VALID_STYLES: ArtStyleId[] = [
  'pixel', 'anime', 'cartoon', 'minimal', 'retro', 'cyberpunk',
  'lowpoly', 'watercolor', 'chibi', 'isometric', 'silhouette', 'voxel'
];
const VALID_ENGINES: EnginePatternId[] = [
  'godot', 'unity', 'unreal', 'rpgmaker', 'mugen', 'renpy', 'love2d', 'cocos'
];
const VALID_RENDER: RenderMode[] = ['2D', '2.5D', '3D-Stack'];
const VALID_PHYSICS: PhysicsMode[] = ['Arcade', 'Realistic', 'Zero-G'];
const VALID_WEATHER: WeatherKind[] = ['Cerah', 'Hujan', 'Salju'];
const VALID_AI: AiPlayMode[] = ['off', 'coop', 'autopilot'];

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += B64_CHARS[(triple >> 18) & 63];
    out += B64_CHARS[(triple >> 12) & 63];
    if (has1) out += B64_CHARS[(triple >> 6) & 63];
    if (has2) out += B64_CHARS[triple & 63];
  }
  return out;
}

function base64UrlToBytes(b64Url: string): Uint8Array {
  const clean = b64Url.replace(/=+$/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_CHARS.indexOf(clean[i]);
    const c1 = i + 1 < clean.length ? B64_CHARS.indexOf(clean[i + 1]) : -1;
    const c2 = i + 2 < clean.length ? B64_CHARS.indexOf(clean[i + 2]) : -1;
    const c3 = i + 3 < clean.length ? B64_CHARS.indexOf(clean[i + 3]) : -1;
    if (c0 < 0 || c1 < 0) throw new Error('Invalid base64url');
    const v0 = c0;
    const v1 = c1;
    const v2 = c2 >= 0 ? c2 : 0;
    const v3 = c3 >= 0 ? c3 : 0;
    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    bytes.push((triple >> 16) & 0xff);
    if (c2 >= 0) bytes.push((triple >> 8) & 0xff);
    if (c3 >= 0) bytes.push(triple & 0xff);
  }
  return new Uint8Array(bytes);
}

const ATELIER_PRESETS: Record<string, AtelierSetupSpec> = {
  guardian_mint: {
    presetId: 'guardian_mint',
    label: 'Guardian Mint',
    tint: '#b3ffe0',
    sy: 1.0,
    animSpeed: 1.0,
    animBlend: 0.25,
    poseAnglesDeg: { bone_1: 0, bone_2: 4, bone_3: -6 },
    rawJson: '{"app":"CharacterAtelier","settings":{"tint":"#b3ffe0","sy":1.0,"animSpeed":1.0}}'
  },
  cobalt_knight: {
    presetId: 'cobalt_knight',
    label: 'Cobalt Knight',
    tint: '#b9c8ff',
    sy: 1.05,
    animSpeed: 0.9,
    animBlend: 0.3,
    poseAnglesDeg: { bone_1: 2, bone_2: -8, bone_3: 8 },
    rawJson: '{"app":"CharacterAtelier","settings":{"tint":"#b9c8ff","sy":1.05,"animSpeed":0.9}}'
  },
  amber_rogue: {
    presetId: 'amber_rogue',
    label: 'Amber Rogue',
    tint: '#fde68a',
    sy: 0.95,
    animSpeed: 1.25,
    animBlend: 0.2,
    poseAnglesDeg: { bone_1: -5, bone_2: 10, bone_3: -12 },
    rawJson: '{"app":"CharacterAtelier","settings":{"tint":"#fde68a","sy":0.95,"animSpeed":1.25}}'
  },
  atelier_v2_rest: {
    presetId: 'atelier_v2_rest',
    label: 'Atelier V2 12-Bone',
    tint: '#f1f5f9',
    sy: 1.15,
    animSpeed: 1.0,
    animBlend: 0.25,
    poseAnglesDeg: { bone_2: 45, bone_3: -45, bone_4: -9, bone_5: 14, bone_6: -14, bone_7: 45, bone_8: 45, bone_9: -8, bone_10: 9, bone_11: -21, bone_12: 45 },
    rawJson: '{"app":"CharacterAtelier","version":2,"settings":{"tint":"#ffffff","style":"original","roughness":0.8,"sx":0.93,"sy":1.15,"sz":1.03,"quality":"eco","clip":"rest"}}'
  }
};

export const Generators = {
  listAtelierPresets(): AtelierSetupSpec[] {
    return Object.values(ATELIER_PRESETS);
  },

  encodeGameSharePayload(payload: ShareableGamePayload): string {
    const clean: ShareableGamePayload = {
      v: 1,
      title: payload.title.replace(/[<>]/g, '').trim().slice(0, 64) || 'Mungil Game',
      prompt: payload.prompt.replace(/[<>]/g, '').trim().slice(0, 220) || payload.title,
      enginePattern: VALID_ENGINES.includes(payload.enginePattern) ? payload.enginePattern : 'godot',
      genreId: payload.genreId.replace(/[^a-z0-9_]/gi, '').slice(0, 24) || 'platformer',
      renderMode: VALID_RENDER.includes(payload.renderMode) ? payload.renderMode : '2.5D',
      physicsMode: VALID_PHYSICS.includes(payload.physicsMode) ? payload.physicsMode : 'Arcade',
      styleId: VALID_STYLES.includes(payload.styleId) ? payload.styleId : 'pixel',
      weather: VALID_WEATHER.includes(payload.weather) ? payload.weather : 'Cerah',
      aiMode: VALID_AI.includes(payload.aiMode) ? payload.aiMode : 'coop',
      activeLevel: Math.min(3, Math.max(1, Math.round(payload.activeLevel || 1))),
      speedMul: Math.min(1.8, Math.max(0.6, Number((payload.speedMul || 1).toFixed(2)))),
      gravityMul: Math.min(1.8, Math.max(0, Number((payload.gravityMul ?? 1).toFixed(2))))
    };
    const bytes = new TextEncoder().encode(JSON.stringify(clean));
    return bytesToBase64Url(bytes);
  },

  decodeGameSharePayload(rawInput: string): ShareableGamePayload | null {
    try {
      let token = rawInput.trim();
      if (!token) return null;
      const hashIdx = token.indexOf('#g=');
      if (hashIdx >= 0) token = token.slice(hashIdx + 3);
      else if (token.startsWith('g=')) token = token.slice(2);
      const ampIdx = token.indexOf('&');
      if (ampIdx >= 0) token = token.slice(0, ampIdx);
      if (!token || token.length > 2048) return null;

      const bytes = base64UrlToBytes(token);
      const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<ShareableGamePayload>;
      if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) return null;
      if (typeof parsed.title !== 'string' || typeof parsed.prompt !== 'string') return null;

      return {
        v: 1,
        title: parsed.title.replace(/[<>]/g, '').trim().slice(0, 64) || 'Shared Mungil Game',
        prompt: parsed.prompt.replace(/[<>]/g, '').trim().slice(0, 220) || 'Shared Mungil Quest',
        enginePattern: VALID_ENGINES.includes(parsed.enginePattern as EnginePatternId)
          ? (parsed.enginePattern as EnginePatternId)
          : 'godot',
        genreId:
          typeof parsed.genreId === 'string' && parsed.genreId
            ? parsed.genreId.replace(/[^a-z0-9_]/gi, '').slice(0, 24)
            : 'platformer',
        renderMode: VALID_RENDER.includes(parsed.renderMode as RenderMode)
          ? (parsed.renderMode as RenderMode)
          : '2.5D',
        physicsMode: VALID_PHYSICS.includes(parsed.physicsMode as PhysicsMode)
          ? (parsed.physicsMode as PhysicsMode)
          : 'Arcade',
        styleId: VALID_STYLES.includes(parsed.styleId as ArtStyleId)
          ? (parsed.styleId as ArtStyleId)
          : 'pixel',
        weather: VALID_WEATHER.includes(parsed.weather as WeatherKind)
          ? (parsed.weather as WeatherKind)
          : 'Cerah',
        aiMode: VALID_AI.includes(parsed.aiMode as AiPlayMode)
          ? (parsed.aiMode as AiPlayMode)
          : 'coop',
        activeLevel: Math.min(3, Math.max(1, Math.round(Number(parsed.activeLevel) || 1))),
        speedMul: Math.min(1.8, Math.max(0.6, Number(parsed.speedMul) || 1)),
        gravityMul: Math.min(1.8, Math.max(0, Number.isFinite(Number(parsed.gravityMul)) ? Number(parsed.gravityMul) : 1))
      };
    } catch {
      return null;
    }
  },

  buildSocialShareText(payload: ShareableGamePayload, url: string): string {
    return `Mainkan "${payload.title}" (${payload.genreId.toUpperCase()} · ${payload.enginePattern.toUpperCase()} · ${payload.styleId}) dibuat 1-prompt di Mungil Engine! Buka & langsung main di HP/Web: ${url}`;
  },

  buildSocialShareTargets(
    payload: ShareableGamePayload,
    url: string
  ): { id: string; label: string; href: string }[] {
    const shareText = this.buildSocialShareText(payload, url);
    const encUrl = encodeURIComponent(url);
    const encText = encodeURIComponent(shareText);
    const encShort = encodeURIComponent(`Mainkan game "${payload.title}" buatan 1-prompt di Mungil Engine!`);
    return [
      { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${encText}` },
      { id: 'x', label: 'X / Twitter', href: `https://twitter.com/intent/tweet?text=${encShort}&url=${encUrl}` },
      { id: 'telegram', label: 'Telegram', href: `https://t.me/share/url?url=${encUrl}&text=${encShort}` },
      { id: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encUrl}` }
    ];
  },

  generateCharacter(seed: number, dimension: string, archetype: string): GeneratedCharacterSpec {
    const rng = BytecodeVm.createSeedRng(seed);
    const palettes: [string, string, string][] = [
      ['#38bdf8', '#0284c7', '#fde047'],
      ['#34d399', '#059669', '#fbbf24'],
      ['#f472b6', '#be185d', '#38bdf8'],
      ['#a78bfa', '#6d28d9', '#fde047']
    ];
    const pick = palettes[Math.min(palettes.length - 1, Math.max(0, Math.floor(rng() * palettes.length)))];
    const weapons = ['Light Blade', 'Lantern Spear', 'Rune Staff', 'Twin Sai'];
    const weapon = weapons[Math.min(weapons.length - 1, Math.max(0, Math.floor(rng() * weapons.length)))];
    const grid: string[] = [];
    for (let row = 0; row < 12; row++) {
      const chars = new Array<string>(12).fill('.');
      for (let col = 0; col < 6; col++) {
        const filled =
          (row >= 1 && row <= 3 && col >= 3 && col <= 5) ||
          (row >= 4 && row <= 8 && col >= 2 && col <= 5 && rng() > 0.22) ||
          (row >= 9 && row <= 10 && col >= 3 && col <= 4);
        const ch = !filled ? '.' : row <= 3 ? 'H' : col === 2 ? 'C' : 'B';
        chars[col] = ch;
        chars[11 - col] = ch;
      }
      grid.push(chars.join(''));
    }
    return {
      id: `char_${seed}_${archetype}`,
      name: `${archetype} #${Math.abs(seed % 1000)}`,
      seed,
      dimension,
      archetype,
      primaryColor: pick[0],
      cloakColor: pick[1],
      accentColor: pick[2],
      weapon,
      hpBonus: Math.floor((rng() * 30) / 5) * 5,
      speedMul: 0.95 + rng() * 0.25,
      spriteGrid: grid
    };
  },

  generateRig3DFromPrompt(seed: number, prompt: string, presetId = 'guardian_mint'): GeneratedRig3DSpec {
    const low = prompt.toLowerCase();
    const arch =
      low.includes('ksatria') || low.includes('knight')
        ? 'Knight'
        : low.includes('mage') || low.includes('penyihir')
          ? 'Mage'
          : low.includes('rogue') || low.includes('ninja')
            ? 'Rogue'
            : 'Guardian';
    const atelier = ATELIER_PRESETS[presetId] ?? ATELIER_PRESETS.guardian_mint;
    const base = this.generateCharacter(seed, '3D-Stack', arch);
    return {
      character: {
        ...base,
        name: prompt.trim() || base.name,
        cloakColor: atelier.tint
      },
      atelier
    };
  },

  parseAtelierSetupJson(rawJson: string): [boolean, GeneratedCharacterSpec | null] {
    try {
      const root = JSON.parse(rawJson) as { settings?: { tint?: string; sy?: number } };
      if (!root || typeof root !== 'object' || !root.settings) return [false, null];
      const tint = typeof root.settings.tint === 'string' ? root.settings.tint : '#b3ffe0';
      const sy = typeof root.settings.sy === 'number' ? root.settings.sy : 1;
      const base = this.generateCharacter(777, '3D-Stack', 'Guardian');
      return [
        true,
        {
          ...base,
          cloakColor: tint,
          speedMul: 1 / Math.min(1.5, Math.max(0.6, sy))
        }
      ];
    } catch {
      return [false, null];
    }
  },

  generateImageSpriteFromPrompt(seed: number, prompt: string, styleId: ArtStyleId): GeneratedImageSpriteSpec {
    const rng = BytecodeVm.createSeedRng(seed + hashString(prompt));
    const spec = ArtStyles.getStyleSpec(styleId);
    const palette = [spec.palette[1], spec.palette[2], spec.palette[3], spec.palette[6]];
    const grid: string[] = [];
    for (let r = 0; r < 16; r++) {
      const chars = new Array<string>(16).fill('.');
      for (let c = 0; c < 8; c++) {
        const inside = r >= 2 && r <= 13 && c >= 2 && c <= 7 && (rng() > 0.28 || c >= 5);
        const token = !inside ? '.' : r < 5 ? '1' : c === 3 ? '2' : '3';
        chars[c] = token;
        chars[15 - c] = token;
      }
      grid.push(chars.join(''));
    }
    return { seed, prompt, size: 16, palette, grid };
  },

  generateMusicTrack(seed: number, scale: string, bpm: number): GeneratedTrackSpec {
    const rng = BytecodeVm.createSeedRng(seed);
    const notes =
      scale === 'dorian'
        ? [220, 246.94, 261.63, 293.66, 329.63, 369.99, 392, 440]
        : scale === 'phrygian'
          ? [196, 207.65, 246.94, 261.63, 293.66, 311.13, 349.23, 392]
          : [261.63, 293.66, 329.63, 392, 440, 523.25];
    const leadNotes = Array.from({ length: 16 }, (_, i) =>
      i % 4 === 3 && rng() < 0.35
        ? 0
        : notes[Math.min(notes.length - 1, Math.max(0, Math.floor(rng() * notes.length)))]
    );
    const bassNotes = Array.from({ length: 16 }, (_, i) =>
      i % 2 === 1 && rng() < 0.4 ? 0 : notes[i % 3] * 0.5
    );
    const percHits = Array.from({ length: 16 }, (_, i) => (i % 4 === 0 ? 1 : i % 2 === 1 ? 2 : 0));
    const scaleCap = scale.charAt(0).toUpperCase() + scale.slice(1);
    return {
      seed,
      title: `Proc ${scaleCap} #${seed}`,
      scale,
      bpm: Math.min(180, Math.max(85, bpm)),
      leadNotes,
      bassNotes,
      percHits
    };
  },

  generateSfxSpec(seed: number, preset: string): GeneratedSfxSpec {
    const rng = BytecodeVm.createSeedRng(seed);
    const j = 0.9 + rng() * 0.2;
    switch (preset) {
      case 'slash':
        return { seed, name: 'Slash', preset, wave: 'sawtooth', freqStart: 480 * j, freqEnd: 150 * j, durationSec: 0.11, volume: 0.2 };
      case 'coin':
        return { seed, name: 'Coin', preset, wave: 'sine', freqStart: 660 * j, freqEnd: 1080 * j, durationSec: 0.12, volume: 0.2 };
      case 'laser':
        return { seed, name: 'Laser', preset, wave: 'square', freqStart: 920 * j, freqEnd: 220 * j, durationSec: 0.15, volume: 0.18 };
      case 'impact':
        return { seed, name: 'Impact', preset, wave: 'sawtooth', freqStart: 180 * j, freqEnd: 55 * j, durationSec: 0.18, volume: 0.24 };
      case 'ui_chime':
        return { seed, name: 'UI Chime', preset, wave: 'triangle', freqStart: 520 * j, freqEnd: 780 * j, durationSec: 0.09, volume: 0.15 };
      default:
        return { seed, name: 'Jump', preset, wave: 'triangle', freqStart: 300 * j, freqEnd: 590 * j, durationSec: 0.12, volume: 0.2 };
    }
  },

  generateCutsceneSpec(seed: number, weather: WeatherKind): GeneratedCutsceneSpec {
    return {
      seed,
      title: `Babak Lentera #${seed}`,
      durationSec: 6,
      weather,
      keyframes: [
        { timeSec: 0, pose: 'idle', xNorm: 0.18, yNorm: 0.72, caption: 'Bowo mengamati cakrawala.', effect: 'none' },
        { timeSec: 1.2, pose: 'walk', xNorm: 0.35, yNorm: 0.72, caption: 'Melangkah menuju Jembatan Badai.', effect: 'dust' },
        { timeSec: 2.4, pose: 'jump', xNorm: 0.5, yNorm: 0.48, caption: 'Melompati jurang bayangan!', effect: 'spark' },
        { timeSec: 3.6, pose: 'dash', xNorm: 0.68, yNorm: 0.65, caption: 'Dash Parry menembus proyektil!', effect: 'flash' },
        { timeSec: 4.8, pose: 'attack', xNorm: 0.8, yNorm: 0.7, caption: 'Tebasan Lentera Cahaya!', effect: 'shake' },
        { timeSec: 6.0, pose: 'idle', xNorm: 0.84, yNorm: 0.72, caption: 'Gerbang Timur bersinar terang.', effect: 'glow' }
      ]
    };
  },

  composeMovieFromPrompt(prompt: string, seed: number, weather: WeatherKind): GeneratedCutsceneSpec {
    const verbs = prompt
      .toLowerCase()
      .split(/\s+/)
      .filter((v) => v.length > 0);
    if (verbs.length === 0) return this.generateCutsceneSpec(seed, weather);
    const keyframes: CutsceneKeyframe[] = verbs.slice(0, 8).map((v, i) => {
      const pose =
        v.includes('lompat') || v.includes('jump')
          ? 'jump'
          : v.includes('dash')
            ? 'dash'
            : v.includes('serang') || v.includes('attack') || v.includes('burst')
              ? 'attack'
              : v.includes('jalan') || v.includes('walk')
                ? 'walk'
                : 'idle';
      const effect =
        pose === 'attack' ? 'shake' : pose === 'dash' ? 'flash' : pose === 'jump' ? 'spark' : 'glow';
      return {
        timeSec: i * 1.1,
        pose,
        xNorm: Math.min(0.86, 0.16 + i * 0.1),
        yNorm: pose === 'jump' ? 0.48 : 0.72,
        caption: `Action: ${v.toUpperCase()}`,
        effect
      };
    });
    return {
      seed,
      title: `Movie: ${prompt.slice(0, 28)}`,
      durationSec: Math.max(2, keyframes.length * 1.1),
      weather,
      keyframes
    };
  },

  generateTerrainSpec(seed: number, mode: string, biome: string): GeneratedTerrainSpec {
    const rng = BytecodeVm.createSeedRng(seed);
    const heights = Array.from({ length: 48 }, (_, i) => {
      const wave = Math.sin(i * 0.24 + seed * 0.1) * 28 + Math.sin(i * 0.55) * 14;
      return Math.min(132, Math.max(22, Math.round(64 + wave + (rng() - 0.5) * 18)));
    });
    const platforms = [
      { x: 90, y: 210, w: 120 },
      { x: 250, y: 165, w: 130 },
      { x: 400, y: 195, w: 110 }
    ];
    const biomeCap = biome.charAt(0).toUpperCase() + biome.slice(1);
    return {
      seed,
      name: `${biomeCap} Ridge #${seed}`,
      mode,
      biome,
      heights,
      platforms
    };
  },

  generatePropAsset(seed: number, kind: string): GeneratedPropSpec {
    const color =
      kind === 'potion' ? '#f43f5e' : kind === 'chest' ? '#fbbf24' : kind === 'crystal' ? '#38bdf8' : '#f97316';
    const pixelGrid = [
      '....##....',
      '...####...',
      '..######..',
      '..######..',
      '.########.',
      '.########.',
      '..######..',
      '..######..',
      '...####...',
      '....##....'
    ];
    const kindCap = kind.charAt(0).toUpperCase() + kind.slice(1);
    return { seed, name: `${kindCap} #${seed}`, kind, color, pixelGrid };
  },

  generateStateMachineSpec(seed: number, kind: string, _prompt = 'Hero'): GeneratedStateMachineSpec {
    if (kind === 'behavior') {
      return {
        seed,
        kind: 'behavior',
        initialState: 'patrol',
        states: ['patrol', 'alert', 'chase', 'telegraph', 'attack', 'retreat'],
        transitions: [
          { from: 'patrol', event: 'player_in_180px', to: 'alert', guard: 'hp > 0' },
          { from: 'alert', event: 'los_confirmed', to: 'chase', guard: 'cooldown <= 0' },
          { from: 'chase', event: 'dist < 48px', to: 'telegraph', guard: 'grounded' },
          { from: 'telegraph', event: 'windup_done', to: 'attack', guard: 'true' },
          { from: 'attack', event: 'hp < 30%', to: 'retreat', guard: 'isBoss == false' }
        ],
        bytecodePreview: 'SET 1\nSPAWN 2\nSAY 10\nEND'
      };
    }
    return {
      seed,
      kind: 'movement',
      initialState: 'idle',
      states: ['idle', 'walk', 'jump', 'fall', 'dash', 'attack'],
      transitions: [
        { from: 'idle', event: 'moveX != 0', to: 'walk', guard: 'grounded' },
        { from: 'walk', event: 'jumpPressed', to: 'jump', guard: 'coyote > 0' },
        { from: 'jump', event: 'vy > 0', to: 'fall', guard: '!grounded' },
        { from: 'fall', event: 'dashPressed', to: 'dash', guard: 'dashCd <= 0' },
        { from: 'walk', event: 'attackPressed', to: 'attack', guard: 'atkCd <= 0' }
      ],
      bytecodePreview: 'SET 8\nADD 4\nSAY 1\nEND'
    };
  },

  generateGameplaySceneAndRules(seed: number, prompt: string): GeneratedGameplayBundleSpec {
    const q = prompt.toLowerCase();
    const genreId =
      q.includes('space') || q.includes('shooter')
        ? 'shooter'
        : q.includes('race') || q.includes('racing') || q.includes('racer') || q.includes('balap') || q.includes('kart') || q.includes('mode-7') || q.includes('turbo')
          ? 'racing'
          : q.includes('iso') || q.includes('rpg')
            ? 'rpg'
            : q.includes('rhythm') || q.includes('beat')
              ? 'rhythm'
              : q.includes('defense') || q.includes('tower')
                ? 'tower_defense'
                : 'platformer';
    return {
      seed,
      title: prompt.trim() || 'Bowo Quest',
      genreId,
      simKind: simKindForGenre(genreId),
      physicsMode: genreId === 'shooter' ? 'Zero-G' : 'Arcade',
      renderMode: q.includes('2d') ? '2D' : '2.5D',
      weather: q.includes('badai') || q.includes('storm') || q.includes('rain') ? 'Hujan' : 'Cerah',
      rules: [
        { id: 'gen_1', condition: 'shard_collect', action: 'score_100', enabled: true },
        { id: 'gen_2', condition: 'enemy_defeated', action: 'heal_10', enabled: true },
        { id: 'gen_3', condition: 'switch_activated', action: 'bonus_coin', enabled: true }
      ],
      uiHudTokens: ['HP_BAR', 'ENERGY_RING', 'SHARD_COUNTER', 'COMBO_BADGE']
    };
  },

  generateDubbingSubtitleSpec(seed: number, speaker: string, line: string, lang: string): GeneratedDubbingSpec {
    const cleanLine = line.trim() || 'Nyalakan Lentera Cahaya sekarang!';
    const dur = Math.max(1.6, cleanLine.split(' ').length * 0.42);
    const whole = Math.floor(dur);
    const ms = Math.floor((dur - whole) * 1000);
    const endSec = `00:00:${String(whole).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
    const vttEnd = endSec.replace(',', '.');
    const spk = speaker.trim() || 'Bowo';
    const srtText = `1\n00:00:00,000 --> ${endSec}\n${spk}: ${cleanLine}`;
    const vttText = `WEBVTT\n\n00:00:00.000 --> ${vttEnd}\n${spk}: ${cleanLine}`;
    return { seed, speaker: spk, line: cleanLine, lang, durationSec: dur, pitch: 1, rate: 1, srtText, vttText };
  },

  generatePlatformTargetSpec(seed: number, target: string, appName: string): GeneratedPlatformTargetSpec {
    const cleanName = appName.trim() || 'Bowo V7';
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'mungil';
    const packageId = `com.aistudio.${slug}`;
    let configJson: string;
    if (target === 'apk') {
      configJson = JSON.stringify(
        {
          appName: cleanName,
          packageId,
          minSdk: 24,
          targetSdk: 36,
          itelA70Profile: { targetFps: 30, heapLimitMb: 48, drawCallsMax: 24 }
        },
        null,
        2
      );
    } else if (target === 'mcp') {
      configJson = JSON.stringify(
        {
          server: 'mungil-mcp-local',
          tools: ['mungil.create_level', 'mungil.run_qolbu_audit', 'mungil.switch_perspective'],
          appName: cleanName
        },
        null,
        2
      );
    } else if (target === 'ai_engine') {
      configJson = JSON.stringify(
        {
          engine: 'Mungil-Qolbu-V7',
          aiTickHz: 15,
          soACapacity: 1024,
          hybridModes: 5
        },
        null,
        2
      );
    } else {
      configJson = JSON.stringify(
        {
          name: cleanName,
          display: 'standalone',
          offlineCache: true
        },
        null,
        2
      );
    }
    return {
      seed,
      target,
      appName: cleanName,
      packageId,
      summary: `Target config ready for ${target} (${packageId})`,
      configJson
    };
  },

  generateSeoOpenGraphSpec(title: string, genre: string, desc: string): string {
    const cleanTitle = title.replace(/[<>"&]/g, '').trim() || 'Mungil Engine Game';
    const cleanDesc = desc.replace(/[<>"&]/g, '').trim() || `Play ${cleanTitle} (${genre}) built in Mungil Engine V7.`;
    return [
      `<title>${cleanTitle} — Mungil Engine</title>`,
      `<meta name="description" content="${cleanDesc}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:title" content="${cleanTitle}" />`,
      `<meta property="og:description" content="${cleanDesc}" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${cleanTitle}" />`,
      `<meta name="twitter:description" content="${cleanDesc}" />`
    ].join('\n');
  },

  buildStandalonePlayableHtml(opts: {
    title: string;
    genreId: string;
    stylePalette: string[];
    level: number;
    bytecodeSrc: string;
    weather?: WeatherKind;
    speedMul?: number;
    gravityMul?: number;
    enginePattern?: EnginePatternId;
    worldVariation?: GeneratedWorldVariationSpec | null;
    racingContract?: RacingContract | null;
  }): string {
    const escapeHtmlAttr = (str: string): string =>
      str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const escapeInlineJson = (obj: unknown): string =>
      JSON.stringify(obj)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
    const DEFAULT_HEX_PALETTE = ['#0b1221', '#38bdf8', '#34d399', '#fbbf24', '#f43f5e', '#1e293b'];
    const safePalette = DEFAULT_HEX_PALETTE.map((fallback, idx) => {
      const candidate = opts.stylePalette[idx];
      return typeof candidate === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(candidate.trim())
        ? candidate.trim()
        : fallback;
    });

    const safeTitle = escapeHtmlAttr(opts.title);
    const safeGenre = escapeHtmlAttr(opts.genreId);
    const genreLower = opts.genreId.toLowerCase();
    const isRacingExport = genreLower === 'racing' || Boolean(opts.racingContract);
    const exportMode =
      isRacingExport
        ? 'racing'
        : /shooter|bullet|shmup|space|fps/.test(genreLower)
          ? 'shooter'
          : /fight|duel|brawl|mugen/.test(genreLower)
            ? 'fighting'
            : /rhythm|music|beat/.test(genreLower)
              ? 'rhythm'
              : /rpg|topdown|adventure|rogue|dungeon|maze|puzzle|survival|stealth|defense|strategy/.test(genreLower)
                ? 'topdown'
                : 'platformer';

    const seededLayout = opts.worldVariation
      ? buildRuntimeWorldLayoutFromVariation(opts.worldVariation, 560, 290, {
          excludePickups: opts.worldVariation.tileRows.join('').indexOf('*') < 0 && opts.worldVariation.landmarks.length === 0
        })
      : null;

    const payload = escapeInlineJson({
      title: opts.title,
      genreId: opts.genreId,
      mode: exportMode,
      level: opts.level,
      palette: safePalette,
      bytecodeLines: opts.bytecodeSrc.split('\n').length,
      weather: opts.weather ?? 'Cerah',
      speedMul: Number.isFinite(opts.speedMul) ? Math.min(3, Math.max(0.4, opts.speedMul ?? 1)) : 1,
      gravityMul: Number.isFinite(opts.gravityMul) ? Math.min(2.5, Math.max(0.2, opts.gravityMul ?? 1)) : 1,
      enginePattern: opts.enginePattern ?? 'godot',
      racing: isRacingExport
        ? {
            biome: opts.racingContract?.route.biome ?? 'circuit',
            laps: opts.racingContract?.laps ?? 2,
            lengthM: opts.racingContract?.route.lengthM ?? 1200,
            vehicleClass: opts.racingContract?.vehicleClass ?? 'car',
            aiRivals: opts.racingContract?.aiRivals ?? 2
          }
        : null,
      world: seededLayout
        ? {
            biome: opts.worldVariation!.biome,
            tileSet: opts.worldVariation!.tileSet,
            platforms: seededLayout.platforms.slice(0, 12),
            hazards: seededLayout.hazards.slice(0, 8),
            shards: seededLayout.shards.slice(0, 4)
          }
        : null
    });

    if (isRacingExport) {
      return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>${safeTitle} — Playable HTML5 Racing Export</title>
<meta name="description" content="Standalone playable hybrid racing game (${safeGenre}) exported from Mungil Engine V7.">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="Play ${safeTitle} racing offline in any mobile or desktop browser.">
<style>
  *{box-sizing:border-box;margin:0;padding:0;user-select:none}
  body{background:#0b1221;color:#f8fafc;font-family:system-ui,sans-serif;display:flex;flex-direction:column;height:100dvh;overflow:hidden}
  header{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:#111b2e;border-bottom:1px solid #273959;font-size:13px;font-weight:700}
  canvas{flex:1;width:100%;display:block;touch-action:none}
  .controls{position:fixed;bottom:14px;inset-x:14px;display:flex;justify-content:space-between;pointer-events:none}
  .pad{display:flex;gap:8px;pointer-events:auto}
  button{min-width:54px;min-height:54px;border-radius:999px;border:1px solid #38bdf8;background:#111b2ee6;color:#f8fafc;font-weight:800;font-size:12px}
</style>
</head>
<body>
<header><span id="ttl">${safeTitle}</span><span id="hud">LAP 1 · 0 KM/H · POS 1</span></header>
<canvas id="c"></canvas>
<div class="controls">
  <div class="pad"><button id="bl">◀</button><button id="br">▶</button></div>
  <div class="pad"><button id="bb">REM</button><button id="bn">NITRO</button><button id="bg">GAS</button></div>
</div>
<script>
const CFG=${payload};
const pal=CFG.palette;
const c=document.getElementById('c'),ctx=c.getContext('2d'),hud=document.getElementById('hud');
const rc=CFG.racing||{biome:'circuit',laps:2,lengthM:1200,vehicleClass:'car',aiRivals:2};
const k={l:0,r:0,g:0,b:0,n:0};
const clr=()=>{k.l=k.r=k.g=k.b=k.n=0};
const bind=(id,prop)=>{const el=document.getElementById(id);el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture&&el.setPointerCapture(e.pointerId);k[prop]=1};el.onpointerup=()=>k[prop]=0;el.onpointercancel=()=>k[prop]=0;el.onlostpointercapture=()=>k[prop]=0};
bind('bl','l');bind('br','r');bind('bg','g');bind('bb','b');bind('bn','n');
window.onblur=clr;
window.onkeydown=e=>{if(e.code==='ArrowLeft'||e.code==='KeyA')k.l=1;if(e.code==='ArrowRight'||e.code==='KeyD')k.r=1;if(e.code==='ArrowUp'||e.code==='KeyW')k.g=1;if(e.code==='ArrowDown'||e.code==='KeyS'||e.code==='Space')k.b=1;if(e.code==='ShiftLeft'||e.code==='ShiftRight'||e.code==='KeyK')k.n=1};
window.onkeyup=e=>{if(e.code==='ArrowLeft'||e.code==='KeyA')k.l=0;if(e.code==='ArrowRight'||e.code==='KeyD')k.r=0;if(e.code==='ArrowUp'||e.code==='KeyW')k.g=0;if(e.code==='ArrowDown'||e.code==='KeyS'||e.code==='Space')k.b=0;if(e.code==='ShiftLeft'||e.code==='ShiftRight'||e.code==='KeyK')k.n=0};
let spd=0,lat=0,dist=0,lap=1,nitro=100,done=false,t=0;
const rivals=Array.from({length:Math.max(1,rc.aiRivals||2)},(_,i)=>({d:18+i*14,x:(i%2?0.36:-0.36),v:32+i*4}));
let last=performance.now();
function loop(now){
  const dt=Math.min(0.05,(now-last)/1000);last=now;
  const w=c.clientWidth||540,h=c.clientHeight||340;
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  if(!done){
    t+=dt;
    const boost=k.n&&nitro>3&&k.g;
    if(boost)nitro=Math.max(0,nitro-30*dt);else nitro=Math.min(100,nitro+10*dt);
    const maxV=(boost?74:62)*(CFG.speedMul||1);
    if(k.g)spd=Math.min(maxV,spd+(boost?22:15)*dt);
    else if(k.b)spd=Math.max(0,spd-28*dt);
    else spd=Math.max(0,spd-7*dt);
    const st=(k.r?1:0)-(k.l?1:0);
    lat=Math.max(-1.25,Math.min(1.25,lat+st*(spd>2?1.6:0.6)*dt));
    if(Math.abs(lat)>1.0)spd*=0.985;
    dist+=spd*dt;
    if(dist>=rc.lengthM){dist-=rc.lengthM;lap++;if(lap>rc.laps){done=true;lap=rc.laps}}
    rivals.forEach(rv=>{rv.d+=rv.v*dt});
  }
  const totPlayer=(lap-1)*rc.lengthM+dist;
  let pos=1;rivals.forEach(rv=>{if(rv.d>totPlayer)pos++});
  const hy=Math.round(h*0.44);
  ctx.fillStyle=rc.biome==='desert'?'#451a03':rc.biome==='mountain'?'#0f172a':(pal[0]||'#0b1221');
  ctx.fillRect(0,0,w,hy);
  ctx.fillStyle=rc.biome==='desert'?'#b45309':rc.biome==='forest'?'#14532d':'#1e293b';
  ctx.fillRect(0,hy,w,h-hy);
  for(let i=0;i<26;i++){
    const f0=i/26,f1=(i+1)/26,y0=hy+(h-hy)*(f0*f0),y1=hy+(h-hy)*(f1*f1);
    const rw0=26+(w*0.44)*f0,rw1=26+(w*0.44)*f1,cx0=w*0.5-lat*110*f0,cx1=w*0.5-lat*110*f1;
    const alt=Math.floor((dist*0.18)+i)%2===0;
    ctx.fillStyle=alt?'#334155':'#1e293b';
    ctx.beginPath();ctx.moveTo(cx0-rw0,y0);ctx.lineTo(cx0+rw0,y0);ctx.lineTo(cx1+rw1,y1);ctx.lineTo(cx1-rw1,y1);ctx.closePath();ctx.fill();
    if(alt){ctx.fillStyle='#f8fafc';ctx.fillRect(cx0-2,y0,4,Math.max(2,y1-y0))}
  }
  ctx.fillStyle=pal[1]||'#38bdf8';ctx.fillRect(w*0.5-24,h-86,48,26);
  ctx.fillStyle='#0284c7';ctx.fillRect(w*0.5-16,h-98,32,14);
  hud.textContent=done?('FINISH P'+pos+' · '+t.toFixed(1)+'s'):('LAP '+lap+'/'+rc.laps+' · '+Math.round(spd*3.6)+' KM/H · POS P'+pos+' · NITRO '+Math.round(nitro)+'%');
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body>
</html>`;
    }

    const leftBtn1 = exportMode === 'rhythm' ? 'L1' : '◀';
    const leftBtn2 = exportMode === 'rhythm' ? 'L2' : '▶';
    const has4Way = exportMode === 'shooter' || exportMode === 'topdown';
    const actBtn1 =
      exportMode === 'rhythm'
        ? 'L3'
        : exportMode === 'shooter'
          ? 'UP'
          : exportMode === 'topdown'
            ? 'DASH'
            : 'JUMP';
    const actBtn2 =
      exportMode === 'shooter'
        ? 'FIRE'
        : exportMode === 'fighting'
          ? 'STRIKE'
          : exportMode === 'rhythm'
            ? 'HIT'
            : 'ATK';

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>${safeTitle} — Playable HTML5 Export</title>
<meta name="description" content="Standalone playable micro-game (${safeGenre}) exported from Mungil Engine V7.">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="Play ${safeTitle} offline in any mobile or desktop browser.">
<style>
  *{box-sizing:border-box;margin:0;padding:0;user-select:none}
  body{background:#0b1221;color:#f8fafc;font-family:system-ui,sans-serif;display:flex;flex-direction:column;height:100dvh;overflow:hidden}
  header{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:#111b2e;border-bottom:1px solid #273959;font-size:13px;font-weight:700}
  canvas{flex:1;width:100%;display:block;touch-action:none}
  .controls{position:fixed;bottom:14px;inset-x:14px;display:flex;justify-content:space-between;pointer-events:none}
  .pad{display:flex;gap:8px;pointer-events:auto}
  button{min-width:52px;min-height:52px;border-radius:999px;border:1px solid #38bdf8;background:#111b2ee6;color:#f8fafc;font-weight:800;font-size:12px}
</style>
</head>
<body>
<header><span id="ttl">${safeTitle}</span><span id="hud">${exportMode.toUpperCase()} · READY</span></header>
<canvas id="c"></canvas>
<div class="controls">
  <div class="pad"><button id="bl">${leftBtn1}</button>${has4Way ? '<button id="bu">▲</button><button id="bd">▼</button>' : ''}<button id="br">${leftBtn2}</button></div>
  <div class="pad"><button id="bj">${actBtn1}</button><button id="ba">${actBtn2}</button></div>
</div>
<script>
const CFG=${payload};
const c=document.getElementById('c'),ctx=c.getContext('2d'),hud=document.getElementById('hud');
const pal=CFG.palette;
const mode=CFG.mode||'platformer';
const p={x:68,y:220,vx:0,vy:0,w:24,h:32,g:false,atk:0,cd:0,f:1,hp:100};
const keys={l:0,r:0,u:0,d:0,j:0,a:0};
const wPlats=CFG.world&&CFG.world.platforms&&CFG.world.platforms.length?CFG.world.platforms:[];
const wHazards=CFG.world&&CFG.world.hazards?CFG.world.hazards:[];
const shards=CFG.world&&CFG.world.shards&&CFG.world.shards.length?CFG.world.shards.map(s=>({x:s.x,y:s.y,ok:0})):[{x:170,y:175,ok:0},{x:310,y:150,ok:0},{x:440,y:195,ok:0}];
const mob={x:340,y:220,vx:-72,hp:mode==='fighting'?100:4};
const bullets=[];
const drones=Array.from({length:4},(_,i)=>({x:480+i*90,y:70+((i*53)%170),hp:2,t:i}));
const notes=Array.from({length:12},(_,i)=>({lane:i%3,x:520+i*95,hit:0,miss:0}));
let score=0,combo=0,won=false,lost=false,laneCursor=1,spawnT=0;
const clr=()=>{keys.l=keys.r=keys.u=keys.d=keys.j=keys.a=0};
const bind=(id,k)=>{const el=document.getElementById(id);if(!el)return;el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture&&el.setPointerCapture(e.pointerId);keys[k]=1};el.onpointerup=()=>keys[k]=0;el.onpointercancel=()=>keys[k]=0;el.onlostpointercapture=()=>keys[k]=0};
bind('bl','l');bind('br','r');bind('bu','u');bind('bd','d');bind('bj','j');bind('ba','a');
window.onblur=clr;
window.onkeydown=e=>{if(e.code==='ArrowLeft'||e.code==='KeyA')keys.l=1;if(e.code==='ArrowRight'||e.code==='KeyD')keys.r=1;if(e.code==='ArrowUp'||e.code==='KeyW'){keys.u=1;keys.j=1}if(e.code==='ArrowDown'||e.code==='KeyS')keys.d=1;if(e.code==='Space')keys.j=1;if(e.code==='KeyJ'||e.code==='KeyZ'||e.code==='Enter')keys.a=1};
window.onkeyup=e=>{if(e.code==='ArrowLeft'||e.code==='KeyA')keys.l=0;if(e.code==='ArrowRight'||e.code==='KeyD')keys.r=0;if(e.code==='ArrowUp'||e.code==='KeyW'){keys.u=0;keys.j=0}if(e.code==='ArrowDown'||e.code==='KeyS')keys.d=0;if(e.code==='Space')keys.j=0;if(e.code==='KeyJ'||e.code==='KeyZ'||e.code==='Enter')keys.a=0};
let last=performance.now();
function loop(now){
  const dt=Math.min(0.05,(now-last)/1000);last=now;
  const w=c.clientWidth||540,h=c.clientHeight||340;
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  const ground=h-56;
  if(!won&&!lost){
    const mx=(keys.r?1:0)-(keys.l?1:0);
    const my=(keys.d?1:0)-(keys.u?1:0);
    if(mx!==0)p.f=mx;
    p.atk=Math.max(0,p.atk-dt);p.cd=Math.max(0,p.cd-dt);
    if(mode==='shooter'){
      const sp=230*(CFG.speedMul||1);
      p.x=Math.max(12,Math.min(w-40,p.x+mx*sp*dt));
      p.y=Math.max(20,Math.min(ground-p.h,p.y+(my||(keys.j?-1:0))*sp*dt));
      if(keys.a&&p.cd<=0){p.cd=0.18;p.atk=0.12;bullets.push({x:p.x+p.w,y:p.y+p.h*0.45,vx:440})}
      for(let i=bullets.length-1;i>=0;i--){bullets[i].x+=bullets[i].vx*dt;if(bullets[i].x>w+20)bullets.splice(i,1)}
      spawnT+=dt;
      drones.forEach(dr=>{
        dr.t+=dt;dr.x-=95*dt;dr.y+=Math.sin(dr.t*3)*35*dt;
        for(let bi=bullets.length-1;bi>=0;bi--){if(Math.hypot(bullets[bi].x-dr.x,bullets[bi].y-dr.y)<24){bullets.splice(bi,1);dr.hp--;score+=60}}
        if(dr.hp<=0){score+=80;dr.hp=2;dr.x=w+40;dr.y=44+(Math.random()*Math.max(80,ground-110))}
        if(dr.x<-24){dr.x=w+30}
        if(Math.hypot(dr.x-(p.x+12),dr.y-(p.y+16))<22){p.hp=Math.max(0,p.hp-25*dt);if(p.hp<=0)lost=true}
      });
      if(score>=500)won=true;
      hud.textContent=won?'STAGE CLEAR · Score '+score:lost?'HULL DOWN · Score '+score:'HP '+Math.ceil(p.hp)+' · Score '+score+'/500';
    }else if(mode==='topdown'){
      const sp=(keys.j&&p.cd<=0?380:200)*(CFG.speedMul||1);
      p.x=Math.max(12,Math.min(w-36,p.x+mx*sp*dt));
      p.y=Math.max(24,Math.min(ground-p.h,p.y+my*sp*dt));
      if(keys.a&&p.atk<=0){p.atk=0.22;if(mob.hp>0&&Math.hypot(p.x-mob.x,p.y-mob.y)<62){mob.hp--;score+=75}}
      if(mob.hp>0){mob.x+=mob.vx*dt;if(mob.x<120||mob.x>w-80)mob.vx*=-1}
      let got=0;
      shards.forEach(s=>{if(!s.ok&&Math.hypot(p.x-s.x,p.y-(s.y||ground*0.5))<34){s.ok=1;score+=100}if(s.ok)got++});
      if(got===shards.length&&p.x>w-90){won=true;score+=250}
      hud.textContent=won?'QUEST CLEAR · Score '+score:'Shards '+got+'/'+shards.length+' · Score '+score;
    }else if(mode==='fighting'){
      p.vx=mx*220*(CFG.speedMul||1);p.vy+=820*(CFG.gravityMul??1)*dt;
      if(keys.j&&p.g){p.vy=-360;p.g=false}
      p.x=Math.max(16,Math.min(w-40,p.x+p.vx*dt));p.y+=p.vy*dt;
      if(p.y+p.h>=ground){p.y=ground-p.h;p.vy=0;p.g=true}
      if(keys.a&&p.cd<=0){p.cd=0.28;p.atk=0.18;if(Math.hypot(p.x-mob.x,p.y-(ground-32))<56){mob.hp=Math.max(0,mob.hp-18);score+=90;mob.x=Math.min(w-44,mob.x+(p.x<mob.x?22:-22))}}
      if(mob.hp>0){const d=p.x-mob.x;mob.x+=Math.sign(d)*86*dt;if(Math.abs(d)<38){p.hp=Math.max(0,p.hp-16*dt);if(p.hp<=0)lost=true}}else{won=true}
      hud.textContent=won?'KO VICTORY · Score '+score:lost?'DEFEAT · Reload':('P1 '+Math.ceil(p.hp)+' HP · CPU '+Math.ceil(mob.hp)+' HP');
    }else if(mode==='rhythm'){
      if(keys.l)laneCursor=0;if(keys.r)laneCursor=1;if(keys.j)laneCursor=2;
      let rem=0;
      notes.forEach(n=>{
        if(n.hit||n.miss)return;
        rem++;
        n.x-=170*(CFG.speedMul||1)*dt;
        if(keys.a&&Math.abs(n.x-96)<38&&n.lane===laneCursor){n.hit=1;combo++;score+=100+combo*10}
        else if(n.x<28){n.miss=1;combo=0}
      });
      if(rem===0)won=true;
      hud.textContent=won?('SONG CLEAR · Score '+score):('Combo '+combo+'x · Score '+score+' · Lane '+(laneCursor+1));
    }else{
      p.vx=mx*210*(CFG.speedMul||1);p.vy+=820*(CFG.gravityMul??1)*dt;
      if(keys.j&&p.g){p.vy=-360;p.g=false}
      if(keys.a&&p.atk<=0){p.atk=0.22;if(mob.hp>0&&Math.hypot(p.x-mob.x,p.y-(ground-28))<54){mob.hp--;score+=50}}
      p.x=Math.max(12,Math.min(w-36,p.x+p.vx*dt));p.y+=p.vy*dt;p.g=false;
      wPlats.forEach(pl=>{if(p.vy>=0&&p.x+p.w>pl.x&&p.x<pl.x+pl.w&&p.y+p.h>=pl.y&&p.y+p.h<=pl.y+18){p.y=pl.y-p.h;p.vy=0;p.g=true}});
      if(p.y+p.h>=ground){p.y=ground-p.h;p.vy=0;p.g=true}
      if(mob.hp>0){mob.x+=mob.vx*dt;if(mob.x<120||mob.x>w-80)mob.vx*=-1}
      let got=0;
      shards.forEach(s=>{if(!s.ok&&Math.hypot(p.x-s.x,p.y-(s.y||ground-60))<34){s.ok=1;score+=100}if(s.ok)got++});
      if(got===shards.length&&p.x>w-90){won=true;score+=300}
      hud.textContent=won?'VICTORY · Score '+score:'Shards '+got+'/'+shards.length+' · Score '+score;
    }
  }
  ctx.fillStyle=pal[0];ctx.fillRect(0,0,w,h);
  if(CFG.weather==='Hujan'){ctx.fillStyle='rgba(56,189,248,0.35)';for(let i=0;i<18;i++){ctx.fillRect((i*47+(now*0.2))%w,(i*31+(now*0.45))%ground,2,10)}}
  if(mode==='rhythm'){
    for(let l=0;l<3;l++){const ly=78+l*62;ctx.fillStyle=l===laneCursor?'rgba(56,189,248,0.22)':'rgba(30,41,59,0.5)';ctx.fillRect(24,ly-16,w-48,32)}
    ctx.strokeStyle='#34d399';ctx.lineWidth=3;ctx.strokeRect(84,56,24,180);
    notes.forEach(n=>{if(!n.hit&&!n.miss){ctx.fillStyle=pal[3];ctx.beginPath();ctx.arc(n.x,78+n.lane*62,11,0,7);ctx.fill()}});
  }else if(mode==='shooter'){
    ctx.fillStyle=pal[2];ctx.fillRect(0,ground,w,56);
    bullets.forEach(b=>{ctx.fillStyle=pal[3];ctx.fillRect(b.x,b.y,10,4)});
    drones.forEach(dr=>{ctx.fillStyle=pal[4];ctx.beginPath();ctx.arc(dr.x,dr.y,13,0,7);ctx.fill()});
    ctx.fillStyle=p.atk>0?'#fde047':pal[1];ctx.fillRect(p.x,p.y,p.w,p.h);
  }else{
    wPlats.forEach(pl=>{ctx.fillStyle=pal[2];ctx.fillRect(pl.x,Math.min(ground-16,pl.y),pl.w,10)});
    wHazards.forEach(hz=>{ctx.fillStyle='#f43f5e';ctx.fillRect(hz.x,ground-10,hz.w,10)});
    ctx.fillStyle=pal[2];ctx.fillRect(0,ground,w,56);
    if(mode!=='fighting'){
      ctx.fillStyle='#fbbf24';ctx.fillRect(w-56,ground-64,34,64);
      shards.forEach(s=>{if(!s.ok){ctx.fillStyle=pal[1];ctx.beginPath();ctx.arc(s.x,Math.min(ground-28,s.y||ground-54),9,0,7);ctx.fill()}});
    }
    if(mob.hp>0){ctx.fillStyle=pal[4];ctx.fillRect(mob.x,mode==='topdown'?mob.y:(ground-30),26,30)}
    ctx.fillStyle=p.atk>0?'#fde047':pal[1];ctx.fillRect(p.x,p.y,p.w,p.h);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body>
</html>`;
  }
};
