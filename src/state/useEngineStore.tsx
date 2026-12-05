import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AssetManager } from '../engine/agentSkills';
import { AiMcpAgent, InstaplayForgeBundle, LOCAL_MCP_TOOLS, RefineForgeResult } from '../engine/aiMcpAgent';
import { ArtStyles } from '../engine/artStyles';
import { DeviceProfiler } from '../engine/deviceProfiler';
import { GameSimulation, GameWorld } from '../engine/gameSimulation';
import { SimEvent } from '../engine/gameSimulationData';
import { Generators } from '../engine/generators';
import { GitHubConnectors, GitHubSearchResponse } from '../engine/githubConnectors';
import { QolbuCore } from '../engine/qolbuCore';
import { SceneHierarchy } from '../engine/sceneHierarchy';
import { SoundEngine } from '../engine/soundEngine';
import {
  quarantineValidateAssetImport,
  SharedAssetVault
} from '../engine/assetVault';
import {
  autoFixV4ProjectSpec,
  computeProjectDiff,
  GameProjectSpecSnapshot,
  ImmutableSnapshotHistory,
  ImmutableV4Snapshot,
  ProjectDiffEntry,
  SnapshotRollbackStack,
  V4PipelineValidationResult,
  V4ProjectSpecInput,
  validateGameProjectSpec,
  validateV4ProjectPipeline
} from '../engine/projectPipeline';
import {
  CapabilityEvaluationReport,
  evaluateCapabilitiesVsItelA70,
  probeRuntimeCapabilities,
  RuntimeCapabilitySnapshot
} from '../engine/runtimeCapabilities';
import {
  DEFAULT_ANALYTICS,
  DEFAULT_AUTH,
  DEFAULT_TOUCH_CONFIG,
  StorageRepository
} from '../engine/storageRepository';
import {
  UnifiedEditorConfig,
  createDefaultUnifiedEditorConfig,
  sanitizeUnifiedEditorConfig
} from '../engine/editorSuite';
import {
  VEHICLE_CLASS_SPECS,
  sanitizeGarageLoadout,
  applyRaceCompletionToCareer,
  computeGarageTuning,
  createDefaultRacingCareer,
  type RacingCareerRecord,
  type RacingGarageLoadout,
  validateUpgradePurchase
} from '../engine/racingGarage';
import {
  type RacingCameraProfile,
  type RacingContract,
  type RacingEventKind,
  type RacingHandlingProfile,
  type RacingVehicleClass
} from '../engine/racingContracts';
import {
  AiPlayMode,
  AppUiState,
  ArtStyleId,
  Camera3DPresetId,
  DeviceTierId,
  EnginePatternId,
  GeneratedGameBlueprintSpec,
  GenreTemplate,
  GitHubRepoCategory,
  PhysicsMode,
  RenderMode,
  SceneEntityNode,
  ShareableGamePayload,
  StudioTab,
  WeatherKind,
  WizardGameSpec
} from '../engine/types';

export interface V4SnapshotPayload {
  gameName: string;
  activeGenreId: string;
  renderMode: RenderMode;
  physicsMode: PhysicsMode;
  styleId: ArtStyleId;
  weather: WeatherKind;
  aiMode: AiPlayMode;
  cameraPreset: Camera3DPresetId;
  requestedTier: DeviceTierId;
  speedMul: number;
  gravityMul: number;
  v4Hp: number;
  customBytecodeSrc: string;
  editorConfig: UnifiedEditorConfig;
}

export interface V4SnapshotStats {
  count: number;
  maxCount: number;
  totalKb: number;
  maxKb: number;
  canUndo: boolean;
  canRedo: boolean;
  activeIndex: number;
}

export type V4CheckpointKey =
  | 'validasi'
  | 'keamanan'
  | 'snapshot'
  | 'kapabilitas'
  | 'gamepad'
  | 'rekam'
  | 'multiplayer';

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const searchAuto = new URLSearchParams(window.location.search).get('autostart') === '1';
    const hashPlay = window.location.hash.includes('play=1');
    return searchAuto || hashPlay;
  } catch {
    return false;
  }
}

function readSharedPayloadFromUrl(): ShareableGamePayload | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!window.location.hash.includes('#g=')) return null;
    return Generators.decodeGameSharePayload(window.location.hash);
  } catch {
    return null;
  }
}

function createInitialState(): {
  state: AppUiState;
  world: GameWorld;
  assetManager: AssetManager;
  initialBundle: InstaplayForgeBundle;
} {
  const shared = readSharedPayloadFromUrl();
  const autostart = shouldAutostart();
  const startLevel = shared?.activeLevel ?? 1;
  const assetManager = new AssetManager(2_097_152);
  const initialBundle = AiMcpAgent.runMultiAgentGameForge(
    shared?.prompt ?? 'Cyber Guardian Lentera Quest',
    shared
      ? {
          renderMode: shared.renderMode,
          styleId: shared.styleId,
          aiMode: shared.aiMode,
          enginePattern: shared.enginePattern
        }
      : undefined
  );
  const activeGenreId = shared?.genreId ?? 'platformer';
  const editorConfig = StorageRepository.loadEditorConfig();
  const racingGarage = StorageRepository.loadRacingGarage();
  const racingCareer = StorageRepository.loadRacingCareer();
  SoundEngine.setMixConfig({
    bgmVolume: editorConfig.audio.bgmVolume,
    sfxVolume: editorConfig.audio.sfxVolume,
    preferredWave: editorConfig.audio.preferredWave
  });
  const initWorldVariation = shared ? initialBundle.blueprint.worldVariation : null;
  const initRacingContract = shared ? (initialBundle.blueprint.racingContract ?? null) : null;
  const world = GameSimulation.createLevelWorld(
    startLevel,
    shared ? initialBundle.character : null,
    activeGenreId,
    editorConfig,
    {
      worldVariation: initWorldVariation,
      racingContract: initRacingContract,
      racingLoadout: racingGarage,
      excludeEnemies: shared ? !initialBundle.blueprint.prefabs.some((p) => p.role === 'enemy') : false,
      excludePickups: shared ? !initialBundle.blueprint.prefabs.some((p) => p.role === 'pickup') : false
    }
  );
  const deviceProfile = DeviceProfiler.createDeviceProfile('auto', true);
  const touchConfig = StorageRepository.loadTouchConfig() ?? DEFAULT_TOUCH_CONFIG;
  const auth = StorageRepository.loadAuthProfile() ?? DEFAULT_AUTH;
  const analytics = StorageRepository.loadAnalytics() ?? DEFAULT_ANALYTICS;
  const eventRules = StorageRepository.loadEventRules();
  const myWizardGames = StorageRepository.loadWizardGames();
  const saveSummaries = StorageRepository.listSaveSummaries();
  const latestSave = StorageRepository.getLatestSaveSlot();
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  if (autostart) {
    assetManager.loadLevelBundle(startLevel);
  }

  const state: AppUiState = {
    shellState: autostart ? 'PLAYING' : 'LANDING',
    studioTab: 'play',
    gameName: shared?.title ?? 'Bowo: Penjaga Cahaya',
    activeLevel: startLevel,
    requestedTier: 'auto',
    powerSaveAuto: true,
    deviceProfile,
    styleId: shared?.styleId ?? 'pixel',
    customPalettes: {},
    styleOverrides: { ...ArtStyles.DEFAULT_STYLE_OVERRIDES },
    renderMode: shared?.renderMode ?? '2.5D',
    physicsMode: shared?.physicsMode ?? 'Arcade',
    weather: shared?.weather ?? 'Cerah',
    practiceMode: false,
    physicsDebug: false,
    activeGenreId,
    aiMode: shared?.aiMode ?? 'off',
    perspectiveConnector: initialBundle.blueprint.perspective,
    cameraPreset: initialBundle.blueprint.cameraPreset,
    hybridMode: initialBundle.blueprint.hybridMode,
    activeGitHubRepoId: 'gh_axmol',
    visualQuality: 'mobile_eco',
    sceneEntities: SceneHierarchy.createDefaultSceneEntities(startLevel),
    speedMul: shared?.speedMul ?? 1,
    gravityMul: shared?.gravityMul ?? 1,
    touchConfig,
    editorConfig,
    darkTheme: true,
    lang: 'id',
    fontSizePx: 14,
    highContrast: false,
    reduceShake: false,
    muted: false,
    isOnline,
    auth,
    analyticsEnabled: true,
    analytics,
    customCharacter: shared ? initialBundle.character : null,
    eventRules,
    myWizardGames,
    activeArenaSpec: null,
    forcedArenaMode: null,
    saveSummaries,
    latestSave,
    hud: GameSimulation.toHudSnapshot(world, deviceProfile.targetFps, deviceProfile.dynamicScale, shared?.aiMode ?? 'off'),
    customBytecodeSrc: shared ? initialBundle.bytecodeSrc : 'SET 10\nADD 5\nMUL 2\nSPAWN 2\nEMIT 1\nSAY 77\nEND',
    statusBanner: shared ? `Loaded shared game "${shared.title}" (Mungil Forge)` : null,
    mcpLogs: [
      shared
        ? `[SHARE] Restored "${shared.title}" from URL link.`
        : '[MCP] Ready: 16 local offline tools initialized.'
    ],
    local2pMode: activeGenreId === 'pong',
    recordedClip: null,
    v4Checkpoints: {
      validasi: true,
      keamanan: false,
      snapshot: true,
      kapabilitas: false,
      gamepad: false,
      rekam: false,
      multiplayer: false
    },
    activeWorldVariation: initWorldVariation,
    activeRacingContract: initRacingContract,
    racingGarage,
    racingCareer
  };
  return { state, world, assetManager, initialBundle };
}

function buildV4SpecFromState(s: AppUiState, hp = 100, entitiesCount = 14): V4ProjectSpecInput {
  return {
    gameName: s.gameName,
    activeGenreId: s.activeGenreId,
    renderMode: s.renderMode,
    physicsMode: s.physicsMode,
    styleId: s.styleId,
    weather: s.weather,
    cameraPreset: s.cameraPreset,
    speed: Math.min(15, Math.max(1, Math.round(s.speedMul * 5))),
    gravity: Number(Math.min(2, Math.max(0.2, s.gravityMul)).toFixed(2)),
    hp: Math.min(999, Math.max(1, Math.round(hp))),
    damage: Math.min(100, Math.max(0, Math.round(s.editorConfig.moves.states.attack.damage))),
    mapCells: [...s.editorConfig.map.cells],
    entitiesCount,
    particlesCount: s.editorConfig.features.weatherParticles ? 45 : 24,
    jsonDepth: 3
  };
}

