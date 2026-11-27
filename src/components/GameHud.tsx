import React from 'react';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onToggleMute,
  onTogglePause,
  onRestart,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Wing Datum + Focus Sockets + Green Box Objective */}
        <div className="bg-[#181b20]/88 border-2 border-[#3b424d] px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-[4px_4px_0px_rgba(16,18,22,0.65)] max-w-[188px] sm:max-w-xs">
          <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.12em] text-[#a3acb8] truncate">
            {hud.floorName}
            <span className="hidden sm:inline"> · {hud.floorPrinciple}</span>
          </div>

          <div className="mt-1.5 sm:mt-2 flex flex-wrap items-center gap-2 sm:gap-4">
            {/* Focus / Vitality Diamond Sockets (matching player diamond silhouette) */}
            <div className="flex items-center gap-1" aria-label={`Focus ${hud.hp} of ${hud.maxHp}`}>
              <span className="hidden sm:inline text-[10px] font-bold uppercase tracking-wider text-[#d1d5db] mr-0.5">
                Focus
              </span>
              {Array.from({ length: hud.maxHp }).map((_, i) => {
                const full = i < hud.hp;
                return (
                  <svg key={i} viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true">
                    <polygon
                      points="12,2 22,12 12,22 2,12"
                      fill={full ? '#e3b341' : 'rgba(255,255,255,0.08)'}
                      stroke={full ? '#fef3c7' : '#525866'}
                      strokeWidth="2"
                    />
                  </svg>
                );
              })}
            </div>

            {/* Paper Boxes Counter */}
            <div className="flex items-center gap-1">
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true">
                <rect x="3" y="8" width="18" height="13" fill="#15803d" stroke="#0f172a" strokeWidth="1.8" />
                <rect x="2" y="6" width="20" height="3.5" fill="#166534" stroke="#0f172a" strokeWidth="1.5" />
                <rect x="6" y="3" width="12" height="3.5" fill="#f8f6f0" stroke="#0f172a" strokeWidth="1.2" />
              </svg>
              <span
                data-testid="boxes-counter"
                className="text-sm sm:text-lg font-extrabold leading-none tabular-nums text-[#f4f1ea]"
              >
                {hud.boxesCleared}/{hud.boxesTotal}
              </span>
            </div>
          </div>

          {/* Objective / Exit Status Line */}
          <div className="mt-1 sm:mt-1.5 text-[11px] sm:text-xs font-semibold tracking-wide">
            {hud.exitUnlocked ? (
              <span className="text-[#4ade80]">EXIT OPEN → East</span>
            ) : (
              <span className="text-[#cbd5e1]">
                Clear {hud.boxesTotal - hud.boxesCleared} boxes
              </span>
            )}
          </div>
        </div>

        {/* Top-Center Interruption Alert (only visible briefly when interrupted) */}
        {hud.activeInterruption && (
          <div className="hidden md:block bg-[#991b1b]/95 border-2 border-[#fecaca] px-4 py-2 shadow-[4px_4px_0px_rgba(16,18,22,0.65)] max-w-sm text-center">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#fecaca]">
              Task Interrupted
            </div>
            <div className="text-sm font-bold text-white">{hud.activeInterruption}</div>
          </div>
        )}

        {/* Top-Right: Score + Ability Meters + Compact Square Utility Buttons */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1 sm:gap-2 pointer-events-auto">
            <div className="bg-[#181b20]/88 border-2 border-[#3b424d] px-2 py-1 sm:px-3 sm:py-1.5 text-right shadow-[4px_4px_0px_rgba(16,18,22,0.65)]">
              <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.12em] text-[#a3acb8]">
                Score{hud.combo >= 2 ? ` · ${hud.combo}x` : ''}
              </div>
              <div
                data-testid="score-readout"
                className="text-base sm:text-xl font-extrabold leading-tight tabular-nums text-[#f4f1ea]"
              >
                {Math.round(hud.score)}
              </div>
            </div>

            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute Audio' : 'Mute Audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center bg-[#181b20]/90 hover:bg-[#272c35] border-2 border-[#3b424d] text-[#f4f1ea] cursor-pointer"
              title="Mute [M]"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
                {hud.muted ? (
                  <line x1="22" y1="9" x2="16" y2="15" stroke="#f87171" strokeWidth="2.4" />
                ) : (
                  <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
                )}
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart Run"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center bg-[#181b20]/90 hover:bg-[#272c35] border-2 border-[#3b424d] text-[#f4f1ea] cursor-pointer"
              title="Restart [R]"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <polyline points="3 3 3 8 8 8" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause Game"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center bg-[#181b20]/90 hover:bg-[#272c35] border-2 border-[#3b424d] text-[#f4f1ea] cursor-pointer"
              title="Pause [Esc]"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" />
                <rect x="14" y="5" width="4" height="14" />
              </svg>
            </button>
          </div>

          {hud.controllerBrand !== 'none' && (
            <div className="bg-[#181b20]/85 border border-[#3b424d] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4ade80]">
              {hud.controllerBrand === 'playstation'
                ? 'PlayStation Pad · ✕ Dash · □ Pulse'
                : hud.controllerBrand === 'xbox'
                  ? 'Xbox Pad · A Dash · X Pulse'
                  : 'Gamepad Connected'}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Desktop Ability Strip (Hidden when touch overlay takes corners on narrow screens) */}
      <div className="hidden md:flex justify-center">
        <div className="bg-[#181b20]/84 border border-[#3b424d] px-4 py-1.5 flex items-center gap-5 text-xs font-semibold text-[#e2e8f0]">
          <div className="flex items-center gap-2">
            <span className="text-[#94a3b8] uppercase tracking-wider text-[10px]">Dash [Space]</span>
            <div className="w-16 h-2 bg-[#2d333d] overflow-hidden">
              <div
                className="h-full bg-[#e3b341] transition-all duration-75"
                style={{ width: `${Math.round(hud.dashReadyRatio * 100)}%` }}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#94a3b8] uppercase tracking-wider text-[10px]">Paper Pulse [E]</span>
            <div className="w-16 h-2 bg-[#2d333d] overflow-hidden">
              <div
                className="h-full bg-[#22c55e] transition-all duration-75"
                style={{ width: `${Math.round(hud.pulseReadyRatio * 100)}%` }}
              />
            </div>
          </div>
          <span className="text-[#94a3b8] tabular-nums">
            Time {Math.floor(hud.elapsedSec)}s
          </span>
        </div>
      </div>
    </div>
  );
};
