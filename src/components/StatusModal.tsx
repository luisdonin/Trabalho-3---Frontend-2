import React from 'react';
import type { EndRunSnapshot, GamePhase } from '../game/types';

interface StatusModalProps {
  phase: GamePhase;
  endSnapshot: EndRunSnapshot | null;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  phase,
  endSnapshot,
  onResume,
  onRestart,
  onTitle,
}) => {
  if (phase !== 'paused' && phase !== 'gameover') {
    return null;
  }

  if (phase === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0f1115]/60 p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-modal-title"
          className="w-full max-w-sm bg-[#f4f1ea] text-[#1d2127] border-2 border-[#262b33] shadow-[8px_8px_0px_rgba(16,18,22,0.9)] p-6"
        >
          <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#15803d]">
            Architectural Pause
          </div>
          <h2 id="pause-modal-title" className="mt-1 text-2xl font-black tracking-tight">
            Workflow Paused
          </h2>
          <p className="mt-1 text-sm text-[#4b5563]">
            Take a breath before returning to clear the paper stacks.
          </p>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onResume();
              }}
              className="w-full px-4 py-3 bg-[#15803d] hover:bg-[#166534] text-white font-bold border-2 border-[#1d2127] cursor-pointer"
            >
              Resume →
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-full px-4 py-2.5 bg-[#e7e2d7] hover:bg-[#dad3c4] text-[#1d2127] font-semibold border-2 border-[#262b33] cursor-pointer"
            >
              Restart Run
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTitle();
              }}
              className="w-full px-4 py-2.5 bg-transparent hover:bg-[#e7e2d7] text-[#1d2127] font-semibold border border-[#9ca3af] cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!endSnapshot) return null;
  const isVictory = endSnapshot.outcome === 'victory';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0f1115]/68 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="end-modal-title"
        className="w-full max-w-md bg-[#f4f1ea] text-[#1d2127] border-2 border-[#262b33] shadow-[8px_8px_0px_rgba(16,18,22,0.9)] p-6 sm:p-7"
      >
        <div
          className={`text-xs font-bold uppercase tracking-[0.16em] ${
            isVictory ? 'text-[#15803d]' : 'text-[#b91c1c]'
          }`}
        >
          {isVictory ? 'All Wings Cleared' : 'Task Overload'}
        </div>
        <h2 id="end-modal-title" className="mt-1 text-3xl font-black tracking-tight">
          {isVictory ? 'Office Cleared!' : 'Interrupted!'}
        </h2>
        <p className="mt-1 text-sm text-[#4b5563]">
          {isVictory
            ? 'You eliminated every green box of paper and reached the penthouse stairwell.'
            : 'Too many coworker interruptions derailed your clear path through the office.'}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="bg-[#e7e2d7] border border-[#9ca3af] p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#4b5563]">
              Score / Best
            </div>
            <div className="mt-0.5 text-lg font-extrabold tabular-nums">
              {Math.round(endSnapshot.score)}
            </div>
            <div className="text-[11px] font-semibold tabular-nums text-[#6b7280]">
              Best {Math.round(endSnapshot.bestScore)}
            </div>
          </div>

          <div className="bg-[#e7e2d7] border border-[#9ca3af] p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#4b5563]">
              Boxes Cleared
            </div>
            <div className="mt-0.5 text-lg font-extrabold tabular-nums">
              {endSnapshot.boxesCleared}/{endSnapshot.boxesTotal}
            </div>
            <div className="text-[11px] font-semibold tabular-nums text-[#6b7280]">
              Wings {endSnapshot.floorsCleared}/{endSnapshot.totalFloors}
            </div>
          </div>

          <div className="bg-[#e7e2d7] border border-[#9ca3af] p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#4b5563]">
              Clear Time
            </div>
            <div className="mt-0.5 text-lg font-extrabold tabular-nums">
              {Math.round(endSnapshot.elapsedSec)}s
            </div>
            <div className="text-[11px] font-semibold tabular-nums text-[#6b7280]">
              Hits {endSnapshot.interruptionsTaken}
            </div>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="flex-1 px-4 py-3 bg-[#15803d] hover:bg-[#166534] text-white font-bold border-2 border-[#1d2127] cursor-pointer"
          >
            {isVictory ? 'Play Again →' : 'Try Again →'}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="px-4 py-3 bg-[#e7e2d7] hover:bg-[#dad3c4] text-[#1d2127] font-semibold border-2 border-[#262b33] cursor-pointer"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
};