function toV4SnapshotPayload(s: AppUiState, v4Hp = 100): V4SnapshotPayload {
  return {
    gameName: s.gameName,
    activeGenreId: s.activeGenreId,
    renderMode: s.renderMode,
    physicsMode: s.physicsMode,
    styleId: s.styleId,
    weather: s.weather,
    aiMode: s.aiMode,
    cameraPreset: s.cameraPreset,
    requestedTier: s.requestedTier,
    speedMul: s.speedMul,
    gravityMul: s.gravityMul,
    v4Hp,
    customBytecodeSrc: s.customBytecodeSrc,
    editorConfig: s.editorConfig
  };
}

export interface EngineStoreContextValue {
  state: AppUiState;
  lastForgeBundle: InstaplayForgeBundle | null;
  snapshotHistory: GameProjectSpecSnapshot[];
  lastProjectDiffs: ProjectDiffEntry[];
  runtimeCaps: RuntimeCapabilitySnapshot;
  activeWorldRef: React.MutableRefObject<GameWorld>;
  assetManagerRef: React.MutableRefObject<AssetManager>;
  showBanner: (msg: string) => void;
  clearBanner: () => void;
  openStudioTab: (tab: StudioTab) => void;
  backToLanding: () => void;
  openTitleStage: () => void;
  startOrRestartLevel: (level?: number, genre?: GenreTemplate | null, aiOverride?: AiPlayMode | null) => void;
  launchBlueprint: (bp: GeneratedGameBlueprintSpec) => void;
  forgeInstaplayPrompt: (
    prompt: string,
    opts?: {
      renderMode?: RenderMode;
      styleId?: ArtStyleId;
      aiMode?: AiPlayMode;
      enginePattern?: EnginePatternId;
    },
    launchNow?: boolean
  ) => InstaplayForgeBundle;
  refineActiveGame: (instruction: string) => RefineForgeResult;
  rollbackLastEdit: (snapshotId?: string) => boolean;
  getSharePayload: () => ShareableGamePayload;
  getShareableGameUrl: (autoPlay?: boolean) => string;
  shareActiveGame: () => Promise<void>;
  pauseGame: () => void;
  resumeGame: () => void;
  syncWorldEventsAndHud: (events: SimEvent[], fps: number) => void;
  triggerPotion: () => void;
  chooseVnOption: (index: number) => void;
  saveProgress: (slotId: string) => [boolean, number];
  loadProgress: (slotId: string, launchImmediately: boolean) => boolean;
  importSaveJson: (rawJson: string) => string;
  deleteSaveSlot: (slotId: string) => void;
  addBonusCoinsPotions: (coins: number, potions: number) => void;
  setDeviceTier: (tier: DeviceTierId, powerSave?: boolean) => void;
  updateSettings: (transform: (prev: AppUiState) => AppUiState) => void;
  updateEditorConfig: (transform: (prev: UnifiedEditorConfig) => UnifiedEditorConfig) => void;
  resetEditorConfig: () => void;
  executeLocalMcpTool: (toolId: string) => void;
  playWizardGame: (spec: WizardGameSpec) => void;
  loadGitHubLiveSearch: (query: string, cat: GitHubRepoCategory) => Promise<GitHubSearchResponse>;
  exportFile: (filename: string, content: string | Uint8Array, mimeType?: string) => void;
  copyText: (label: string, text: string) => void;
  // MUNGIL Engine v4 unified controls
  v4SpecDraft: V4ProjectSpecInput;
  v4Validation: V4PipelineValidationResult;
  v4Snapshots: ImmutableV4Snapshot<V4SnapshotPayload>[];
  v4SnapshotStats: V4SnapshotStats;
  capabilityReport: CapabilityEvaluationReport;
  updateV4SpecDraft: (patch: Partial<V4ProjectSpecInput>) => void;
  applyV4PipelineSpec: (
    specOverride?: V4ProjectSpecInput,
    actionLabel?: string
  ) => { ok: boolean; validation: V4PipelineValidationResult };
  autoFixV4Spec: () => V4PipelineValidationResult;
  optimizeV4QaBudget: () => V4PipelineValidationResult;
  commitV4Snapshot: (action: string, label: string) => void;
  undoV4Snapshot: () => boolean;
  redoV4Snapshot: () => boolean;
  rollbackV4Snapshot: (id: string) => boolean;
  clearV4Snapshots: () => void;
  acceptQuarantinedProject: (sanitizedData: Record<string, unknown>, sourceName: string) => void;
  applyCapabilityRecommendations: () => void;
  startLocal2PGame: (mode: 'fighting' | 'pong') => void;
  setRecordedClip: (clip: AppUiState['recordedClip']) => void;
  markV4Checkpoint: (key: V4CheckpointKey, value?: boolean) => void;
  selectRacingVehicleClass: (vehicleClass: RacingVehicleClass) => void;
  setRacingHandlingAndEvent: (patch: {
    handling?: RacingHandlingProfile;
    event?: RacingEventKind;
    camera?: RacingCameraProfile;
  }) => void;
  selectRacingCosmetic: (patch: { paintId?: string; liveryId?: string }) => void;
  purchaseRacingUpgrade: (partId: string) => { ok: boolean; reason?: string };
  cycleRacingCamera: () => RacingCameraProfile;
}

const EngineStoreContext = createContext<EngineStoreContextValue | null>(null);

