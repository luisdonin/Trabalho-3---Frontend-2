import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { StatusModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControls } from './components/TouchControls';
import { OfficeRunEngine } from './game/engine';
import { ARCHITECTURAL_FLOORS } from './game/rules';
import type { EndRunSnapshot, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  floorIndex: 0,
  totalFloors: ARCHITECTURAL_FLOORS.length,
  floorName: ARCHITECTURAL_FLOORS[0].name,
  floorPrinciple: ARCHITECTURAL_FLOORS[0].principle,
  hp: 4,
  maxHp: 4,
  boxesCleared: 0,
  boxesTotal: ARCHITECTURAL_FLOORS[0].boxes.length,
  exitUnlocked: false,
  score: 0,
  bestScore: 0,
  combo: 0,
  elapsedSec: 0,
  dashReadyRatio: 1,
  pulseReadyRatio: 1,
  controllerBrand: 'none',
  muted: false,
  activeInterruption: null,
  outcome: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OfficeRunEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [endSnapshot, setEndSnapshot] = useState<EndRunSnapshot | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    document.body.dataset.state = 'title';

    const engine = new OfficeRunEngine(
      mount,
      (nextHud) => setHud(nextHud),
      (snap) => setEndSnapshot(snap),
    );
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startNewGame();
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    setEndSnapshot(null);
    engineRef.current?.startNewGame();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleRestart = useCallback(() => {
    setEndSnapshot(null);
    engineRef.current?.restartCurrentRun();
  }, []);

  const handleTitle = useCallback(() => {
    setEndSnapshot(null);
    engineRef.current?.returnToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleTouchMove = useCallback((x: number, z: number) => {
    engineRef.current?.input.setTouchMove(x, z);
  }, []);

  const handleTouchDash = useCallback(() => {
    engineRef.current?.input.queueTouchDash();
  }, []);

  const handleTouchPulse = useCallback(() => {
    engineRef.current?.input.queueTouchPulse();
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#16181c]">
      {/* Isolated WebGL canvas container (never re-mounted on HUD updates) */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-container"
        className="fixed inset-0 w-full h-full"
      />

      {hud.phase === 'title' && (
        <>
          <TitleOverlay
            bestScore={hud.bestScore}
            controllerBrand={hud.controllerBrand}
            onStart={handleStart}
          />
          <TouchControls
            onMove={handleTouchMove}
            onDash={handleTouchDash}
            onPulse={handleTouchPulse}
          />
        </>
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <>
          <GameHud
            hud={hud}
            onToggleMute={handleToggleMute}
            onTogglePause={handleTogglePause}
            onRestart={handleRestart}
          />
          {hud.phase === 'playing' && (
            <TouchControls
              onMove={handleTouchMove}
              onDash={handleTouchDash}
              onPulse={handleTouchPulse}
            />
          )}
        </>
      )}

      <StatusModal
        phase={hud.phase}
        endSnapshot={endSnapshot}
        onResume={handleResume}
        onRestart={handleRestart}
        onTitle={handleTitle}
      />
    </main>
  );
}
