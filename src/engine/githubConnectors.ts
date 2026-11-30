import {
  GITHUB_REPO_CATEGORIES,
  GitHubRepoCategory,
  GitHubRepoPlugin
} from './types';

export interface GitHubSearchResponse {
  results: GitHubRepoPlugin[];
  mode: string;
  note: string;
}

export const CURATED_GITHUB_PLUGINS: GitHubRepoPlugin[] = [
  { id: 'gh_42_cub3d', repo: 'mungil/dda-raycast', techTitle: 'Mungil 16x16 DDA Raycast Core', url: '', category: 'fake_3d_raycast', license: 'MIT', starsLabel: 'Core-L4', dnaPattern: '16x16 grid DDA raycast, textured wall slicing, yaw-only Camera C.', supportedPerspectives: ['fake_3d_raycast', 'first_person'], recommendedHybridMode: 'raycast_pseudo3d', recommendedCamera: 'fps_raycast', maxDrawCallsBudget: 28, maxTrisBudget: 1200 },
  { id: 'gh_wolfenstein_ray', repo: 'mungil/column-fog', techTitle: 'Mungil Depth-Fog Raycast Pass', url: '', category: 'fake_3d_raycast', license: 'MIT', starsLabel: 'Core-L4', dnaPattern: 'Vertical column DDA traversal with depth darkening fog.', supportedPerspectives: ['fake_3d_raycast', 'first_person'], recommendedHybridMode: 'raycast_pseudo3d', recommendedCamera: 'fps_raycast', maxDrawCallsBudget: 26, maxTrisBudget: 1000 },
  { id: 'gh_tinyraycaster', repo: 'mungil/zbuffer-billboard', techTitle: 'Mungil Billboard Z-Buffer Sort', url: '', category: 'fake_3d_raycast', license: 'MIT', starsLabel: 'Core-L4', dnaPattern: 'Minimalist software raycaster & billboard Z-buffer sprite sorting.', supportedPerspectives: ['fake_3d_raycast', 'first_person', 'pseudo_3d_zstack'], recommendedHybridMode: 'raycast_pseudo3d', recommendedCamera: 'fps_raycast', maxDrawCallsBudget: 24, maxTrisBudget: 800 },
  { id: 'gh_awk_raycaster', repo: 'mungil/lut-dda', techTitle: 'Mungil Integer LUT Trig DDA', url: '', category: 'fake_3d_raycast', license: 'MIT', starsLabel: 'Eco-CPU', dnaPattern: 'Zero-dependency integer DDA stepping with tiny LUT trig tables.', supportedPerspectives: ['fake_3d_raycast', 'first_person'], recommendedHybridMode: 'raycast_pseudo3d', recommendedCamera: 'fps_raycast', maxDrawCallsBudget: 18, maxTrisBudget: 400 },
  { id: 'gh_fake_racer', repo: 'mungil/mode7-racer', techTitle: 'Mungil Horizon Curve Road', url: '', category: 'mode7_voxel', license: 'MIT', starsLabel: 'Mode-7', dnaPattern: 'Segment road curve projection + depth-scaled roadside sprites.', supportedPerspectives: ['third_person', '2_5d_parallax'], recommendedHybridMode: 'mode7_voxel', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 20, maxTrisBudget: 2400 },
  { id: 'gh_mode7_floorcast', repo: 'mungil/scanline-floor', techTitle: 'Mungil Scanline Floor Perspective', url: '', category: 'mode7_voxel', license: 'MIT', starsLabel: 'Mode-7', dnaPattern: 'Scanline perspective floor casting with zero-WebGL CPU pixel strips.', supportedPerspectives: ['2_5d_parallax', 'third_person'], recommendedHybridMode: 'mode7_voxel', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 16, maxTrisBudget: 1600 },
  { id: 'gh_wurfel_engine', repo: 'mungil/voxel-heightmap', techTitle: 'Mungil Voxel Heightmap Terrain', url: '', category: 'mode7_voxel', license: 'Apache-2.0', starsLabel: 'Voxel-2.5D', dnaPattern: 'Heightmap terrain ray-marching & isometric voxel layer stamping.', supportedPerspectives: ['pseudo_3d_zstack', 'isometric', '2_5d_parallax'], recommendedHybridMode: 'mode7_voxel', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 24, maxTrisBudget: 6400 },
  { id: 'gh_trafficcone', repo: 'mungil/iso-painter', techTitle: 'Mungil Isometric Diamond Sorter', url: '', category: 'isometric_2_5d', license: 'MIT', starsLabel: 'Iso-2.5D', dnaPattern: 'Lightweight isometric tile picking, painter sort & extruded prisms.', supportedPerspectives: ['isometric', 'hexagonal', 'top_down'], recommendedHybridMode: 'isometric_painter', recommendedCamera: 'iso_fixed', maxDrawCallsBudget: 20, maxTrisBudget: 4200 },
  { id: 'gh_pixscape', repo: 'mungil/sprite-stack-25d', techTitle: 'Mungil Layered 2.5D Stack', url: '', category: 'isometric_2_5d', license: 'MIT', starsLabel: '2.5D-Canvas', dnaPattern: '2.5D layered sprite stacking, depth sorting & soft contact shadows.', supportedPerspectives: ['pseudo_3d_zstack', 'isometric', '2_5d_parallax'], recommendedHybridMode: 'hybrid_2_5d_billboard', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 22, maxTrisBudget: 3600 },
  { id: 'gh_detonator', repo: 'mungil/scene-graph', techTitle: 'Mungil Scene Graph Container', url: '', category: 'isometric_2_5d', license: 'MIT', starsLabel: 'KeepWorld', dnaPattern: '2D/2.5D scene graph hierarchy, container transforms & fixed-step physics.', supportedPerspectives: ['2d_side_h', '2d_side_v', 'top_down', '2_5d_parallax'], recommendedHybridMode: 'hybrid_2_5d_billboard', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 26, maxTrisBudget: 8000 },
  { id: 'gh_rbfx', repo: 'mungil/forward-lod', techTitle: 'Mungil Forward 3-LOD Pipeline', url: '', category: 'isometric_2_5d', license: 'MIT', starsLabel: 'LOD-3x', dnaPattern: 'Forward mobile 1-shader pipeline, LOD groups, and node scene serialization.', supportedPerspectives: ['third_person', 'isometric', 'first_person'], recommendedHybridMode: 'real_3d_lowpoly', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 32, maxTrisBudget: 24000 },
  { id: 'gh_pixalo', repo: 'mungil/touch-2d-loop', techTitle: 'Mungil Mobile Touch 2D Loop', url: '', category: 'web_mobile_lightweight', license: 'MIT', starsLabel: 'Touch-2D', dnaPattern: 'Zero-bloat 2D loop with responsive mobile touch controls.', supportedPerspectives: ['2d_side_h', '2d_side_v', 'top_down'], recommendedHybridMode: 'hybrid_2_5d_billboard', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 18, maxTrisBudget: 2000 },
  { id: 'gh_melonjs', repo: 'mungil/tilemap-cull', techTitle: 'Mungil Frustum Tilemap Culler', url: '', category: 'web_mobile_lightweight', license: 'MIT', starsLabel: 'Pool-Opt', dnaPattern: 'Tilemap culling, object pooling & mobile viewport scaling.', supportedPerspectives: ['2d_side_h', 'isometric', 'top_down'], recommendedHybridMode: 'isometric_painter', recommendedCamera: 'iso_fixed', maxDrawCallsBudget: 24, maxTrisBudget: 3500 },
  { id: 'gh_axmol', repo: 'mungil/auto-batch-a70', techTitle: 'Mungil A70 Auto-Batch Kernel', url: '', category: 'web_mobile_lightweight', license: 'MIT', starsLabel: 'A70-Eco', dnaPattern: 'Auto-batching draw calls <35, 1024x1024 atlas packing, mobile ARM64 ready.', supportedPerspectives: ['2d_side_h', '2_5d_parallax', 'pseudo_3d_zstack'], recommendedHybridMode: 'hybrid_2_5d_billboard', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 22, maxTrisBudget: 16000 },
  { id: 'gh_skylicht', repo: 'mungil/mobile-cull-fog', techTitle: 'Mungil 35m Frustum & Fog', url: '', category: 'web_mobile_lightweight', license: 'MIT', starsLabel: 'Eco-3D', dnaPattern: 'Mobile-first forward rendering, frustum culling, 3-level LOD & fog.', supportedPerspectives: ['third_person', 'isometric', 'first_person'], recommendedHybridMode: 'real_3d_lowpoly', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 30, maxTrisBudget: 44000 },
  { id: 'gh_defold', repo: 'mungil/zero-gc-proxy', techTitle: 'Mungil Zero-GC Asset Proxy', url: '', category: 'web_mobile_lightweight', license: 'MIT', starsLabel: 'Zero-GC', dnaPattern: 'Ultra-compact binary runtime, 0-GC collection proxies & rig animation.', supportedPerspectives: ['2d_side_h', '2_5d_parallax', 'isometric', 'third_person'], recommendedHybridMode: 'hybrid_2_5d_billboard', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 18, maxTrisBudget: 18000 },
  { id: 'gh_tripo_sr', repo: 'mungil/loft-3d-mesh', techTitle: 'Mungil Silhouette Loft 3D Mesh', url: '', category: '3d_mesh_generators', license: 'MIT', starsLabel: '<=800 tri', dnaPattern: 'Image/Text-to-3D silhouette lofting, decimated <=800 tri character & glTF export.', supportedPerspectives: ['pseudo_3d_zstack', 'third_person', 'isometric'], recommendedHybridMode: 'real_3d_lowpoly', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 14, maxTrisBudget: 800 },
  { id: 'gh_meshy_lowpoly', repo: 'mungil/gltf-lod-pack', techTitle: 'Mungil Low-Poly OBJ & glTF Pack', url: '', category: '3d_mesh_generators', license: 'MIT', starsLabel: 'glTF-2.0', dnaPattern: 'Low-poly primitive/lathe composition + 3-tier LOD decimation & OBJ/glTF pack.', supportedPerspectives: ['pseudo_3d_zstack', 'third_person', 'isometric'], recommendedHybridMode: 'real_3d_lowpoly', recommendedCamera: 'iso_fixed', maxDrawCallsBudget: 12, maxTrisBudget: 800 },
  { id: 'gh_zdog_stack', repo: 'mungil/capsule-3d-stack', techTitle: 'Mungil Pseudo-3D Capsule Rig', url: '', category: '3d_mesh_generators', license: 'MIT', starsLabel: 'Canvas-3D', dnaPattern: 'Round-cap pseudo-3D vector modeling on Canvas 2D with zero WebGL overhead.', supportedPerspectives: ['pseudo_3d_zstack', '2_5d_parallax'], recommendedHybridMode: 'hybrid_2_5d_billboard', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 12, maxTrisBudget: 200 },
  { id: 'gh_mcp_game_deck', repo: 'mungil/mcp-local-hub', techTitle: 'Mungil 16-Tool Offline MCP', url: '', category: 'ai_game_generators', license: 'MIT', starsLabel: 'MCP-Ready', dnaPattern: 'Prompt -> playable level blueprint, event rules, 16-bit bytecode & AI Co-Op driver.', supportedPerspectives: ['2d_side_h', 'isometric', 'hexagonal', 'top_down', 'third_person'], recommendedHybridMode: 'hybrid_2_5d_billboard', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 20, maxTrisBudget: 12000 },
  { id: 'gh_instaplay_gen', repo: 'mungil/one-prompt-forge', techTitle: 'Mungil 1-Prompt Complete Forge', url: '', category: 'ai_game_generators', license: 'Apache-2.0', starsLabel: 'AI-Forge', dnaPattern: 'Single-prompt genre fusion, 3-prefab A70 budget validator & instant playable launch.', supportedPerspectives: ['2_5d_parallax', 'isometric', 'first_person', 'third_person'], recommendedHybridMode: 'hybrid_2_5d_billboard', recommendedCamera: 'follow_3_4', maxDrawCallsBudget: 22, maxTrisBudget: 18000 }
];