export const EngineStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initRef = useRef<ReturnType<typeof createInitialState> | null>(null);
  if (!initRef.current) {
    initRef.current = createInitialState();
  }
  const [state, setState] = useState<AppUiState>(initRef.current.state);
  const [lastForgeBundle, setLastForgeBundle] = useState<InstaplayForgeBundle | null>(
    initRef.current.initialBundle
  );
  const snapshotStackRef = useRef<SnapshotRollbackStack>(new SnapshotRollbackStack(16));
  const [snapshotHistory, setSnapshotHistory] = useState<GameProjectSpecSnapshot[]>([]);
  const [lastProjectDiffs, setLastProjectDiffs] = useState<ProjectDiffEntry[]>([]);
  const [runtimeCaps] = useState<RuntimeCapabilitySnapshot>(() => probeRuntimeCapabilities());
  const capabilityReport = useMemo(() => evaluateCapabilitiesVsItelA70(runtimeCaps), [runtimeCaps]);

  const v4HistoryRef = useRef<ImmutableSnapshotHistory<V4SnapshotPayload> | null>(null);
  if (!v4HistoryRef.current) {
    const hist = new ImmutableSnapshotHistory<V4SnapshotPayload>(20, 800);
    hist.commit('Init', `Initial: ${initRef.current.state.gameName}`, toV4SnapshotPayload(initRef.current.state, 100));
    v4HistoryRef.current = hist;
  }
  const [v4Snapshots, setV4Snapshots] = useState<ImmutableV4Snapshot<V4SnapshotPayload>[]>(() =>
    v4HistoryRef.current!.list()
  );
  const [v4SnapshotStats, setV4SnapshotStats] = useState<V4SnapshotStats>(() => ({
    count: v4HistoryRef.current!.size(),
    maxCount: v4HistoryRef.current!.maxSnapshots,
    totalKb: v4HistoryRef.current!.totalKb(),
    maxKb: 800,
    canUndo: v4HistoryRef.current!.canUndo(),
    canRedo: v4HistoryRef.current!.canRedo(),
    activeIndex: v4HistoryRef.current!.activeIndex()
  }));
  const [v4SpecDraft, setV4SpecDraft] = useState<V4ProjectSpecInput>(() =>
    buildV4SpecFromState(initRef.current!.state, 100, 14)
  );
  const v4Validation = useMemo(() => validateV4ProjectPipeline(v4SpecDraft), [v4SpecDraft]);

  const activeWorldRef = useRef<GameWorld>(initRef.current.world);
  const assetManagerRef = useRef<AssetManager>(initRef.current.assetManager);
  const stateRef = useRef<AppUiState>(state);
  stateRef.current = state;
  const bundleRef = useRef<InstaplayForgeBundle | null>(lastForgeBundle);
  bundleRef.current = lastForgeBundle;
  const v4DraftRef = useRef<V4ProjectSpecInput>(v4SpecDraft);
  v4DraftRef.current = v4SpecDraft;

  const syncV4HistoryState = useCallback(() => {
    const h = v4HistoryRef.current!;
    setV4Snapshots(h.list());
    setV4SnapshotStats({
      count: h.size(),
      maxCount: h.maxSnapshots,
      totalKb: h.totalKb(),
      maxKb: 800,
      canUndo: h.canUndo(),
      canRedo: h.canRedo(),
      activeIndex: h.activeIndex()
    });
  }, []);

  const recordV4Snapshot = useCallback(
    (action: string, label: string, snapState: AppUiState, hp = v4DraftRef.current.hp) => {
      v4HistoryRef.current!.commit(action, label, toV4SnapshotPayload(snapState, hp));
      syncV4HistoryState();
    },
    [syncV4HistoryState]
  );

  // Apply CSS theme classes, data-theme & font scaling
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', state.darkTheme);
    root.classList.toggle('high-contrast', state.highContrast);
    root.dataset.theme = state.highContrast ? 'high-contrast' : state.darkTheme ? 'dark' : 'light';
    root.style.fontSize = `${state.fontSizePx}px`;
    root.style.setProperty('--me-base-font', `${state.fontSizePx}px`);
  }, [state.darkTheme, state.highContrast, state.fontSizePx]);

  // Mirror shell state on document.body.dataset.state for deterministic harness / accessibility tracking
  useEffect(() => {
    const map: Record<AppUiState['shellState'], string> = {
      LANDING: 'landing',
      TITLE: 'title',
      PLAYING: 'playing',
      PAUSED: 'paused',
      VICTORY: 'gameover',
      GAMEOVER: 'gameover',
      STUDIO: 'studio'
    };
    document.body.dataset.state = map[state.shellState] ?? 'landing';
  }, [state.shellState]);

  // Listen for browser online/offline & page visibility lifecycle
  useEffect(() => {
    const onOnline = () => setState((prev) => ({ ...prev, isOnline: true }));
    const onOffline = () => setState((prev) => ({ ...prev, isOnline: false }));
    const onVisibility = () => {
      if (document.hidden) {
        SoundEngine.suspend();
      } else {
        SoundEngine.resume();
        if (stateRef.current.shellState === 'PLAYING') {
          SoundEngine.startTracker(stateRef.current.activeLevel);
        }
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Auto-dismiss banner after 3.2s
  useEffect(() => {
    if (!state.statusBanner) return;
    const t = window.setTimeout(() => {
      setState((prev) => ({ ...prev, statusBanner: null }));
    }, 3200);
    return () => window.clearTimeout(t);
  }, [state.statusBanner]);

  const showBanner = useCallback((msg: string) => {
    setState((prev) => ({ ...prev, statusBanner: msg }));
  }, []);

  const clearBanner = useCallback(() => {
    setState((prev) => ({ ...prev, statusBanner: null }));
  }, []);

  const openStudioTab = useCallback((tab: StudioTab) => {
    SoundEngine.stopTracker();
    setState((prev) => ({ ...prev, shellState: 'STUDIO', studioTab: tab }));
  }, []);

  const backToLanding = useCallback(() => {
    SoundEngine.stopTracker();
    setState((prev) => ({ ...prev, shellState: 'LANDING' }));
  }, []);

  const openTitleStage = useCallback(() => {
    SoundEngine.stopTracker();
    setState((prev) => ({ ...prev, shellState: 'TITLE' }));
  }, []);

  const saveProgress = useCallback((slotId: string): [boolean, number] => {
    const cur = stateRef.current;
    const world = activeWorldRef.current;
    const ws = GameSimulation.extractWorldSaveProgress(world);
    const payload = StorageRepository.buildSavePayload({
      slotId,
      gameTitle: cur.gameName,
      level: world.level,
      hp: world.player.hp,
      energy: Math.floor(world.player.energy),
      coins: world.coinsTotal,
      shards: world.shardsTotal,
      score: world.score,
      kills: world.kills,
      potions: world.potions,
      styleId: cur.styleId,
      worldState: ws
    });
    const res = StorageRepository.saveSlotLocal(slotId, payload);
    if (!res[0]) {
      setState((prev) => ({ ...prev, statusBanner: 'Save failed: storage quota or browser permission limit reached.' }));
      return res;
    }
    setState((prev) => ({
      ...prev,
      statusBanner: 'Progress saved.',
      saveSummaries: StorageRepository.listSaveSummaries(),
      latestSave: StorageRepository.getLatestSaveSlot()
    }));
    return res;
  }, []);

  const startOrRestartLevel = useCallback(
    (level?: number, genre: GenreTemplate | null = null, aiOverride: AiPlayMode | null = null) => {
      const cur = stateRef.current;
      const lvl = Math.min(3, Math.max(1, level ?? cur.activeLevel));
      const nextGenreId = genre?.id ?? cur.activeGenreId;
      const nextAi = aiOverride ?? cur.aiMode;
      const nextRender = genre?.renderMode ?? cur.renderMode;
      const nextPhysics = genre?.physicsMode ?? cur.physicsMode;
      const nextStyle = genre?.styleId ?? cur.styleId;
      const nextWeather = genre?.weather ?? cur.weather;
      const nextGrav = genre?.gravityMul ?? cur.gravityMul;
      const nextSpd = genre?.speedMul ?? cur.speedMul;

      assetManagerRef.current.loadLevelBundle(lvl);
      const bp = bundleRef.current?.blueprint;
      const useVariation = bp && bp.genreId === nextGenreId ? (cur.activeWorldVariation ?? bp.worldVariation) : null;
      const excludeEnemies = bp && bp.genreId === nextGenreId ? !bp.prefabs.some((p) => p.role === 'enemy') : false;
      const excludePickups = bp && bp.genreId === nextGenreId ? !bp.prefabs.some((p) => p.role === 'pickup') : false;
      const nextWorld = GameSimulation.createLevelWorld(lvl, cur.customCharacter, nextGenreId, cur.editorConfig, {
        worldVariation: useVariation,
        racingContract: nextGenreId === 'racing' ? cur.activeRacingContract : null,
        racingLoadout: cur.racingGarage,
        excludeEnemies,
        excludePickups
      });
      activeWorldRef.current = nextWorld;

      const nextAnalytics = cur.analyticsEnabled
        ? { ...cur.analytics, sessions: cur.analytics.sessions + 1 }
        : cur.analytics;
      if (cur.analyticsEnabled) StorageRepository.saveAnalytics(nextAnalytics);

      setState((prev) => {
        const keep2p = nextGenreId === 'pong' || (prev.local2pMode && nextGenreId === prev.activeGenreId);
        nextWorld.local2pActive = Boolean(keep2p);
        return {
          ...prev,
          shellState: 'PLAYING',
          activeLevel: lvl,
          activeGenreId: nextGenreId,
          aiMode: nextAi,
          renderMode: nextRender,
          physicsMode: nextPhysics,
          styleId: nextStyle,
          weather: nextWeather,
          gravityMul: nextGrav,
          speedMul: nextSpd,
          local2pMode: Boolean(keep2p),
          sceneEntities: SceneHierarchy.createDefaultSceneEntities(lvl),
          analytics: nextAnalytics,
          hud: GameSimulation.toHudSnapshot(
            nextWorld,
            prev.deviceProfile.targetFps,
            prev.deviceProfile.dynamicScale,
            nextAi
          )
        };
      });
      SoundEngine.startTracker(lvl);
    },
    []
  );

  const launchBlueprint = useCallback((bp: GeneratedGameBlueprintSpec) => {
    assetManagerRef.current.loadLevelBundle(1);
    const cur = stateRef.current;
    const baseGarage = cur.racingGarage ?? StorageRepository.loadRacingGarage();
    const nextGarage = bp.racingContract
      ? sanitizeGarageLoadout({
          ...baseGarage,
          vehicleClass: bp.racingContract.vehicleClass,
          handling: bp.racingContract.handling,
          event: bp.racingContract.event,
          camera: bp.racingContract.camera
        })
      : baseGarage;
    if (bp.racingContract) StorageRepository.saveRacingGarage(nextGarage);

    const excludeEnemies = !bp.prefabs.some((p) => p.role === 'enemy');
    const excludePickups = !bp.prefabs.some((p) => p.role === 'pickup');
    const nextWorld = GameSimulation.createLevelWorld(1, cur.customCharacter, bp.genreId, cur.editorConfig, {
      worldVariation: bp.worldVariation,
      racingContract: bp.racingContract ?? null,
      racingLoadout: nextGarage,
      excludeEnemies,
      excludePickups
    });
    activeWorldRef.current = nextWorld;
    const seen = new Set<string>();
    const mergedRules = [...bp.rules, ...cur.eventRules].filter((r) => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    });
    StorageRepository.saveEventRules(mergedRules);

    setState((prev) => ({
      ...prev,
      shellState: 'PLAYING',
      gameName: bp.title,
      activeLevel: 1,
      activeGenreId: bp.genreId,
      perspectiveConnector: bp.perspective,
      cameraPreset: bp.cameraPreset,
      hybridMode: bp.hybridMode,
      physicsMode: bp.physicsMode,
      renderMode: bp.renderMode,
      styleId: bp.styleId,
      weather: bp.weather,
      aiMode: bp.aiMode,
      eventRules: mergedRules,
      activeWorldVariation: bp.worldVariation,
      activeRacingContract: bp.racingContract ?? null,
      racingGarage: nextGarage,
      hud: GameSimulation.toHudSnapshot(
        nextWorld,
        prev.deviceProfile.targetFps,
        prev.deviceProfile.dynamicScale,
        bp.aiMode
      )
    }));
    SoundEngine.startTracker(1);
  }, []);

  const forgeInstaplayPrompt = useCallback(
    (
      prompt: string,
      opts?: {
        renderMode?: RenderMode;
        styleId?: ArtStyleId;
        aiMode?: AiPlayMode;
        enginePattern?: EnginePatternId;
      },
      launchNow = false
    ): InstaplayForgeBundle => {
      const cur = stateRef.current;
      const prevSpec = validateGameProjectSpec({
        gameName: cur.gameName,
        activeGenreId: cur.activeGenreId,
        enginePattern: bundleRef.current?.enginePattern ?? 'godot',
        renderMode: cur.renderMode,
        physicsMode: cur.physicsMode,
        styleId: cur.styleId,
        weather: cur.weather,
        aiMode: cur.aiMode,
        requestedTier: cur.requestedTier,
        speedMul: cur.speedMul,
        gravityMul: cur.gravityMul,
        customBytecodeSrc: cur.customBytecodeSrc,
        practiceMode: cur.practiceMode,
        physicsDebug: cur.physicsDebug
      }).sanitized;
      snapshotStackRef.current.pushSnapshot(
        bundleRef.current?.revision ?? 1,
        `Before Forge: ${cur.gameName}`,
        prevSpec
      );
      setSnapshotHistory(snapshotStackRef.current.list());

      const bundle = AiMcpAgent.runMultiAgentGameForge(prompt, {
        ...opts,
        repoId: cur.activeGitHubRepoId
      });
      setLastForgeBundle(bundle);
      const bp = bundle.blueprint;
      const nextSpec = validateGameProjectSpec({
        gameName: bp.title,
        activeGenreId: bp.genreId,
        enginePattern: bundle.enginePattern,
        renderMode: bp.renderMode,
        physicsMode: bp.physicsMode,
        styleId: bp.styleId,
        weather: bp.weather,
        aiMode: bp.aiMode,
        requestedTier: cur.requestedTier,
        speedMul: cur.speedMul,
        gravityMul: cur.gravityMul,
        customBytecodeSrc: bundle.bytecodeSrc,
        practiceMode: cur.practiceMode,
        physicsDebug: cur.physicsDebug
      }).sanitized;
      setLastProjectDiffs(computeProjectDiff(prevSpec, nextSpec));
      void SharedAssetVault.putValidated(`blueprint_${bundle.seed}`, {
        name: `${nextSpec.gameName}.json`,
        kind: 'project_json',
        rawText: JSON.stringify(bundle.blueprint),
        mimeType: 'application/json'
      });

      const seen = new Set<string>();
      const mergedRules = [...bp.rules, ...cur.eventRules].filter((r) => {
        if (seen.has(r.id)) return false;
        seen.add(r.id);
        return true;
      });
      StorageRepository.saveEventRules(mergedRules);

      const syncedEditor = sanitizeUnifiedEditorConfig({
        ...cur.editorConfig,
        character: {
          ...cur.editorConfig.character,
          dimension: bp.renderMode === '3D-Stack' ? '3D-Stack' : '2D',
          name: bundle.character.name,
          primaryColor: bundle.character.primaryColor,
          cloakColor: bundle.character.cloakColor,
          accentColor: bundle.character.accentColor
        },
        audio: {
          ...cur.editorConfig.audio,
          scale: (bundle.track.scale === 'dorian' || bundle.track.scale === 'phrygian' ? bundle.track.scale : 'pentatonic'),
          bpm: bundle.track.bpm
        }
      });
      StorageRepository.saveEditorConfig(syncedEditor);

      const nextGarage = bp.racingContract
        ? sanitizeGarageLoadout({
            ...(cur.racingGarage ?? StorageRepository.loadRacingGarage()),
            vehicleClass: bp.racingContract.vehicleClass,
            handling: bp.racingContract.handling,
            event: bp.racingContract.event,
            camera: bp.racingContract.camera
          })
        : (cur.racingGarage ?? StorageRepository.loadRacingGarage());
      if (bp.racingContract) StorageRepository.saveRacingGarage(nextGarage);

      const excludeEnemies = !bp.prefabs.some((p) => p.role === 'enemy');
      const excludePickups = !bp.prefabs.some((p) => p.role === 'pickup');

      const nextBaseState: AppUiState = {
        ...cur,
        gameName: nextSpec.gameName,
        activeGenreId: bp.genreId,
        perspectiveConnector: bp.perspective,
        cameraPreset: bp.cameraPreset,
        hybridMode: bp.hybridMode,
        physicsMode: bp.physicsMode,
        renderMode: bp.renderMode,
        styleId: bp.styleId,
        weather: bp.weather,
        aiMode: bp.aiMode,
        customCharacter: bundle.character,
        customBytecodeSrc: bundle.bytecodeSrc,
        eventRules: mergedRules,
        editorConfig: syncedEditor,
        local2pMode: bp.genreId === 'pong',
        activeWorldVariation: bp.worldVariation,
        activeRacingContract: bp.racingContract ?? null,
        racingGarage: nextGarage,
        v4Checkpoints: {
          validasi: true,
          keamanan: cur.v4Checkpoints?.keamanan ?? false,
          snapshot: true,
          kapabilitas: cur.v4Checkpoints?.kapabilitas ?? false,
          gamepad: cur.v4Checkpoints?.gamepad ?? false,
          rekam: cur.v4Checkpoints?.rekam ?? false,
          multiplayer: cur.v4Checkpoints?.multiplayer ?? false
        }
      };
      recordV4Snapshot('Generate', `Generate: ${nextSpec.gameName}`, nextBaseState);
      setV4SpecDraft(buildV4SpecFromState(nextBaseState, v4DraftRef.current.hp, v4DraftRef.current.entitiesCount));

      if (launchNow) {
        assetManagerRef.current.loadLevelBundle(1);
        const nextWorld = GameSimulation.createLevelWorld(1, bundle.character, bp.genreId, syncedEditor, {
          worldVariation: bp.worldVariation,
          racingContract: bp.racingContract ?? null,
          racingLoadout: nextGarage,
          excludeEnemies,
          excludePickups
        });
        activeWorldRef.current = nextWorld;
        setState((prev) => ({
          ...prev,
          ...nextBaseState,
          shellState: 'PLAYING',
          activeLevel: 1,
          hud: GameSimulation.toHudSnapshot(
            nextWorld,
            prev.deviceProfile.targetFps,
            prev.deviceProfile.dynamicScale,
            bp.aiMode
          ),
          mcpLogs: [
            `[FORGE] Launched "${nextSpec.gameName}" (${bp.genreId.toUpperCase()} / ${bp.renderMode})`,
            ...prev.mcpLogs
          ].slice(0, 14)
        }));
        SoundEngine.playCustomTrack(bundle.track);
      } else {
        setState((prev) => ({
          ...prev,
          ...nextBaseState,
          mcpLogs: [
            `[FORGE] Synthesized "${nextSpec.gameName}" (${bp.genreId.toUpperCase()}) via 6 AI Agents`,
            ...prev.mcpLogs
          ].slice(0, 14)
        }));
      }
      return bundle;
    },
    [recordV4Snapshot]
  );

  const refineActiveGame = useCallback(
    (instruction: string): RefineForgeResult => {
      const cur = stateRef.current;
      const baseBundle =
        bundleRef.current ??
        AiMcpAgent.runMultiAgentGameForge(cur.gameName || 'Mungil Quest');

      const prevSpec = validateGameProjectSpec({
        gameName: cur.gameName,
        activeGenreId: cur.activeGenreId,
        enginePattern: baseBundle.enginePattern,
        renderMode: cur.renderMode,
        physicsMode: cur.physicsMode,
        styleId: cur.styleId,
        weather: cur.weather,
        aiMode: cur.aiMode,
        requestedTier: cur.requestedTier,
        speedMul: cur.speedMul,
        gravityMul: cur.gravityMul,
        customBytecodeSrc: cur.customBytecodeSrc,
        practiceMode: cur.practiceMode,
        physicsDebug: cur.physicsDebug
      }).sanitized;

      snapshotStackRef.current.pushSnapshot(
        baseBundle.revision || 1,
        `Before: ${instruction.trim().slice(0, 28) || 'Auto-Polish'}`,
        prevSpec
      );
      setSnapshotHistory(snapshotStackRef.current.list());

      const result = AiMcpAgent.refineForgeBundle(baseBundle, cur, instruction);
      setLastForgeBundle(result.bundle);
      const u = result.updates;
      const nextSpec = validateGameProjectSpec({
        gameName: u.gameName,
        activeGenreId: u.activeGenreId,
        enginePattern: result.bundle.enginePattern,
        renderMode: u.renderMode,
        physicsMode: u.physicsMode,
        styleId: u.styleId,
        weather: u.weather,
        aiMode: u.aiMode,
        requestedTier: u.requestedTier,
        speedMul: u.speedMul,
        gravityMul: u.gravityMul,
        customBytecodeSrc: u.customBytecodeSrc,
        practiceMode: u.practiceMode ?? cur.practiceMode,
        physicsDebug: u.physicsDebug ?? cur.physicsDebug
      }).sanitized;
      setLastProjectDiffs(computeProjectDiff(prevSpec, nextSpec));

      const nextProfile = DeviceProfiler.createDeviceProfile(u.requestedTier, cur.powerSaveAuto);
      const nextRefinedState: AppUiState = {
        ...cur,
        gameName: nextSpec.gameName,
        activeGenreId: nextSpec.activeGenreId,
        renderMode: nextSpec.renderMode,
        physicsMode: nextSpec.physicsMode,
        styleId: nextSpec.styleId,
        weather: nextSpec.weather,
        aiMode: nextSpec.aiMode,
        requestedTier: nextSpec.requestedTier,
        deviceProfile: nextProfile,
        speedMul: nextSpec.speedMul,
        gravityMul: nextSpec.gravityMul,
        practiceMode: nextSpec.practiceMode,
        physicsDebug: nextSpec.physicsDebug,
        customBytecodeSrc: nextSpec.customBytecodeSrc,
        activeWorldVariation: result.bundle.blueprint.worldVariation,
        activeRacingContract: result.bundle.blueprint.racingContract ?? cur.activeRacingContract ?? null
      };
      recordV4Snapshot('Refine', `Refine v${result.bundle.revision}: ${nextSpec.gameName}`, nextRefinedState);
      setV4SpecDraft(buildV4SpecFromState(nextRefinedState, v4DraftRef.current.hp, v4DraftRef.current.entitiesCount));

      setState((prev) => ({
        ...prev,
        ...nextRefinedState,
        v4Checkpoints: {
          validasi: true,
          keamanan: prev.v4Checkpoints?.keamanan ?? false,
          snapshot: true,
          kapabilitas: prev.v4Checkpoints?.kapabilitas ?? false,
          gamepad: prev.v4Checkpoints?.gamepad ?? false,
          rekam: prev.v4Checkpoints?.rekam ?? false,
          multiplayer: prev.v4Checkpoints?.multiplayer ?? false
        },
        mcpLogs: [`[REFINE v${result.bundle.revision}] ${result.changelog.join(' | ')}`, ...prev.mcpLogs].slice(0, 14),
        statusBanner: `Refined v${result.bundle.revision}: ${result.changelog[0]}`
      }));
      return result;
    },
    [recordV4Snapshot]
  );

  const rollbackLastEdit = useCallback((snapshotId?: string): boolean => {
    const snap = snapshotId
      ? snapshotStackRef.current.rollbackTo(snapshotId)
      : snapshotStackRef.current.popLatest();
    if (!snap) return false;
    setSnapshotHistory(snapshotStackRef.current.list());

    const cur = stateRef.current;
    const prevSpec = validateGameProjectSpec({
      gameName: cur.gameName,
      activeGenreId: cur.activeGenreId,
      enginePattern: bundleRef.current?.enginePattern ?? 'godot',
      renderMode: cur.renderMode,
      physicsMode: cur.physicsMode,
      styleId: cur.styleId,
      weather: cur.weather,
      aiMode: cur.aiMode,
      requestedTier: cur.requestedTier,
      speedMul: cur.speedMul,
      gravityMul: cur.gravityMul,
      customBytecodeSrc: cur.customBytecodeSrc,
      practiceMode: cur.practiceMode,
      physicsDebug: cur.physicsDebug
    }).sanitized;
    setLastProjectDiffs(computeProjectDiff(prevSpec, snap));

    const nextProfile = DeviceProfiler.createDeviceProfile(snap.requestedTier, cur.powerSaveAuto);
    if (bundleRef.current) {
      setLastForgeBundle({
        ...bundleRef.current,
        revision: snap.revision,
        enginePattern: snap.enginePattern,
        changelog: [`Rollback to Rev.${snap.revision} (${snap.styleId}, ${snap.renderMode})`, ...bundleRef.current.changelog].slice(0, 8),
        bytecodeSrc: snap.customBytecodeSrc
      });
    }
    setState((prev) => ({
      ...prev,
      gameName: snap.gameName,
      activeGenreId: snap.activeGenreId,
      renderMode: snap.renderMode,
      physicsMode: snap.physicsMode,
      styleId: snap.styleId,
      weather: snap.weather,
      aiMode: snap.aiMode,
      requestedTier: snap.requestedTier,
      deviceProfile: nextProfile,
      speedMul: snap.speedMul,
      gravityMul: snap.gravityMul,
      practiceMode: snap.practiceMode,
      physicsDebug: snap.physicsDebug,
      customBytecodeSrc: snap.customBytecodeSrc,
      mcpLogs: [`[ROLLBACK] Restored Rev.${snap.revision} (${snap.label})`, ...prev.mcpLogs].slice(0, 14),
      statusBanner: `Rollback ke Rev.${snap.revision}: ${snap.styleId} · ${snap.renderMode}`
    }));
    return true;
  }, []);

  const getSharePayload = useCallback((): ShareableGamePayload => {
    const cur = stateRef.current;
    const bundle = bundleRef.current;
    return {
      v: 1,
      title: cur.gameName,
      prompt: bundle?.prompt ?? cur.gameName,
      enginePattern: bundle?.enginePattern ?? 'godot',
      genreId: cur.activeGenreId,
      renderMode: cur.renderMode,
      physicsMode: cur.physicsMode,
      styleId: cur.styleId,
      weather: cur.weather,
      aiMode: cur.aiMode,
      activeLevel: cur.activeLevel,
      speedMul: cur.speedMul,
      gravityMul: cur.gravityMul
    };
  }, []);

  const getShareableGameUrl = useCallback(
    (autoPlay = true): string => {
      const token = Generators.encodeGameSharePayload(getSharePayload());
      if (typeof window === 'undefined') {
        return `https://mungil.engine/#g=${token}${autoPlay ? '&play=1' : ''}`;
      }
      const originAndPath = `${window.location.origin}${window.location.pathname}`;
      return `${originAndPath}#g=${token}${autoPlay ? '&play=1' : ''}`;
    },
    [getSharePayload]
  );

  const shareActiveGame = useCallback(async () => {
    const payload = getSharePayload();
    const url = getShareableGameUrl(true);
    const text = Generators.buildSocialShareText(payload, url);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: payload.title, text, url });
        showBanner(`Shared "${payload.title}"!`);
        return;
      } catch {
        // Fallback cleanly to clipboard copy
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        showBanner('Playable Share Link copied to clipboard!');
        return;
      } catch {
        // Fallback below
      }
    }
    if (typeof window !== 'undefined') {
      window.location.hash = `g=${Generators.encodeGameSharePayload(payload)}`;
    }
    showBanner('Share link ready in URL hash (#g=...)');
  }, [getSharePayload, getShareableGameUrl, showBanner]);

  const pauseGame = useCallback(() => {
    if (stateRef.current.shellState === 'PLAYING') {
      SoundEngine.stopTracker();
      setState((prev) => ({ ...prev, shellState: 'PAUSED' }));
    }
  }, []);

  const resumeGame = useCallback(() => {
    if (stateRef.current.shellState === 'PAUSED') {
      setState((prev) => ({ ...prev, shellState: 'PLAYING' }));
      SoundEngine.startTracker(stateRef.current.activeLevel);
    }
  }, []);

  const syncWorldEventsAndHud = useCallback(
    (events: SimEvent[], fps: number) => {
      const cur = stateRef.current;
      let hitTriggered = false;
      for (const ev of events) {
        SoundEngine.playSfx(ev.type, ev.panX);
        if (ev.type === 'hit' || ev.type === 'hurt' || ev.type === 'parry') {
          hitTriggered = true;
        }
      }
      if (hitTriggered && cur.touchConfig.haptics && typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(10);
      }
      const world = activeWorldRef.current;
      const hud = GameSimulation.toHudSnapshot(world, fps, cur.deviceProfile.dynamicScale, cur.aiMode);

      if (world.status === 'level_clear') {
        const nextLvl = Math.min(3, world.level + 1);
        saveProgress('auto');
        startOrRestartLevel(nextLvl);
        return;
      }
      if (world.status === 'victory') {
        SoundEngine.stopTracker();
        saveProgress('auto');
        if (world.racingRuntime) {
          const rt = world.racingRuntime;
          const completed = applyRaceCompletionToCareer(
            cur.racingCareer ?? createDefaultRacingCareer(),
            {
              biome: rt.biome,
              position: rt.playerPosition,
              totalRacers: rt.totalRacers,
              elapsedSec: rt.elapsedSec,
              driftScore: rt.driftScore,
              vehicleClass: rt.vehicleClass,
              event: rt.event
            }
          );
          StorageRepository.saveRacingCareer(completed.nextCareer);
          setState((prev) => ({
            ...prev,
            shellState: 'VICTORY',
            hud,
            racingCareer: completed.nextCareer,
            statusBanner: `Finis #${rt.playerPosition}/${rt.totalRacers} · +${completed.rewardCredits} Kredit Balap${completed.isNewBestTime ? ' · REKOR BARU!' : ''}`
          }));
        } else {
          setState((prev) => ({ ...prev, shellState: 'VICTORY', hud }));
        }
        return;
      }
      if (world.status === 'gameover') {
        SoundEngine.stopTracker();
        const nextAn = cur.analyticsEnabled
          ? { ...cur.analytics, deaths: cur.analytics.deaths + 1 }
          : cur.analytics;
        if (cur.analyticsEnabled) StorageRepository.saveAnalytics(nextAn);
        setState((prev) => ({ ...prev, shellState: 'GAMEOVER', analytics: nextAn, hud }));
        return;
      }
      setState((prev) => ({ ...prev, hud }));
    },
    [saveProgress, startOrRestartLevel]
  );

  const triggerPotion = useCallback(() => {
    if (GameSimulation.usePotion(activeWorldRef.current)) {
      SoundEngine.playSfx('potion');
      syncWorldEventsAndHud([], stateRef.current.hud.fps);
    }
  }, [syncWorldEventsAndHud]);

  const chooseVnOption = useCallback(
    (index: number) => {
      if (GameSimulation.selectVisualNovelChoice(activeWorldRef.current, index)) {
        SoundEngine.playSfx('shard');
        syncWorldEventsAndHud([], stateRef.current.hud.fps);
      }
    },
    [syncWorldEventsAndHud]
  );

  const loadProgress = useCallback((slotId: string, launchImmediately: boolean): boolean => {
    const parsed = StorageRepository.loadSlotLocal(slotId);
    if (!parsed) return false;
    const d = parsed.data;
    assetManagerRef.current.loadLevelBundle(d.level);
    const restored = GameSimulation.restoreWorldFromSave(d, stateRef.current.customCharacter);
    activeWorldRef.current = restored;
    const nextStyle = StorageRepository.normalizeStyleId(d.styleId);

    setState((prev) => ({
      ...prev,
      activeLevel: d.level,
      activeGenreId: restored.genreId,
      styleId: nextStyle,
      shellState: launchImmediately ? 'PLAYING' : prev.shellState,
      hud: GameSimulation.toHudSnapshot(
        restored,
        prev.deviceProfile.targetFps,
        prev.deviceProfile.dynamicScale,
        prev.aiMode
      )
    }));
    if (launchImmediately) SoundEngine.startTracker(d.level);
    return true;
  }, []);

  const importSaveJson = useCallback((rawJson: string): string => {
    const check = quarantineValidateAssetImport({
      name: 'save_slot_import.json',
      kind: 'save_slot',
      rawText: rawJson,
      mimeType: 'application/json'
    });
    if (!check.accepted) {
      return `Blocked by Quarantine Gate: ${check.reason}`;
    }
    try {
      const parsed = StorageRepository.parseAndMigrateSave(rawJson, '1');
      if (!parsed.checksumValid) {
        return 'Import rejected: save checksum does not match the payload.';
      }
      const imported = StorageRepository.buildSavePayload({
        slotId: '1',
        gameTitle: parsed.data.gameTitle,
        level: parsed.data.level,
        hp: parsed.data.hp,
        energy: parsed.data.energy,
        coins: parsed.data.coins,
        shards: parsed.data.shards,
        score: parsed.data.score,
        kills: parsed.data.kills,
        potions: parsed.data.potions,
        styleId: StorageRepository.normalizeStyleId(parsed.data.styleId),
        worldState: parsed.data.worldState
      });
      const [saved] = StorageRepository.saveSlotLocal('1', imported);
      if (!saved) {
        return 'Import failed: browser storage is unavailable or its quota is full.';
      }
      setState((prev) => ({
        ...prev,
        saveSummaries: StorageRepository.listSaveSummaries(),
        latestSave: StorageRepository.getLatestSaveSlot()
      }));
      return `Imported to Slot 1 (Migrated=${parsed.migrated}, Checksum=${parsed.checksumValid}, SHA=${check.checksum})`;
    } catch (err) {
      return `Import failed: ${err instanceof Error ? err.message : String(err)}`;
    }
  }, []);

  const deleteSaveSlot = useCallback((slotId: string) => {
    StorageRepository.deleteSlotLocal(slotId);
    setState((prev) => ({
      ...prev,
      saveSummaries: StorageRepository.listSaveSummaries(),
      latestSave: StorageRepository.getLatestSaveSlot()
    }));
  }, []);

  const addBonusCoinsPotions = useCallback((coins: number, potions: number) => {
    activeWorldRef.current.coinsTotal += coins;
    activeWorldRef.current.potions += potions;
    setState((prev) => ({
      ...prev,
      hud: GameSimulation.toHudSnapshot(
        activeWorldRef.current,
        prev.hud.fps,
        prev.deviceProfile.dynamicScale,
        prev.aiMode
      )
    }));
  }, []);

  const setDeviceTier = useCallback((tier: DeviceTierId, powerSave?: boolean) => {
    const ps = powerSave ?? stateRef.current.powerSaveAuto;
    const next = DeviceProfiler.createDeviceProfile(tier, ps);
    setState((prev) => ({ ...prev, requestedTier: tier, powerSaveAuto: ps, deviceProfile: next }));
  }, []);

  const updateSettings = useCallback((transform: (prev: AppUiState) => AppUiState) => {
    setState((cur) => {
      const next = transform(cur);
      if (next.touchConfig !== cur.touchConfig) StorageRepository.saveTouchConfig(next.touchConfig);
      if (next.editorConfig !== cur.editorConfig) {
        StorageRepository.saveEditorConfig(next.editorConfig);
        SoundEngine.setMixConfig({
          bgmVolume: next.editorConfig.audio.bgmVolume,
          sfxVolume: next.editorConfig.audio.sfxVolume,
          preferredWave: next.editorConfig.audio.preferredWave
        });
      }
      if (next.auth !== cur.auth) StorageRepository.saveAuthProfile(next.auth);
      if (next.eventRules !== cur.eventRules) StorageRepository.saveEventRules(next.eventRules);
      if (next.myWizardGames !== cur.myWizardGames) StorageRepository.saveWizardGames(next.myWizardGames);
      if (next.muted !== cur.muted) SoundEngine.setMuted(next.muted);
      return next;
    });
  }, []);

  const updateEditorConfig = useCallback((transform: (prev: UnifiedEditorConfig) => UnifiedEditorConfig) => {
    setState((cur) => {
      const sanitized = sanitizeUnifiedEditorConfig(transform(cur.editorConfig));
      StorageRepository.saveEditorConfig(sanitized);
      SoundEngine.setMixConfig({
        bgmVolume: sanitized.audio.bgmVolume,
        sfxVolume: sanitized.audio.sfxVolume,
        preferredWave: sanitized.audio.preferredWave
      });
      return {
        ...cur,
        editorConfig: sanitized
      };
    });
  }, []);

  const resetEditorConfig = useCallback(() => {
    const def = createDefaultUnifiedEditorConfig();
    StorageRepository.saveEditorConfig(def);
    SoundEngine.setMixConfig({
      bgmVolume: def.audio.bgmVolume,
      sfxVolume: def.audio.sfxVolume,
      preferredWave: def.audio.preferredWave
    });
    const nextState: AppUiState = {
      ...stateRef.current,
      editorConfig: def
    };
    recordV4Snapshot('Reset Editor', 'Reset 13 Editor', nextState);
    setV4SpecDraft(buildV4SpecFromState(nextState, v4DraftRef.current.hp, v4DraftRef.current.entitiesCount));
    setState((cur) => ({
      ...cur,
      editorConfig: def,
      statusBanner: 'Semua 13 Editor di-reset ke bawaan Mungil.'
    }));
  }, [recordV4Snapshot]);

  const applyPayloadFromV4Snapshot = useCallback((snap: ImmutableV4Snapshot<V4SnapshotPayload>, actionLabel: string) => {
    const p = snap.payload;
    const sanitizedEditor = sanitizeUnifiedEditorConfig(p.editorConfig);
    StorageRepository.saveEditorConfig(sanitizedEditor);
    SoundEngine.setMixConfig({
      bgmVolume: sanitizedEditor.audio.bgmVolume,
      sfxVolume: sanitizedEditor.audio.sfxVolume,
      preferredWave: sanitizedEditor.audio.preferredWave
    });
    const nextProfile = DeviceProfiler.createDeviceProfile(p.requestedTier, stateRef.current.powerSaveAuto);
    const nextState: AppUiState = {
      ...stateRef.current,
      gameName: p.gameName,
      activeGenreId: p.activeGenreId,
      renderMode: p.renderMode,
      physicsMode: p.physicsMode,
      styleId: p.styleId,
      weather: p.weather,
      aiMode: p.aiMode,
      cameraPreset: p.cameraPreset,
      requestedTier: p.requestedTier,
      deviceProfile: nextProfile,
      speedMul: p.speedMul,
      gravityMul: p.gravityMul,
      customBytecodeSrc: p.customBytecodeSrc,
      editorConfig: sanitizedEditor
    };
    setV4SpecDraft(buildV4SpecFromState(nextState, p.v4Hp, v4DraftRef.current.entitiesCount));
    setState((prev) => ({
      ...prev,
      ...nextState,
      mcpLogs: [`[SNAPSHOT] ${actionLabel}: Rev.${snap.revision} (${snap.label})`, ...prev.mcpLogs].slice(0, 14),
      statusBanner: `${actionLabel} ke Rev.${snap.revision}: ${snap.label}`
    }));
    syncV4HistoryState();
  }, [syncV4HistoryState]);

  const updateV4SpecDraft = useCallback((patch: Partial<V4ProjectSpecInput>) => {
    setV4SpecDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  const applyV4PipelineSpec = useCallback(
    (
      specOverride?: V4ProjectSpecInput,
      actionLabel = 'Terapkan Pipeline'
    ): { ok: boolean; validation: V4PipelineValidationResult } => {
      const target = specOverride ?? v4DraftRef.current;
      const validation = validateV4ProjectPipeline(target);
      if (!validation.passed) {
        setState((prev) => ({
          ...prev,
          v4Checkpoints: {
            validasi: false,
            keamanan: prev.v4Checkpoints?.keamanan ?? false,
            snapshot: prev.v4Checkpoints?.snapshot ?? false,
            kapabilitas: prev.v4Checkpoints?.kapabilitas ?? false,
            gamepad: prev.v4Checkpoints?.gamepad ?? false,
            rekam: prev.v4Checkpoints?.rekam ?? false,
            multiplayer: prev.v4Checkpoints?.multiplayer ?? false
          },
          statusBanner: `Validasi fail-closed gagal (${validation.errors.length} error)`
        }));
        return { ok: false, validation };
      }

      const cur = stateRef.current;
      const nextSpeedMul = Number(Math.min(2, Math.max(0.4, target.speed / 5)).toFixed(2));
      const nextGravityMul = Number(Math.min(2, Math.max(0.2, target.gravity)).toFixed(2));
      const updatedEditor = sanitizeUnifiedEditorConfig({
        ...cur.editorConfig,
        physics: {
          ...cur.editorConfig.physics,
          gravityScale: nextGravityMul
        },
        features: {
          ...cur.editorConfig.features,
          weatherParticles: target.particlesCount > 0
        },
        mechanics: {
          ...cur.editorConfig.mechanics,
          spawnDensity: target.entitiesCount <= 20 ? 'low' : target.entitiesCount <= 40 ? 'balanced' : 'intense'
        },
        map: {
          ...cur.editorConfig.map,
          cells: [...target.mapCells]
        },
        moves: {
          ...cur.editorConfig.moves,
          states: {
            ...cur.editorConfig.moves.states,
            attack: {
              ...cur.editorConfig.moves.states.attack,
              damage: Math.min(100, Math.max(0, Math.round(target.damage)))
            }
          }
        }
      });
      StorageRepository.saveEditorConfig(updatedEditor);

      const nextState: AppUiState = {
        ...cur,
        gameName: target.gameName.trim(),
        activeGenreId: target.activeGenreId,
        renderMode: target.renderMode,
        physicsMode: target.physicsMode,
        styleId: target.styleId,
        weather: target.weather,
        cameraPreset: target.cameraPreset,
        speedMul: nextSpeedMul,
        gravityMul: nextGravityMul,
        editorConfig: updatedEditor,
        v4Checkpoints: {
          validasi: true,
          keamanan: cur.v4Checkpoints?.keamanan ?? false,
          snapshot: true,
          kapabilitas: cur.v4Checkpoints?.kapabilitas ?? false,
          gamepad: cur.v4Checkpoints?.gamepad ?? false,
          rekam: cur.v4Checkpoints?.rekam ?? false,
          multiplayer: cur.v4Checkpoints?.multiplayer ?? false
        }
      };
      setV4SpecDraft(target);
      recordV4Snapshot(actionLabel, `${actionLabel}: ${nextState.gameName}`, nextState, target.hp);
      setState((prev) => ({
        ...prev,
        ...nextState,
        mcpLogs: [
          `[PIPELINE] ${actionLabel} lolos (${target.activeGenreId.toUpperCase()} · Entitas ${target.entitiesCount}/60)`,
          ...prev.mcpLogs
        ].slice(0, 14),
        statusBanner: `${actionLabel} lolos validasi & tersimpan di Snapshot!`
      }));
      return { ok: true, validation };
    },
    [recordV4Snapshot]
  );

  const autoFixV4Spec = useCallback((): V4PipelineValidationResult => {
    const fixed = autoFixV4ProjectSpec(v4DraftRef.current);
    setV4SpecDraft(fixed);
    return applyV4PipelineSpec(fixed, 'Perbaiki Otomatis').validation;
  }, [applyV4PipelineSpec]);

  const optimizeV4QaBudget = useCallback((): V4PipelineValidationResult => {
    const cur = v4DraftRef.current;
    const optimized = autoFixV4ProjectSpec({
      ...cur,
      entitiesCount: Math.min(30, Math.max(6, cur.entitiesCount)),
      particlesCount: Math.min(60, Math.max(20, cur.particlesCount))
    });
    setV4SpecDraft(optimized);
    return applyV4PipelineSpec(optimized, 'Optimasi QA Budget').validation;
  }, [applyV4PipelineSpec]);

  const commitV4Snapshot = useCallback(
    (action: string, label: string) => {
      recordV4Snapshot(action, label, stateRef.current, v4DraftRef.current.hp);
      setState((prev) => ({
        ...prev,
        v4Checkpoints: {
          validasi: prev.v4Checkpoints?.validasi ?? true,
          keamanan: prev.v4Checkpoints?.keamanan ?? false,
          snapshot: true,
          kapabilitas: prev.v4Checkpoints?.kapabilitas ?? false,
          gamepad: prev.v4Checkpoints?.gamepad ?? false,
          rekam: prev.v4Checkpoints?.rekam ?? false,
          multiplayer: prev.v4Checkpoints?.multiplayer ?? false
        },
        statusBanner: `Snapshot disimpan (${action})`
      }));
    },
    [recordV4Snapshot]
  );

  const undoV4Snapshot = useCallback((): boolean => {
    const snap = v4HistoryRef.current!.undo();
    if (!snap) return false;
    applyPayloadFromV4Snapshot(snap, 'Undo');
    return true;
  }, [applyPayloadFromV4Snapshot]);

  const redoV4Snapshot = useCallback((): boolean => {
    const snap = v4HistoryRef.current!.redo();
    if (!snap) return false;
    applyPayloadFromV4Snapshot(snap, 'Redo');
    return true;
  }, [applyPayloadFromV4Snapshot]);

  const rollbackV4Snapshot = useCallback(
    (id: string): boolean => {
      const snap = v4HistoryRef.current!.rollbackTo(id);
      if (!snap) return false;
      applyPayloadFromV4Snapshot(snap, 'Rollback');
      return true;
    },
    [applyPayloadFromV4Snapshot]
  );

  const clearV4Snapshots = useCallback(() => {
    v4HistoryRef.current!.clear();
    v4HistoryRef.current!.commit('Init', `Reset Riwayat: ${stateRef.current.gameName}`, toV4SnapshotPayload(stateRef.current, v4DraftRef.current.hp));
    syncV4HistoryState();
    showBanner('Riwayat snapshot dibersihkan.');
  }, [showBanner, syncV4HistoryState]);

  const acceptQuarantinedProject = useCallback(
    (sanitizedData: Record<string, unknown>, sourceName: string) => {
      const cur = stateRef.current;
      const candidateTitle =
        typeof sanitizedData.gameName === 'string'
          ? sanitizedData.gameName
          : typeof sanitizedData.title === 'string'
            ? sanitizedData.title
            : typeof sanitizedData.name === 'string'
              ? sanitizedData.name
              : cur.gameName;
      const candidateGenre =
        typeof sanitizedData.activeGenreId === 'string'
          ? sanitizedData.activeGenreId
          : typeof sanitizedData.genreId === 'string'
            ? sanitizedData.genreId
            : typeof sanitizedData.genre === 'string'
              ? sanitizedData.genre
              : cur.activeGenreId;
      const checked = validateGameProjectSpec({
        gameName: candidateTitle,
        activeGenreId: candidateGenre,
        renderMode: (typeof sanitizedData.renderMode === 'string' ? sanitizedData.renderMode : cur.renderMode) as RenderMode,
        physicsMode: (typeof sanitizedData.physicsMode === 'string' ? sanitizedData.physicsMode : cur.physicsMode) as PhysicsMode,
        styleId: (typeof sanitizedData.styleId === 'string' ? sanitizedData.styleId : cur.styleId) as ArtStyleId,
        weather: (typeof sanitizedData.weather === 'string' ? sanitizedData.weather : cur.weather) as WeatherKind,
        speedMul: typeof sanitizedData.speedMul === 'number' ? sanitizedData.speedMul : cur.speedMul,
        gravityMul: typeof sanitizedData.gravityMul === 'number' ? sanitizedData.gravityMul : cur.gravityMul,
        customBytecodeSrc:
          typeof sanitizedData.customBytecodeSrc === 'string' ? sanitizedData.customBytecodeSrc : cur.customBytecodeSrc
      }).sanitized;

      const nextState: AppUiState = {
        ...cur,
        gameName: checked.gameName,
        activeGenreId: checked.activeGenreId,
        renderMode: checked.renderMode,
        physicsMode: checked.physicsMode,
        styleId: checked.styleId,
        weather: checked.weather,
        speedMul: checked.speedMul,
        gravityMul: checked.gravityMul,
        customBytecodeSrc: checked.customBytecodeSrc,
        v4Checkpoints: {
          validasi: true,
          keamanan: true,
          snapshot: true,
          kapabilitas: cur.v4Checkpoints?.kapabilitas ?? false,
          gamepad: cur.v4Checkpoints?.gamepad ?? false,
          rekam: cur.v4Checkpoints?.rekam ?? false,
          multiplayer: cur.v4Checkpoints?.multiplayer ?? false
        }
      };
      const nextSpec = buildV4SpecFromState(nextState, v4DraftRef.current.hp, v4DraftRef.current.entitiesCount);
      setV4SpecDraft(nextSpec);
      recordV4Snapshot('Import', `Import Karantina: ${sourceName}`, nextState, nextSpec.hp);
      setState((prev) => ({
        ...prev,
        ...nextState,
        mcpLogs: [`[SECURITY] Accepted sanitized project "${checked.gameName}" (${sourceName})`, ...prev.mcpLogs].slice(0, 14),
        statusBanner: `Karantina Lolos! Project "${checked.gameName}" diterima & direkam ke Snapshot.`
      }));
    },
    [recordV4Snapshot]
  );

  const applyCapabilityRecommendations = useCallback(() => {
    const cur = stateRef.current;
    const nextProfile = {
      ...DeviceProfiler.createDeviceProfile(capabilityReport.recommendedTier, true),
      targetFps: capabilityReport.recommendedFps,
      dprCap: Math.min(1.5, capabilityReport.recommendedDprCap)
    };
    const nextEditor = sanitizeUnifiedEditorConfig({
      ...cur.editorConfig,
      mechanics: {
        ...cur.editorConfig.mechanics,
        spawnDensity: 'low'
      }
    });
    StorageRepository.saveEditorConfig(nextEditor);
    const nextState: AppUiState = {
      ...cur,
      requestedTier: capabilityReport.recommendedTier,
      powerSaveAuto: true,
      deviceProfile: nextProfile,
      editorConfig: nextEditor,
      v4Checkpoints: {
        validasi: cur.v4Checkpoints?.validasi ?? true,
        keamanan: cur.v4Checkpoints?.keamanan ?? false,
        snapshot: true,
        kapabilitas: true,
        gamepad: cur.v4Checkpoints?.gamepad ?? false,
        rekam: cur.v4Checkpoints?.rekam ?? false,
        multiplayer: cur.v4Checkpoints?.multiplayer ?? false
      }
    };
    const nextParticles = Math.min(80, capabilityReport.recommendedParticlesMax);
    const nextSpec = autoFixV4ProjectSpec({
      ...v4DraftRef.current,
      particlesCount: nextParticles,
      entitiesCount: Math.min(30, capabilityReport.recommendedEnemiesMax)
    });
    setV4SpecDraft(nextSpec);
    recordV4Snapshot('Kapabilitas', `Terapkan Rekomendasi (${capabilityReport.score}/100)`, nextState, nextSpec.hp);
    setState((prev) => ({
      ...prev,
      ...nextState,
      mcpLogs: [
        `[CAPABILITY] Applied Eco 30 FPS · DPR<=${nextProfile.dprCap} · Partikel<=${nextParticles} · Musuh<=${capabilityReport.recommendedEnemiesMax}`,
        ...prev.mcpLogs
      ].slice(0, 14),
      statusBanner: `Rekomendasi diterapkan: 30 FPS · DPR <= 1.5 · Partikel <= ${nextParticles}`
    }));
  }, [capabilityReport, recordV4Snapshot]);

  const startLocal2PGame = useCallback((mode: 'fighting' | 'pong') => {
    const cur = stateRef.current;
    assetManagerRef.current.loadLevelBundle(1);
    const nextWorld = GameSimulation.createLevelWorld(1, cur.customCharacter, mode, cur.editorConfig);
    nextWorld.local2pActive = true;
    activeWorldRef.current = nextWorld;
    setState((prev) => ({
      ...prev,
      shellState: 'PLAYING',
      activeLevel: 1,
      activeGenreId: mode,
      aiMode: 'off',
      local2pMode: true,
      gameName: mode === 'pong' ? 'Mungil Pong 2P Lokal' : 'Mungil Fighting 2P Lokal',
      hud: GameSimulation.toHudSnapshot(
        nextWorld,
        prev.deviceProfile.targetFps,
        prev.deviceProfile.dynamicScale,
        'off'
      ),
      v4Checkpoints: {
        validasi: prev.v4Checkpoints?.validasi ?? true,
        keamanan: prev.v4Checkpoints?.keamanan ?? false,
        snapshot: prev.v4Checkpoints?.snapshot ?? true,
        kapabilitas: prev.v4Checkpoints?.kapabilitas ?? false,
        gamepad: prev.v4Checkpoints?.gamepad ?? false,
        rekam: prev.v4Checkpoints?.rekam ?? false,
        multiplayer: true
      },
      statusBanner: `Mode Lokal 2P (${mode.toUpperCase()}) aktif — 1 perangkat tanpa server!`
    }));
    SoundEngine.startTracker(1);
  }, []);

  const setRecordedClip = useCallback((clip: AppUiState['recordedClip']) => {
    setState((prev) => {
      if (prev.recordedClip?.url && prev.recordedClip.url !== clip?.url) {
        try {
          URL.revokeObjectURL(prev.recordedClip.url);
        } catch {
          // ignore
        }
      }
      return {
        ...prev,
        recordedClip: clip ?? null,
        v4Checkpoints: {
          validasi: prev.v4Checkpoints?.validasi ?? true,
          keamanan: prev.v4Checkpoints?.keamanan ?? false,
          snapshot: prev.v4Checkpoints?.snapshot ?? true,
          kapabilitas: prev.v4Checkpoints?.kapabilitas ?? false,
          gamepad: prev.v4Checkpoints?.gamepad ?? false,
          rekam: Boolean(clip) || Boolean(prev.v4Checkpoints?.rekam),
          multiplayer: prev.v4Checkpoints?.multiplayer ?? false
        }
      };
    });
  }, []);

  const markV4Checkpoint = useCallback((key: V4CheckpointKey, value = true) => {
    setState((prev) => {
      if (prev.v4Checkpoints?.[key] === value) return prev;
      return {
        ...prev,
        v4Checkpoints: {
          validasi: prev.v4Checkpoints?.validasi ?? true,
          keamanan: prev.v4Checkpoints?.keamanan ?? false,
          snapshot: prev.v4Checkpoints?.snapshot ?? true,
          kapabilitas: prev.v4Checkpoints?.kapabilitas ?? false,
          gamepad: prev.v4Checkpoints?.gamepad ?? false,
          rekam: prev.v4Checkpoints?.rekam ?? false,
          multiplayer: prev.v4Checkpoints?.multiplayer ?? false,
          [key]: value
        }
      };
    });
  }, []);

  const executeLocalMcpTool = useCallback((toolId: string) => {
    const cur = stateRef.current;
    let logLine: string;
    if (toolId === 'list_tools') {
      logLine = `[MCP] 16 active local tools: ${LOCAL_MCP_TOOLS.map((t) => t.name).join(', ')}`;
    } else if (toolId === 'validate_game') {
      const report = QolbuCore.runQolbu8StageAudit(cur.hud.drawCalls, cur.hud.heapMb);
      logLine = `[MCP] Qolbu 8-Stage Audit: passed=${report.allPassed} (${report.fuzzBlockedCount}/${report.fuzzEventsTested} fuzz blocked)`;
    } else if (toolId === 'spawn_entity') {
      const added: SceneEntityNode = {
        id: `ent_mcp_${Date.now() % 999}`,
        name: 'MCP Slime',
        kind: 'enemy',
        parentId: null,
        children: [],
        x: 200,
        y: 120,
        localX: 0,
        localY: 0,
        scaleX: 1,
        scaleY: 1,
        localScaleX: 1,
        localScaleY: 1,
        rotationDeg: 0,
        localRotationDeg: 0,
        visible: true,
        physics: { ...SceneHierarchy.PHYSICS_PRESETS.normal.config },
        collider: { kind: 'box', width: 36, height: 36, radius: 18, polygonPoints: [[-16, -16], [16, -16], [16, 16], [-16, 16]] }
      };
      setState((prev) => ({ ...prev, sceneEntities: [...prev.sceneEntities, added] }));
      logLine = '[MCP] Spawned MCP Slime into Scene Hierarchy.';
    } else if (toolId === 'play_ai') {
      setState((prev) => ({ ...prev, studioTab: 'arena', forcedArenaMode: 'solo' }));
      logLine = '[MCP] Launched Qolbu Arena in Solo AI mode.';
    } else if (toolId === 'co_play_ai') {
      setState((prev) => ({ ...prev, studioTab: 'arena', forcedArenaMode: 'coplay' }));
      logLine = '[MCP] Launched Qolbu Arena in Co-Play mode.';
    } else if (toolId === 'vs_ai') {
      setState((prev) => ({ ...prev, studioTab: 'arena', forcedArenaMode: 'vs' }));
      logLine = '[MCP] Launched Qolbu Arena in VS Boss Kala mode.';
    } else if (toolId === 'export_game') {
      setState((prev) => ({ ...prev, studioTab: 'export' }));
      logLine = '[MCP] Switched to Export & APK Build Pack tab.';
    } else {
      logLine = `[MCP] Executed tool '${toolId}' on local bridge.`;
    }
    setState((prev) => ({ ...prev, mcpLogs: [logLine, ...prev.mcpLogs].slice(0, 14) }));
  }, []);

  const playWizardGame = useCallback((spec: WizardGameSpec) => {
    const forced = spec.aiMode === 'Sendiri' ? 'solo' : spec.aiMode === 'Lawan' ? 'vs' : 'coplay';
    setState((prev) => ({
      ...prev,
      shellState: 'STUDIO',
      studioTab: 'arena',
      activeArenaSpec: spec,
      forcedArenaMode: forced
    }));
  }, []);

  const loadGitHubLiveSearch = useCallback(
    async (query: string, cat: GitHubRepoCategory): Promise<GitHubSearchResponse> => {
      return GitHubConnectors.searchGitHubReposWithFallback(query, cat);
    },
    []
  );

  const exportFile = useCallback(
    (filename: string, content: string | Uint8Array, mimeType = 'application/octet-stream') => {
      try {
        const blobPart: BlobPart =
          typeof content === 'string' ? content : (content.slice().buffer as ArrayBuffer);
        const blob = new Blob([blobPart], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showBanner(`Saved ${filename}`);
      } catch (err) {
        showBanner(`Export failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [showBanner]
  );

  const copyText = useCallback(
    (label: string, text: string) => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(text)
          .then(() => showBanner(`Copied ${label}`))
          .catch(() => showBanner(`Copy failed for ${label}`));
      } else {
        showBanner(`Clipboard unavailable (${label})`);
      }
    },
    [showBanner]
  );

  const selectRacingVehicleClass = useCallback((vehicleClass: RacingVehicleClass) => {
    const cur = stateRef.current;
    const baseGarage = cur.racingGarage ?? StorageRepository.loadRacingGarage();
    const spec = VEHICLE_CLASS_SPECS[vehicleClass];
    const nextGarage = sanitizeGarageLoadout({
      ...baseGarage,
      vehicleClass,
      handling: spec.defaultHandling
    });
    StorageRepository.saveRacingGarage(nextGarage);
    const nextContract: RacingContract | null = cur.activeRacingContract
      ? { ...cur.activeRacingContract, vehicleClass, handling: nextGarage.handling }
      : null;
    if (activeWorldRef.current.racingRuntime) {
      activeWorldRef.current.racingLoadout = nextGarage;
      activeWorldRef.current.racingRuntime.tuning = computeGarageTuning(nextGarage).afterTuning;
    }
    setState((prev) => ({
      ...prev,
      racingGarage: nextGarage,
      activeRacingContract: nextContract,
      statusBanner: `Kendaraan: ${spec.label} (Restart atau Lanjut untuk menerapkan kelas baru).`
    }));
  }, []);

  const setRacingHandlingAndEvent = useCallback(
    (patch: {
      handling?: RacingHandlingProfile;
      event?: RacingEventKind;
      camera?: RacingCameraProfile;
    }) => {
      const cur = stateRef.current;
      const baseGarage = cur.racingGarage ?? StorageRepository.loadRacingGarage();
      const nextGarage = sanitizeGarageLoadout({ ...baseGarage, ...patch });
      StorageRepository.saveRacingGarage(nextGarage);
      const nextContract: RacingContract | null = cur.activeRacingContract
        ? {
            ...cur.activeRacingContract,
            handling: nextGarage.handling,
            event: nextGarage.event,
            camera: nextGarage.camera
          }
        : null;
      if (activeWorldRef.current.racingRuntime) {
        activeWorldRef.current.racingLoadout = nextGarage;
        if (patch.camera) activeWorldRef.current.racingRuntime.camera = patch.camera;
      }
      setState((prev) => ({
        ...prev,
        racingGarage: nextGarage,
        activeRacingContract: nextContract,
        hud: GameSimulation.toHudSnapshot(
          activeWorldRef.current,
          prev.deviceProfile.targetFps,
          prev.deviceProfile.dynamicScale,
          prev.aiMode
        )
      }));
    },
    []
  );

  const selectRacingCosmetic = useCallback((patch: { paintId?: string; liveryId?: string }) => {
    const cur = stateRef.current;
    const baseGarage = cur.racingGarage ?? StorageRepository.loadRacingGarage();
    const nextGarage = sanitizeGarageLoadout({ ...baseGarage, ...patch });
    StorageRepository.saveRacingGarage(nextGarage);
    if (activeWorldRef.current) {
      activeWorldRef.current.racingLoadout = nextGarage;
    }
    setState((prev) => ({
      ...prev,
      racingGarage: nextGarage,
      statusBanner: 'Tampilan kosmetik diperbarui (0 perubahan stat fisik).'
    }));
  }, []);

  const purchaseRacingUpgrade = useCallback(
    (partId: string): { ok: boolean; reason?: string } => {
      const cur = stateRef.current;
      const baseGarage = cur.racingGarage ?? StorageRepository.loadRacingGarage();
      const career = cur.racingCareer ?? createDefaultRacingCareer();
      const res = validateUpgradePurchase({
        partId,
        loadout: baseGarage,
        credits: career.credits
      });
      if (!res.ok) {
        if (res.reason) showBanner(res.reason);
        return { ok: false, reason: res.reason };
      }
      const nextCareer: RacingCareerRecord = {
        ...career,
        credits: res.nextCredits
      };
      StorageRepository.saveRacingGarage(res.nextLoadout);
      StorageRepository.saveRacingCareer(nextCareer);
      if (activeWorldRef.current.racingRuntime && res.tuningPreview) {
        activeWorldRef.current.racingLoadout = res.nextLoadout;
        activeWorldRef.current.racingRuntime.tuning = res.tuningPreview.afterTuning;
      }
      setState((prev) => ({
        ...prev,
        racingGarage: res.nextLoadout,
        racingCareer: nextCareer,
        statusBanner: `${res.part?.name ?? 'Upgrade'} terpasang! Sisa kredit: ${res.nextCredits}`
      }));
      return { ok: true };
    },
    [showBanner]
  );

  const cycleRacingCamera = useCallback((): RacingCameraProfile => {
    const order: RacingCameraProfile[] = ['chase', 'hood', 'cockpit', 'replay'];
    const cur = stateRef.current;
    const currentCam =
      activeWorldRef.current.racingRuntime?.camera ??
      cur.racingGarage?.camera ??
      'chase';
    const nextCam = order[(order.indexOf(currentCam) + 1) % order.length];
    setRacingHandlingAndEvent({ camera: nextCam });
    return nextCam;
  }, [setRacingHandlingAndEvent]);

  return (
    <EngineStoreContext.Provider
      value={{
        state,
        lastForgeBundle,
        snapshotHistory,
        lastProjectDiffs,
        runtimeCaps,
        activeWorldRef,
        assetManagerRef,
        showBanner,
        clearBanner,
        openStudioTab,
        backToLanding,
        openTitleStage,
        startOrRestartLevel,
        launchBlueprint,
        forgeInstaplayPrompt,
        refineActiveGame,
        rollbackLastEdit,
        getSharePayload,
        getShareableGameUrl,
        shareActiveGame,
        pauseGame,
        resumeGame,
        syncWorldEventsAndHud,
        triggerPotion,
        chooseVnOption,
        saveProgress,
        loadProgress,
        importSaveJson,
        deleteSaveSlot,
        addBonusCoinsPotions,
        setDeviceTier,
        updateSettings,
        updateEditorConfig,
        resetEditorConfig,
        executeLocalMcpTool,
        playWizardGame,
        loadGitHubLiveSearch,
        exportFile,
        copyText,
        v4SpecDraft,
        v4Validation,
        v4Snapshots,
        v4SnapshotStats,
        capabilityReport,
        updateV4SpecDraft,
        applyV4PipelineSpec,
        autoFixV4Spec,
        optimizeV4QaBudget,
        commitV4Snapshot,
        undoV4Snapshot,
        redoV4Snapshot,
        rollbackV4Snapshot,
        clearV4Snapshots,
        acceptQuarantinedProject,
        applyCapabilityRecommendations,
        startLocal2PGame,
        setRecordedClip,
        markV4Checkpoint,
        selectRacingVehicleClass,
        setRacingHandlingAndEvent,
        selectRacingCosmetic,
        purchaseRacingUpgrade,
        cycleRacingCamera
      }}
    >
      {children}
    </EngineStoreContext.Provider>
  );
};

export function useEngineStore(): EngineStoreContextValue {
  const ctx = useContext(EngineStoreContext);
  if (!ctx) throw new Error('useEngineStore must be used inside EngineStoreProvider');
  return ctx;
}
