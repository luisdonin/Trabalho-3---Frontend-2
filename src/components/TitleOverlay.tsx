import React, { useState } from 'react';
import type { ControllerBrand } from '../game/types';

interface TitleOverlayProps {
  bestScore: number;
  controllerBrand: ControllerBrand;
  onStart: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  bestScore,
  controllerBrand,
  onStart,
}) => {
  const [showBrief, setShowBrief] = useState(false);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-8">
      {/* Compact Top-Left Architectural Lockup leaving plaza, walkway, and entrance open */}
      <div className="max-w-xs sm:max-w-sm pointer-events-auto bg-[#f4f1ea]/92 text-[#1d2127] border-2 border-[#262b33] shadow-[6px_6px_0px_rgba(24,27,32,0.85)] p-4 sm:p-6">
        {/* Bespoke inline SVG Title Lockup inspired by Screenshot 1 */}
        <svg
          viewBox="0 0 320 106"
          className="w-full max-w-[270px] h-auto mb-3"
          role="img"
          aria-label="OFFICE RUN"
        >
          <line x1="0" y1="8" x2="320" y2="8" stroke="#262b33" strokeWidth="2" />
          <line x1="0" y1="98" x2="188" y2="98" stroke="#15803d" strokeWidth="3" />
          <circle cx="304" cy="8" r="4" fill="#15803d" />
          <text
            x="2"
            y="50"
            fill="#1d2127"
            fontFamily="Inter, Helvetica Neue, Arial, sans-serif"
            fontWeight="900"
            fontSize="42"
            letterSpacing="4"
          >
            OFFICE
          </text>
          <line x1="80" y1="22" x2="98" y2="46" stroke="#15803d" strokeWidth="3.2" />
          <line x1="108" y1="22" x2="126" y2="46" stroke="#15803d" strokeWidth="3.2" />
          <text
            x="4"
            y="89"
            fill="#15803d"
            fontFamily="Inter, Helvetica Neue, Arial, sans-serif"
            fontWeight="900"
            fontSize="36"
            letterSpacing="8"
          >
            RUN
          </text>
          <polygon points="220,62 235,76 220,90 205,76" fill="#9ca3af" stroke="#262b33" strokeWidth="2" />
          <circle cx="220" cy="50" r="8" fill="#e3b341" stroke="#262b33" strokeWidth="2" />
        </svg>

        {!showBrief ? (
          <div className="flex flex-col gap-2.5 mt-1">
            {/* Walk-in Prompt instead of Play button */}
            <div className="px-4 py-3 bg-[#15803d] text-[#f9f7f1] border-2 border-[#1d2127] flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#bbf7d0]">
                  New Session
                </div>
                <div className="text-sm sm:text-base font-extrabold leading-snug">
                  Walk into the building to start
                </div>
              </div>
              <span aria-hidden="true" className="text-xl font-black">
                ↑
              </span>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setShowBrief(true);
              }}
              className="group w-full flex items-center justify-between px-4 py-2.5 bg-[#e7e2d7] hover:bg-[#dad3c4] text-[#1d2127] font-semibold text-sm tracking-wide border-2 border-[#262b33] transition-colors cursor-pointer"
            >
              <span>Exit / Brief</span>
              <span aria-hidden="true" className="text-base transition-transform group-hover:translate-x-1">
                →
              </span>
            </button>

            <div className="flex items-center justify-between pt-1 text-[11px] font-semibold uppercase tracking-wider text-[#4b5563]">
              <span className="tabular-nums">Best Score: {bestScore}</span>
              {controllerBrand !== 'none' && (
                <span className="text-[#15803d]">
                  {controllerBrand === 'playstation'
                    ? 'PlayStation Pad Ready'
                    : controllerBrand === 'xbox'
                      ? 'Xbox Pad Ready'
                      : 'Gamepad Ready'}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-2 space-y-3">
            <p className="text-xs sm:text-sm leading-relaxed text-[#262b33] font-medium">
              Walk up the plaza walkway through the glowing front doors to enter Wing I. Clear every
              green box of paper while dodging interrupting coworkers.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStart();
                }}
                className="flex-1 px-3 py-2 bg-[#15803d] hover:bg-[#166534] text-[#f9f7f1] text-sm font-bold border-2 border-[#1d2127] cursor-pointer"
              >
                Enter Building →
              </button>
              <button
                type="button"
                onClick={() => setShowBrief(false)}
                className="px-3 py-2 bg-[#e7e2d7] hover:bg-[#dad3c4] text-[#1d2127] text-sm font-semibold border-2 border-[#262b33] cursor-pointer"
              >
                Back
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Single flat control-hint line in bottom safe margin (hidden on mobile where touch stick sits) */}
      <div className="hidden md:flex justify-center">
        <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#f4f1ea] hud-text-stroke text-center">
          WASD / Arrows / Stick Walk into Entrance · Space / A / ✕ Dash · E / X / □ Pulse · Esc Pause
        </p>
      </div>
    </div>
  );
};
