import React from 'react';
import { Gamepad2, Home, Layers, Play, Share2, Sliders, Users } from 'lucide-react';
import { I18n } from '../engine/i18n';
import { SoundEngine } from '../engine/soundEngine';
import { STUDIO_TABS, StudioTab } from '../engine/types';
import { useEngineStore } from '../state/useEngineStore';
import { ActionButton, FilterChip } from './ui/Primitives';
import { MungilV4Panel } from './MungilV4Panel';
import { StudioEditorTab } from './tabs/StudioEditorTab';
import { StudioPlayTab } from './tabs/StudioPlayTab';
import { StudioSceneEditorTab } from './tabs/StudioSceneEditorTab';
import { StudioAgentTab } from './tabs/StudioAgentTab';
import { StudioArenaAiTab } from './tabs/StudioArenaAiTab';
import { StudioAssetsTab } from './tabs/StudioAssetsTab';
import { StudioGeneratorsTab } from './tabs/StudioGeneratorsTab';
import { StudioControlsTab } from './tabs/StudioControlsTab';
import { StudioArtTab } from './tabs/StudioArtTab';
import { StudioLabTab } from './tabs/StudioLabTab';
import { StudioSkillsTab } from './tabs/StudioSkillsTab';
import { StudioServicesTab } from './tabs/StudioServicesTab';
import { StudioExportTab } from './tabs/StudioExportTab';

export const StudioWorkspaceScreen: React.FC<{
  onRequestImportSave: () => void;
}> = ({ onRequestImportSave }) => {
  const { state, backToLanding, openStudioTab, openTitleStage, startOrRestartLevel } = useEngineStore();
  const tr = I18n.t(state.lang);

  const tabLabels: Record<StudioTab, string> = {
    editor: tr.tabs.editor,
    play: tr.tabs.play,
    scene: tr.tabs.scene,
    agent: tr.tabs.agent,
    arena: tr.tabs.arena,
    assets: tr.tabs.assets,
    generators: tr.tabs.generators,
    controls: tr.tabs.controls,
    art: tr.tabs.art,
    lab: tr.tabs.lab,
    skills: tr.tabs.skills,
    services: tr.tabs.services,
    export: tr.tabs.export
  };

  return (
    <div className="flex min-h-screen flex-col" style={{ backgroundColor: 'var(--me-bg)', color: 'var(--me-text)' }}>
      {/* Compact Sticky Studio Header (<15% mobile viewport height) */}
      <header
        className="sticky top-0 z-20 border-b"
        style={{
          backgroundColor: 'var(--me-surface)',
          borderColor: 'var(--me-border)'
        }}
      >
        <div className="mx-auto flex h-13 max-w-6xl items-center justify-between gap-2 px-3">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-label="Back to Home"
              onClick={backToLanding}
              className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--me-surface-variant)',
                borderColor: 'var(--me-border)',
                color: 'var(--me-text)'
              }}
            >
              <Home className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="font-display truncate text-sm font-bold sm:text-base">{state.gameName}</div>
              <div className="tabular-nums truncate text-[11px] font-medium" style={{ color: 'var(--me-text-muted)' }}>
                Studio · {state.deviceProfile.activeTier.toUpperCase()} · Lv.{state.activeLevel}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <ActionButton variant="outline" onClick={openTitleStage} className="min-h-11 whitespace-nowrap px-3">
              Title
            </ActionButton>
            <ActionButton
              onClick={() => startOrRestartLevel(state.activeLevel)}
              className="min-h-11 whitespace-nowrap px-3"
            >
              <Play className="h-4 w-4 shrink-0 fill-current" />
              <span className="hidden sm:inline">{tr.playGame}</span>
              <span className="sm:hidden">Play</span>
            </ActionButton>
          </div>
        </div>

        <nav className="no-scrollbar mx-auto flex max-w-6xl gap-1.5 overflow-x-auto px-3 pb-2">
          {STUDIO_TABS.map((tab) => (
            <FilterChip
              key={tab}
              selected={state.studioTab === tab}
              onClick={() => openStudioTab(tab)}
              className="shrink-0 whitespace-nowrap"
            >
              {tabLabels[tab] ?? tab.toUpperCase()}
            </FilterChip>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 py-4 pb-[calc(110px+env(safe-area-inset-bottom))] md:pb-8">
        <MungilV4Panel />
        {state.studioTab === 'editor' && <StudioEditorTab />}
        {state.studioTab === 'play' && <StudioPlayTab />}
        {state.studioTab === 'scene' && <StudioSceneEditorTab />}
        {state.studioTab === 'agent' && <StudioAgentTab />}
        {state.studioTab === 'arena' && <StudioArenaAiTab />}
        {state.studioTab === 'assets' && <StudioAssetsTab />}
        {state.studioTab === 'generators' && <StudioGeneratorsTab />}
        {state.studioTab === 'controls' && <StudioControlsTab />}
        {state.studioTab === 'art' && <StudioArtTab />}
        {state.studioTab === 'lab' && <StudioLabTab />}
        {state.studioTab === 'skills' && <StudioSkillsTab />}
        {state.studioTab === 'services' && <StudioServicesTab onRequestImportSave={onRequestImportSave} />}
        {state.studioTab === 'export' && <StudioExportTab />}
      </main>

      {/* Ergonomic Mobile Thumb-Zone Bottom Dock for Studio */}
      <nav
        aria-label="Studio Mobile Dock"
        className="fixed inset-x-0 bottom-0 z-30 grid h-14 grid-cols-5 border-t md:hidden"
        style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-border)' }}
      >
        {(
          [
            { id: 'editor', label: '13 Editor', icon: Sliders },
            { id: 'play', label: 'Genre', icon: Gamepad2 },
            { id: 'scene', label: 'Scene', icon: Layers },
            { id: 'arena', label: 'Arena', icon: Users },
            { id: 'export', label: 'Export', icon: Share2 }
          ] as { id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
        ).map((item) => {
          const Icon = item.icon;
          const active = state.studioTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                SoundEngine.playSfx('ui_tab');
                openStudioTab(item.id);
              }}
              className="flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors"
              style={{ color: active ? 'var(--me-primary)' : 'var(--me-text-muted)' }}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
