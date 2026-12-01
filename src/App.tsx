import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCamera } from './camera/useCamera';
import { CalibrationModal } from './components/gestures/CalibrationModal';
import { Header } from './components/layout/Header';
import { SettingsModal } from './components/layout/SettingsModal';
import { Sidebar } from './components/layout/Sidebar';
import { StatusBar } from './components/layout/StatusBar';
import { OnboardingTutorial } from './components/onboarding/OnboardingTutorial';
import { WelcomeOverlay } from './components/onboarding/WelcomeOverlay';
import { ShortcutsModal } from './components/shortcuts/ShortcutsModal';
import { VisualizationStage } from './components/visualization/VisualizationStage';
import { INITIAL_RUNTIME_STATUS } from './constants/defaults';
import {
  clearGestureCalibration,
  loadGestureCalibration,
  saveGestureCalibration,
  type GestureCalibrationData,
} from './gestures/GestureCalibration';
import {
  useGestureControl,
  type ParticleEffectsBridge,
} from './gestures/useGestureControl';
import { useFullscreen } from './hooks/useFullscreen';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useParticleEngine } from './hooks/useParticleEngine';
import { useStudioState } from './hooks/useStudioState';
import {
  clearCustomVisualPresetsOnly,
  createCustomVisualPreset,
  deleteVisualPreset,
  duplicateVisualPreset,
  loadVisualPresetsState,
  renameVisualPreset,
  restoreDefaultVisualPresets,
  saveVisualPresetsState,
  type SavedVisualPreset,
} from './presets/VisualPresetsStore';
import type {
  ParticleSettingsConfig,
  PresetId,
  StudioRuntimeStatus,
} from './types/studio';
import { exportStageScreenshot } from './utils/screenshotExport';
import { useHandTracking } from './vision/useHandTracking';

interface PreviewBaseline {
  presetId: PresetId;
  settings: ParticleSettingsConfig;
}

