import type { RefObject } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Hand,
  Layers,
  Sliders,
  X,
} from 'lucide-react';
import type { CameraConnectionState } from '../../camera/CameraTypes';
import type { UseCameraResult } from '../../camera/useCamera';
import type { AdvancedEffectsConfig } from '../../gestures/GestureEffectsConfig';
import type {
  GestureProfileId,
  GestureProfileMappings,
} from '../../gestures/GestureProfileTypes';
import type {
  GestureConfig,
  GestureTelemetry,
} from '../../gestures/GestureTypes';
import type { ParticleEffectsBridge } from '../../gestures/useGestureControl';
import type { SavedVisualPreset } from '../../presets/VisualPresetsStore';
import type {
  EngineStatus,
  ParticleColorMode,
  ParticlePreset,
  ParticleSettingsConfig,
  PresetId,
  StudioSectionId,
} from '../../types/studio';
import type { UseHandTrackingResult } from '../../vision/useHandTracking';
import { CameraPanel } from '../camera/CameraPanel';
import { ParticleSettings } from '../controls/ParticleSettings';
import { GesturePanel } from '../gestures/GesturePanel';
import { PresetGallery } from '../presets/PresetGallery';

interface SidebarProps {
  activeSection: StudioSectionId;
  onSelectSection: (section: StudioSectionId) => void;
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
  isMobileDrawerOpen: boolean;
  onSetMobileDrawerOpen: (open: boolean) => void;
  selectedPreset: ParticlePreset;
  onSelectPreset: (id: PresetId) => void;
  visualPresets: readonly SavedVisualPreset[];
  previewingPresetId: string | null;
  onSaveCurrentVisualPreset: (name: string) => void;
  onApplyVisualPreset: (preset: SavedVisualPreset) => void;
  onPreviewVisualPreset: (preset: SavedVisualPreset) => void;
  onCancelVisualPreview: () => void;
  onRenameVisualPreset: (id: string, name: string) => void;
  onDuplicateVisualPreset: (id: string) => void;
  onDeleteVisualPreset: (id: string) => void;
  onRestoreDefaultVisualPresets: () => void;
  settings: ParticleSettingsConfig;
  onUpdateSetting: <K extends keyof ParticleSettingsConfig>(
    key: K,
    value: ParticleSettingsConfig[K],
  ) => void;
  onUpdateColors: (next: {
    particleColor: string;
    particlePalette: string[];
    colorMode: ParticleColorMode;
  }) => void;
  gestureConfig: GestureConfig;
  onUpdateGestureConfig: (partial: Partial<GestureConfig>) => void;
  effectsConfig: AdvancedEffectsConfig;
  onUpdateEffectsConfig: (partial: Partial<AdvancedEffectsConfig>) => void;
  activeProfileId: GestureProfileId;
  activeProfileMappings: GestureProfileMappings;
  onSelectProfile: (profileId: GestureProfileId) => void;
  onUpdateCustomMapping: <K extends keyof GestureProfileMappings>(
    gestureKey: K,
    action: GestureProfileMappings[K],
  ) => void;
  onResetProfile: () => void;
  isCalibrationEnabled: boolean;
  onOpenCalibration: () => void;
  gestureTelemetry: GestureTelemetry;
  cameraState: CameraConnectionState;
  detectedHands: number;
  engineStatus: EngineStatus;
  particleBridge: ParticleEffectsBridge;
  onResetSettings: () => void;
  camera: UseCameraResult;
  handTracking: UseHandTrackingResult;
  overlayCanvasRef: RefObject<HTMLCanvasElement | null>;
}

interface NavTabItem {
  id: StudioSectionId;
  label: string;
}

const NAV_TABS: readonly NavTabItem[] = [
  { id: 'presets', label: 'Presets' },
  { id: 'settings', label: 'Controls' },
  { id: 'camera', label: 'Camera' },
  { id: 'gestures', label: 'Gestures' },
];

function renderTabIcon(id: StudioSectionId) {
  switch (id) {
    case 'presets':
      return <Layers size={17} strokeWidth={1.85} />;
    case 'settings':
      return <Sliders size={17} strokeWidth={1.85} />;
    case 'camera':
      return <Camera size={17} strokeWidth={1.85} />;
    case 'gestures':
      return <Hand size={17} strokeWidth={1.85} />;
  }
}

