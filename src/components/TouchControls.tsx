import React, { useRef, useState } from 'react';

interface TouchControlsProps {
  onMove: (x: number, z: number) => void;
  onDash: () => void;
  onPulse: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onMove,
  onDash,
  onPulse,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const activePointerId = useRef<number | null>(null);

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    setKnobOffset({ x: ox, y: oy });
    onMove(ox / maxRadius, oy / maxRadius);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div className="md:hidden fixed inset-x-0 bottom-0 z-25 pointer-events-none flex items-end justify-between p-4 pb-5">
      {/* Left Virtual Thumbstick */}
      <div
        ref={padRef}
        role="group"
        aria-label="Movement Joystick"
        onPointerDown={(e) => {
          activePointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current === e.pointerId) {
            updateStick(e.clientX, e.clientY);
          }
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        className="pointer-events-auto relative w-28 h-28 rounded-full bg-[#181b20]/75 border-2 border-[#475569] flex items-center justify-center touch-none"
      >
        <div
          className="w-12 h-12 rounded-full bg-[#e3b341] border-2 border-[#181b20] shadow-md"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right Action Buttons (>= 56px touch targets) */}
      <div className="pointer-events-auto flex items-center gap-3">
        <button
          type="button"
          aria-label="Paper Pulse"
          onPointerDown={(e) => {
            e.preventDefault();
            onPulse();
          }}
          className="w-14 h-14 rounded-full bg-[#15803d]/90 active:scale-95 border-2 border-[#bbf7d0] text-white font-extrabold text-xs tracking-wider shadow-lg cursor-pointer"
        >
          PULSE
        </button>
        <button
          type="button"
          aria-label="Dash"
          onPointerDown={(e) => {
            e.preventDefault();
            onDash();
          }}
          className="w-16 h-16 rounded-full bg-[#e3b341]/95 active:scale-95 border-2 border-[#181b20] text-[#181b20] font-extrabold text-xs tracking-wider shadow-lg cursor-pointer"
        >
          DASH
        </button>
      </div>
    </div>
  );
};