export function App() {
  const stageRef = useRef<HTMLElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const trackingVideoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const previewBaselineRef = useRef<PreviewBaseline | null>(null);

  const studio = useStudioState();
  const fullscreen = useFullscreen(stageRef);

  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [stageNotice, setStageNotice] = useState<string | null>(null);

  const [calibration, setCalibration] = useState<GestureCalibrationData>(() =>
    loadGestureCalibration(),
  );
  const [visualPresetsState, setVisualPresetsState] = useState(() =>
    loadVisualPresetsState(),
  );
  const [previewingPresetId, setPreviewingPresetId] = useState<string | null>(
    null,
  );

  const showNotice = useCallback((message: string) => {
    setStageNotice(message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setStageNotice(null);
      noticeTimerRef.current = null;
    }, 3600);
  }, []);

  useEffect(() => {
    saveVisualPresetsState(visualPresetsState);
  }, [visualPresetsState]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const particleEngine = useParticleEngine({
    containerRef: canvasMountRef,
    presetId: studio.selectedPresetId,
    settings: studio.settings,
    performanceQuality: studio.preferences.performanceQuality,
    isPaused,
  });

  const particleBridge: ParticleEffectsBridge = useMemo(
    () => ({
      setInteractionPosition: particleEngine.setInteractionPosition,
      setInteractionStrength: particleEngine.setInteractionStrength,
      setInteractionMode: particleEngine.setInteractionMode,
      clearInteraction: particleEngine.clearInteraction,
      getInteractionDebugState: particleEngine.getInteractionDebugState,
      setGestureColor: particleEngine.setGestureColor,
      setTrailEnabled: particleEngine.setTrailEnabled,
      setTrailIntensity: particleEngine.setTrailIntensity,
      updateTrailPosition: particleEngine.updateTrailPosition,
      clearTrails: particleEngine.clearTrails,
      triggerExplosion: particleEngine.triggerExplosion,
      setGestureParticleSize: particleEngine.setGestureParticleSize,
      setExpansionFactor: particleEngine.setExpansionFactor,
      setAmbientIntensity: particleEngine.setAmbientIntensity,
      setAmbientOptions: particleEngine.setAmbientOptions,
      resetGestureEffects: particleEngine.resetGestureEffects,
    }),
    [
      particleEngine.clearInteraction,
      particleEngine.clearTrails,
      particleEngine.getInteractionDebugState,
      particleEngine.resetGestureEffects,
      particleEngine.setAmbientIntensity,
      particleEngine.setAmbientOptions,
      particleEngine.setExpansionFactor,
      particleEngine.setGestureColor,
      particleEngine.setGestureParticleSize,
      particleEngine.setInteractionMode,
      particleEngine.setInteractionPosition,
      particleEngine.setInteractionStrength,
      particleEngine.setTrailEnabled,
      particleEngine.setTrailIntensity,
      particleEngine.triggerExplosion,
      particleEngine.updateTrailPosition,
    ],
  );

  const camera = useCamera(
    trackingVideoRef,
    studio.preferences.defaultCameraDeviceId,
  );
  const handTracking = useHandTracking({
    videoRef: trackingVideoRef,
    overlayCanvasRef,
    cameraState: camera.connectionState,
    isMirrored: camera.isMirrored,
  });

  const gestureControl = useGestureControl({
    handTracking,
    handTrackingStatus: handTracking.telemetry.status,
    cameraState: camera.connectionState,
    engineStatus: particleEngine.engineStatus,
    isMirrored: camera.isMirrored,
    particleBridge,
    config: studio.gestureConfig,
    effectsConfig: studio.effectsConfig,
    profileMappings: studio.activeProfileMappings,
    calibration,
    onAdvanceFormation: studio.advancePreset,
  });

  const handleCaptureScreenshot = useCallback(() => {
    const result = exportStageScreenshot(
      particleEngine.captureScreenshot,
      studio.selectedPreset.name,
    );
    if (result.ok && result.filename) {
      showNotice(`Saved ${result.filename}`);
    } else {
      showNotice(result.error ?? 'Could not capture PNG screenshot.');
    }
  }, [
    particleEngine.captureScreenshot,
    studio.selectedPreset.name,
    showNotice,
  ]);

  const handleResetFormation = useCallback(() => {
    particleEngine.resetFormationView();
    gestureControl.resetInteraction();
    showNotice('Formation view & interaction effects reset');
  }, [particleEngine, gestureControl, showNotice]);

  // Visual Presets handlers
  const handleSaveCurrentVisualPreset = useCallback(
    (name: string) => {
      try {
        const result = createCustomVisualPreset(visualPresetsState.presets, {
          name,
          formationId: studio.selectedPresetId,
          settings: studio.settings,
        });
        setVisualPresetsState({ schemaVersion: 1, presets: result.presets });
        showNotice(`Saved preset "${result.created.name}"`);
      } catch (error) {
        showNotice(
          error instanceof Error ? error.message : 'Unable to save preset.',
        );
      }
    },
    [
      visualPresetsState.presets,
      studio.selectedPresetId,
      studio.settings,
      showNotice,
    ],
  );

  const handlePreviewVisualPreset = useCallback(
    (preset: SavedVisualPreset) => {
      if (!previewBaselineRef.current) {
        previewBaselineRef.current = {
          presetId: studio.selectedPresetId,
          settings: { ...studio.settings },
        };
      }
      setPreviewingPresetId(preset.id);
      studio.applyVisualPreset(preset.formationId, preset.settings);
    },
    [studio],
  );

  const handleCancelVisualPreview = useCallback(() => {
    const baseline = previewBaselineRef.current;
    previewBaselineRef.current = null;
    setPreviewingPresetId(null);
    if (baseline) {
      studio.applyVisualPreset(baseline.presetId, baseline.settings);
    }
  }, [studio]);

  const handleApplyVisualPreset = useCallback(
    (preset: SavedVisualPreset) => {
      previewBaselineRef.current = null;
      setPreviewingPresetId(null);
      studio.applyVisualPreset(preset.formationId, preset.settings);
      showNotice(`Applied preset "${preset.name}"`);
    },
    [studio, showNotice],
  );

  const handleRenameVisualPreset = useCallback(
    (id: string, name: string) => {
      setVisualPresetsState((prev) => ({
        schemaVersion: 1,
        presets: renameVisualPreset(prev.presets, id, name),
      }));
    },
    [],
  );

  const handleDuplicateVisualPreset = useCallback((id: string) => {
    setVisualPresetsState((prev) => {
      const next = duplicateVisualPreset(prev.presets, id);
      return { schemaVersion: 1, presets: next.presets };
    });
  }, []);

  const handleDeleteVisualPreset = useCallback(
    (id: string) => {
      if (previewingPresetId === id) {
        handleCancelVisualPreview();
      }
      setVisualPresetsState((prev) => ({
        schemaVersion: 1,
        presets: deleteVisualPreset(prev.presets, id),
      }));
    },
    [previewingPresetId, handleCancelVisualPreview],
  );

  const handleRestoreDefaultVisualPresets = useCallback(() => {
    setVisualPresetsState((prev) => ({
      schemaVersion: 1,
      presets: restoreDefaultVisualPresets(prev.presets),
    }));
    showNotice('Built-in visual presets restored');
  }, [showNotice]);

  const handleClearCustomPresets = useCallback(() => {
    handleCancelVisualPreview();
    setVisualPresetsState({
      schemaVersion: 1,
      presets: clearCustomVisualPresetsOnly(),
    });
    showNotice('Cleared custom visual presets');
  }, [handleCancelVisualPreview, showNotice]);

  const handleSaveCalibration = useCallback(
    (next: GestureCalibrationData) => {
      setCalibration(next);
      saveGestureCalibration(next);
      showNotice('Gesture calibration saved locally');
    },
    [showNotice],
  );

  const handleResetCalibration = useCallback(() => {
    const defaults = clearGestureCalibration();
    setCalibration(defaults);
    showNotice('Gesture calibration reset to studio defaults');
  }, [showNotice]);

  const anyModalOpen =
    studio.isWelcomeOpen ||
    studio.isOnboardingOpen ||
    studio.isSettingsModalOpen ||
    studio.isCalibrationModalOpen ||
    studio.isShortcutsModalOpen;

  useKeyboardShortcuts({
    enabled: !anyModalOpen,
    onToggleFullscreen: () => {
      void fullscreen.toggleFullscreen();
    },
    onTogglePause: () => setIsPaused((prev) => !prev),
    onResetFormation: handleResetFormation,
    onNextFormation: studio.advancePreset,
    onPreviousFormation: studio.previousPreset,
    onCaptureScreenshot: handleCaptureScreenshot,
    onToggleUiHidden: studio.toggleUiHidden,
    onToggleGestures: () => {
      studio.updateGestureConfig({ enabled: !studio.gestureConfig.enabled });
    },
    onOpenShortcutsHelp: () => studio.setShortcutsModalOpen(true),
  });

  const runtimeStatus: StudioRuntimeStatus = useMemo(
    () => ({
      ...INITIAL_RUNTIME_STATUS,
      engineStatus: particleEngine.engineStatus,
      cameraStatus: camera.connectionState,
      handTrackingStatus: handTracking.telemetry.status,
      detectedHands: handTracking.telemetry.detectedHands,
      trackingFps: handTracking.telemetry.trackingFps,
      activeGesture: gestureControl.telemetry.detectedGesture,
      interactionMode: gestureControl.telemetry.interactionMode,
      gestureEnabled: studio.gestureConfig.enabled,
      fpsLabel: isPaused
        ? 'Paused'
        : particleEngine.fps !== null
          ? `${particleEngine.fps} FPS`
          : '-- FPS',
    }),
    [
      camera.connectionState,
      gestureControl.telemetry.detectedGesture,
      gestureControl.telemetry.interactionMode,
      handTracking.telemetry.detectedHands,
      handTracking.telemetry.status,
      handTracking.telemetry.trackingFps,
      isPaused,
      particleEngine.engineStatus,
      particleEngine.fps,
      studio.gestureConfig.enabled,
    ],
  );

  const customPresetCount = useMemo(
    () => visualPresetsState.presets.filter((p) => !p.isBuiltin).length,
    [visualPresetsState.presets],
  );

  return (
    <div
      className={`studio-shell ${studio.isUiHidden ? 'is-chrome-hidden' : ''}`}
    >
      {/* Persistent hidden video element keeps camera frames feeding MediaPipe across sidebar/drawer changes */}
      <video
        ref={trackingVideoRef}
        className="tracking-source-video"
        playsInline
        muted
        autoPlay
        aria-hidden="true"
      />

      {!studio.isUiHidden ? (
        <Header
          status={runtimeStatus}
          isFullscreen={fullscreen.isFullscreen}
          onToggleFullscreen={() => {
            void fullscreen.toggleFullscreen();
          }}
          onOpenSettings={() => studio.setSettingsModalOpen(true)}
          onOpenShortcuts={() => studio.setShortcutsModalOpen(true)}
        />
      ) : null}

      <div className="studio-workspace">
        <VisualizationStage
          stageRef={stageRef}
          canvasMountRef={canvasMountRef}
          selectedPreset={studio.selectedPreset}
          settings={studio.settings}
          engineStatus={particleEngine.engineStatus}
          engineError={particleEngine.engineError}
          fps={particleEngine.fps}
          performanceTelemetry={particleEngine.performanceTelemetry}
          performanceQuality={studio.preferences.performanceQuality}
          showPresentationFps={studio.preferences.showPresentationFps}
          trackingFps={handTracking.telemetry.trackingFps}
          handTrackingStatus={handTracking.telemetry.status}
          activeGesture={gestureControl.telemetry.detectedGesture}
          interactionMode={gestureControl.telemetry.interactionMode}
          ambientConfig={studio.effectsConfig.ambient}
          ambientIntensity={gestureControl.telemetry.activeEffects.ambientIntensity}
          activeColorHex={gestureControl.telemetry.activeEffects.activeColorHex}
          isFullscreen={fullscreen.isFullscreen}
          isPaused={isPaused}
          isUiHidden={studio.isUiHidden}
          fullscreenError={fullscreen.errorMessage}
          stageNotice={stageNotice}
          onToggleFullscreen={() => {
            void fullscreen.toggleFullscreen();
          }}
          onTogglePaused={() => setIsPaused((prev) => !prev)}
          onToggleUiHidden={studio.toggleUiHidden}
          onCaptureScreenshot={handleCaptureScreenshot}
          onChangeQuality={(quality) =>
            studio.updatePreferences({ performanceQuality: quality })
          }
          onRetryEngine={particleEngine.retryEngine}
          onDismissFullscreenError={fullscreen.clearError}
          onDismissStageNotice={() => setStageNotice(null)}
        />

        {!studio.isUiHidden ? (
          <Sidebar
            activeSection={studio.activeSection}
            onSelectSection={studio.setActiveSection}
            isCollapsed={studio.isSidebarCollapsed}
            onToggleCollapsed={studio.toggleSidebarCollapsed}
            isMobileDrawerOpen={studio.isMobileDrawerOpen}
            onSetMobileDrawerOpen={studio.setMobileDrawerOpen}
            selectedPreset={studio.selectedPreset}
            onSelectPreset={(presetId) => {
              previewBaselineRef.current = null;
              setPreviewingPresetId(null);
              studio.selectPreset(presetId);
            }}
            visualPresets={visualPresetsState.presets}
            previewingPresetId={previewingPresetId}
            onSaveCurrentVisualPreset={handleSaveCurrentVisualPreset}
            onApplyVisualPreset={handleApplyVisualPreset}
            onPreviewVisualPreset={handlePreviewVisualPreset}
            onCancelVisualPreview={handleCancelVisualPreview}
            onRenameVisualPreset={handleRenameVisualPreset}
            onDuplicateVisualPreset={handleDuplicateVisualPreset}
            onDeleteVisualPreset={handleDeleteVisualPreset}
            onRestoreDefaultVisualPresets={handleRestoreDefaultVisualPresets}
            settings={studio.settings}
            onUpdateSetting={studio.updateSetting}
            onUpdateColors={studio.updateParticleColors}
            gestureConfig={studio.gestureConfig}
            onUpdateGestureConfig={studio.updateGestureConfig}
            effectsConfig={studio.effectsConfig}
            onUpdateEffectsConfig={studio.updateEffectsConfig}
            activeProfileId={studio.activeProfileId}
            activeProfileMappings={studio.activeProfileMappings}
            onSelectProfile={studio.selectProfile}
            onUpdateCustomMapping={studio.updateCustomMapping}
            onResetProfile={studio.resetActiveProfile}
            isCalibrationEnabled={calibration.enabled}
            onOpenCalibration={() => studio.setCalibrationModalOpen(true)}
            gestureTelemetry={gestureControl.telemetry}
            cameraState={camera.connectionState}
            detectedHands={handTracking.telemetry.detectedHands}
            engineStatus={particleEngine.engineStatus}
            particleBridge={particleBridge}
            onResetSettings={studio.resetSettings}
            camera={camera}
            handTracking={handTracking}
            overlayCanvasRef={overlayCanvasRef}
          />
        ) : null}
      </div>

      {!studio.isUiHidden ? <StatusBar status={runtimeStatus} /> : null}

      <WelcomeOverlay
        key={studio.isWelcomeOpen ? 'welcome-open' : 'welcome-closed'}
        isOpen={studio.isWelcomeOpen}
        onStartCreating={(dontShow) => studio.dismissWelcome(dontShow)}
        onExploreGestures={(dontShow) => {
          if (dontShow) {
            studio.updatePreferences({ showWelcome: false });
          }
          studio.startOnboarding();
        }}
      />

      <OnboardingTutorial
        key={studio.isOnboardingOpen ? 'onboarding-open' : 'onboarding-closed'}
        isOpen={studio.isOnboardingOpen}
        onClose={(markCompleted) => studio.closeOnboarding(markCompleted)}
        onOpenCalibration={() => studio.setCalibrationModalOpen(true)}
      />

      <CalibrationModal
        key={studio.isCalibrationModalOpen ? 'calib-open' : 'calib-closed'}
        isOpen={studio.isCalibrationModalOpen}
        calibration={calibration}
        handTracking={handTracking}
        handTrackingStatus={handTracking.telemetry.status}
        cameraState={camera.connectionState}
        onSaveCalibration={handleSaveCalibration}
        onResetCalibration={handleResetCalibration}
        onOpenCameraPanel={() => {
          studio.setActiveSection('camera');
          studio.setMobileDrawerOpen(true);
        }}
        onClose={() => studio.setCalibrationModalOpen(false)}
      />

      <ShortcutsModal
        isOpen={studio.isShortcutsModalOpen}
        onClose={() => studio.setShortcutsModalOpen(false)}
      />

      <SettingsModal
        isOpen={studio.isSettingsModalOpen}
        preferences={studio.preferences}
        cameraDevices={camera.devices}
        isCalibrationEnabled={calibration.enabled}
        customPresetCount={customPresetCount}
        onUpdatePreferences={studio.updatePreferences}
        onRestartTutorial={studio.startOnboarding}
        onOpenWelcome={studio.openWelcome}
        onOpenCalibration={() => studio.setCalibrationModalOpen(true)}
        onOpenShortcuts={() => studio.setShortcutsModalOpen(true)}
        onResetSettings={studio.resetSettings}
        onResetPreferences={() => {
          studio.resetPreferences();
          showNotice('Preferences reset to studio defaults');
        }}
        onClearSavedPresets={handleClearCustomPresets}
        onClose={() => studio.setSettingsModalOpen(false)}
      />
    </div>
  );
}

export default App;