export const GitHubConnectors = {
  CURATED_GITHUB_PLUGINS,

  filterCuratedGitHubPlugins(
    query: string,
    category: GitHubRepoCategory = 'all'
  ): GitHubRepoPlugin[] {
    const q = query.trim().toLowerCase();
    return CURATED_GITHUB_PLUGINS.filter((item) => {
      const catLabel = GITHUB_REPO_CATEGORIES.find((c) => c.id === item.category)?.label ?? '';
      const catMatch = category === 'all' || item.category === category;
      const qMatch =
        q === '' ||
        item.repo.toLowerCase().includes(q) ||
        item.dnaPattern.toLowerCase().includes(q) ||
        catLabel.toLowerCase().includes(q) ||
        item.supportedPerspectives.some((p) => p.toLowerCase().includes(q));
      return catMatch && qMatch;
    });
  },

  async searchGitHubReposWithFallback(
    query: string,
    category: GitHubRepoCategory = 'all'
  ): Promise<GitHubSearchResponse> {
    const localMatches = this.filterCuratedGitHubPlugins(query, category);
    const cleanQuery = query.trim() || 'lightweight game engine raycaster';
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2800);
    try {
      const encoded = encodeURIComponent(`${cleanQuery} in:name,description`);
      const res = await fetch(
        `https://api.github.com/search/repositories?q=${encoded}&sort=stars&order=desc&per_page=6`,
        {
          headers: { Accept: 'application/vnd.github+json' },
          signal: controller.signal
        }
      );
      window.clearTimeout(timer);
      if (!res.ok) {
        return {
          results: localMatches,
          mode: 'curated-offline',
          note: `Remote sync returned ${res.status} — using bundled Mungil architecture modules.`
        };
      }
      const root = (await res.json()) as {
        items?: {
          id?: number;
          full_name?: string;
          html_url?: string;
          stargazers_count?: number;
          description?: string;
        }[];
      };
      const items = root.items ?? [];
      const liveItems: GitHubRepoPlugin[] = items
        .filter((el) => el.id != null && el.full_name)
        .map((el) => {
          const id = el.id as number;
          const fullName = el.full_name as string;
          const desc = (el.description || 'Lightweight game repository pattern.').slice(0, 120);
          const stars = el.stargazers_count ?? 0;
          const lower = `${fullName} ${desc}`.toLowerCase();
          const cat: GitHubRepoCategory = lower.includes('raycast')
            ? 'fake_3d_raycast'
            : lower.includes('iso')
              ? 'isometric_2_5d'
              : lower.includes('3d') || lower.includes('mesh') || lower.includes('gltf')
                ? '3d_mesh_generators'
                : lower.includes('mcp') || lower.includes('ai')
                  ? 'ai_game_generators'
                  : 'web_mobile_lightweight';
          const starsLabel = stars >= 1000 ? `${(stars / 1000).toFixed(1)}k★` : `${stars}★`;
          return {
            id: `gh_live_${id}`,
            repo: fullName,
            url: el.html_url ?? '',
            category: cat,
            license: 'OSS',
            starsLabel,
            dnaPattern: desc,
            supportedPerspectives: ['2d_side_h', '2_5d_parallax', 'third_person'],
            recommendedHybridMode: cat === 'fake_3d_raycast' ? 'raycast_pseudo3d' : 'hybrid_2_5d_billboard',
            recommendedCamera: cat === 'fake_3d_raycast' ? 'fps_raycast' : 'follow_3_4',
            maxDrawCallsBudget: 24,
            maxTrisBudget: cat === '3d_mesh_generators' ? 800 : 12000,
            source: 'live-github'
          };
        });
      const seen = new Set(localMatches.map((m) => m.repo.toLowerCase()));
      const merged = [...localMatches, ...liveItems.filter((item) => !seen.has(item.repo.toLowerCase()))];
      return {
        results: merged.length > 0 ? merged : CURATED_GITHUB_PLUGINS.slice(0, 6),
        mode: liveItems.length > 0 ? 'live-sync' : 'curated-offline',
        note:
          liveItems.length > 0
            ? `Synced ${liveItems.length} community patterns + bundled Mungil modules.`
            : 'Loaded bundled Mungil modules.'
      };
    } catch {
      window.clearTimeout(timer);
      return {
        results: localMatches,
        mode: 'curated-offline',
        note: 'Offline / timeout fallback — loaded bundled Mungil architecture modules.'
      };
    }
  }
};