export function Sidebar({
  activeSection,
  onSelectSection,
  isCollapsed,
  onToggleCollapsed,
  isMobileDrawerOpen,
  onSetMobileDrawerOpen,
  selectedPreset,
  onSelectPreset,
  visualPresets,
  previewingPresetId,
  onSaveCurrentVisualPreset,
  onApplyVisualPreset,
  onPreviewVisualPreset,
  onCancelVisualPreview,
  onRenameVisualPreset,
  onDuplicateVisualPreset,
  onDeleteVisualPreset,
  onRestoreDefaultVisualPresets,
  settings,
  onUpdateSetting,
  onUpdateColors,
  gestureConfig,
  onUpdateGestureConfig,
  effectsConfig,
  onUpdateEffectsConfig,
  activeProfileId,
  activeProfileMappings,
  onSelectProfile,
  onUpdateCustomMapping,
  onResetProfile,
  isCalibrationEnabled,
  onOpenCalibration,
  gestureTelemetry,
  cameraState,
  detectedHands,
  engineStatus,
  particleBridge,
  onResetSettings,
  camera,
  handTracking,
  overlayCanvasRef,
}: SidebarProps) {
  const activePanelContent = (() => {
    switch (activeSection) {
      case 'presets':
        return (
          <PresetGallery
            selectedPreset={selectedPreset}
            onSelectPreset={onSelectPreset}
            visualPresets={visualPresets}
            previewingPresetId={previewingPresetId}
            onSaveCurrentPreset={onSaveCurrentVisualPreset}
            onApplyVisualPreset={onApplyVisualPreset}
            onPreviewVisualPreset={onPreviewVisualPreset}
            onCancelPreview={onCancelVisualPreview}
            onRenameVisualPreset={onRenameVisualPreset}
            onDuplicateVisualPreset={onDuplicateVisualPreset}
            onDeleteVisualPreset={onDeleteVisualPreset}
            onRestoreDefaultVisualPresets={onRestoreDefaultVisualPresets}
          />
        );
      case 'settings':
        return (
          <ParticleSettings
            settings={settings}
            onUpdateSetting={onUpdateSetting}
            onUpdateColors={onUpdateColors}
            gestureConfig={gestureConfig}
            onUpdateGestureConfig={onUpdateGestureConfig}
            effectsConfig={effectsConfig}
            onUpdateEffectsConfig={onUpdateEffectsConfig}
            onReset={onResetSettings}
          />
        );
      case 'camera':
        return (
          <CameraPanel
            camera={camera}
            handTracking={handTracking}
            overlayCanvasRef={overlayCanvasRef}
          />
        );
      case 'gestures':
        return (
          <GesturePanel
            telemetry={gestureTelemetry}
            gestureConfig={gestureConfig}
            handTrackingStatus={handTracking.telemetry.status}
            cameraState={cameraState}
            detectedHands={detectedHands}
            engineStatus={engineStatus}
            particleBridge={particleBridge}
            activeProfileId={activeProfileId}
            activeProfileMappings={activeProfileMappings}
            onUpdateGestureConfig={onUpdateGestureConfig}
            onSelectProfile={onSelectProfile}
            onUpdateCustomMapping={onUpdateCustomMapping}
            onResetProfile={onResetProfile}
            isCalibrationEnabled={isCalibrationEnabled}
            onOpenCalibration={onOpenCalibration}
          />
        );
    }
  })();

  const handleMobileTabPress = (section: StudioSectionId) => {
    if (isMobileDrawerOpen && activeSection === section) {
      onSetMobileDrawerOpen(false);
      return;
    }
    onSelectSection(section);
    onSetMobileDrawerOpen(true);
  };

  return (
    <>
      {/* Desktop & Tablet Docked Sidebar */}
      <aside
        className={`studio-sidebar ${
          isCollapsed ? 'studio-sidebar--collapsed' : ''
        }`}
        aria-label="Studio controls sidebar"
      >
        <nav className="sidebar-nav" aria-label="Studio sections">
          {NAV_TABS.map((tab) => {
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`sidebar-tab ${isActive ? 'sidebar-tab--active' : ''}`}
                onClick={() => {
                  onSelectSection(tab.id);
                  if (isCollapsed) {
                    onToggleCollapsed();
                  }
                }}
                aria-current={isActive ? 'page' : undefined}
                title={tab.label}
              >
                {renderTabIcon(tab.id)}
                <span className="sidebar-tab-label">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {!isCollapsed ? (
          <div className="sidebar-body">{activePanelContent}</div>
        ) : null}

        <div className="sidebar-footer-toggle">
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={onToggleCollapsed}
            aria-label={
              isCollapsed ? 'Expand studio sidebar' : 'Collapse studio sidebar'
            }
            aria-expanded={!isCollapsed}
          >
            {isCollapsed ? (
              <ChevronLeft size={16} aria-hidden="true" />
            ) : (
              <>
                <ChevronRight size={16} aria-hidden="true" />
                <span>Collapse Inspector</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Collapsible Bottom Sheet */}
      {isMobileDrawerOpen ? (
        <>
          <div
            className="mobile-sheet-overlay"
            aria-hidden="true"
            onClick={() => onSetMobileDrawerOpen(false)}
          />
          <section
            className="mobile-sheet"
            role="dialog"
            aria-modal="false"
            aria-label={`${activeSection} controls panel`}
          >
            <div className="mobile-sheet-bar">
              <span className="phase-badge phase-badge--ready">
                {NAV_TABS.find((tab) => tab.id === activeSection)?.label}
              </span>
              <span className="mobile-sheet-handle" aria-hidden="true" />
              <button
                type="button"
                className="icon-btn"
                onClick={() => onSetMobileDrawerOpen(false)}
                aria-label="Collapse controls panel"
                style={{ minWidth: 34, height: 34 }}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="mobile-sheet-content">{activePanelContent}</div>
          </section>
        </>
      ) : null}

      {/* Mobile Bottom Dock */}
      <nav
        className="mobile-controls-dock"
        aria-label="Mobile studio controls navigation"
      >
        {NAV_TABS.map((tab) => {
          const isActive = isMobileDrawerOpen && activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`mobile-dock-btn ${
                isActive ? 'mobile-dock-btn--active' : ''
              }`}
              onClick={() => handleMobileTabPress(tab.id)}
              aria-expanded={isActive}
            >
              {renderTabIcon(tab.id)}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
