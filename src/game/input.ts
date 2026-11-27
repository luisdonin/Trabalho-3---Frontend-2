import { normalizeMoveVector } from './rules';
import type { ControllerBrand } from './types';

export interface InputFrame {
  moveX: number;
  moveZ: number;
  cameraYawDelta: number;
  dashJustPressed: boolean;
  pulseJustPressed: boolean;
  pauseJustPressed: boolean;
  muteJustPressed: boolean;
  restartJustPressed: boolean;
  confirmJustPressed: boolean;
  controllerBrand: ControllerBrand;
}

export function detectControllerBrand(id: string): ControllerBrand {
  const lower = id.toLowerCase();
  if (
    lower.includes('playstation') ||
    lower.includes('dualshock') ||
    lower.includes('dualsense') ||
    lower.includes('sony') ||
    lower.includes('054c')
  ) {
    return 'playstation';
  }
  if (
    lower.includes('xbox') ||
    lower.includes('xinput') ||
    lower.includes('microsoft') ||
    lower.includes('045e')
  ) {
    return 'xbox';
  }
  return 'generic';
}

export class InputManager {
  private keysHeld = new Set<string>();
  private justPressedKeys = new Set<string>();
  private touchMove = { x: 0, z: 0 };
  private virtualDashQueued = false;
  private virtualPulseQueued = false;
  private prevGamepadButtons: boolean[] = [];
  private detectedBrand: ControllerBrand = 'none';

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onVisibilityBound: () => void;
  private onGamepadConnectedBound: (e: GamepadEvent) => void;
  private onGamepadDisconnectedBound: () => void;

  constructor() {
    this.onKeyDownBound = (e) => {
      const code = e.code;
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      if (!this.keysHeld.has(code)) {
        this.justPressedKeys.add(code);
      }
      this.keysHeld.add(code);
    };

    this.onKeyUpBound = (e) => {
      this.keysHeld.delete(e.code);
    };

    this.onBlurBound = () => {
      this.clearAllHeld();
    };

    this.onVisibilityBound = () => {
      if (document.hidden) {
        this.clearAllHeld();
      }
    };

    this.onGamepadConnectedBound = (e) => {
      this.detectedBrand = detectControllerBrand(e.gamepad.id);
    };

    this.onGamepadDisconnectedBound = () => {
      this.detectedBrand = this.findActiveControllerBrand();
    };

    window.addEventListener('keydown', this.onKeyDownBound, { passive: false });
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    document.addEventListener('visibilitychange', this.onVisibilityBound);
    window.addEventListener('gamepadconnected', this.onGamepadConnectedBound);
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnectedBound);
  }

  public clearAllHeld(): void {
    this.keysHeld.clear();
    this.justPressedKeys.clear();
    this.touchMove.x = 0;
    this.touchMove.z = 0;
    this.virtualDashQueued = false;
    this.virtualPulseQueued = false;
  }

  public setTouchMove(x: number, z: number): void {
    this.touchMove.x = x;
    this.touchMove.z = z;
  }

  public queueTouchDash(): void {
    this.virtualDashQueued = true;
  }

  public queueTouchPulse(): void {
    this.virtualPulseQueued = true;
  }

  private findActiveControllerBrand(): ControllerBrand {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return 'none';
    const pads = navigator.getGamepads();
    for (const pad of pads) {
      if (pad && pad.connected) {
        return detectControllerBrand(pad.id);
      }
    }
    return 'none';
  }

  public sampleFrame(): InputFrame {
    // Keyboard movement
    let kx = 0;
    let kz = 0;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) kx -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) kx += 1;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) kz -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) kz += 1;

    let cameraYawDelta = 0;
    if (this.keysHeld.has('KeyQ')) cameraYawDelta += 1;
    if (this.keysHeld.has('KeyC')) cameraYawDelta -= 1;

    let dashJustPressed =
      this.justPressedKeys.has('Space') ||
      this.justPressedKeys.has('ShiftLeft') ||
      this.justPressedKeys.has('ShiftRight') ||
      this.virtualDashQueued;

    let pulseJustPressed =
      this.justPressedKeys.has('KeyE') ||
      this.justPressedKeys.has('KeyF') ||
      this.virtualPulseQueued;

    let pauseJustPressed =
      this.justPressedKeys.has('Escape') || this.justPressedKeys.has('KeyP');

    const muteJustPressed = this.justPressedKeys.has('KeyM');
    const restartJustPressed = this.justPressedKeys.has('KeyR');
    let confirmJustPressed =
      this.justPressedKeys.has('Enter') || this.justPressedKeys.has('Space');

    // Poll Xbox / PlayStation / Standard Gamepad API
    let gx = 0;
    let gz = 0;
    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      let activePad: Gamepad | null = null;
      for (const p of pads) {
        if (p && p.connected) {
          activePad = p;
          break;
        }
      }

      if (activePad) {
        this.detectedBrand = detectControllerBrand(activePad.id);
        const ax0 = activePad.axes[0] ?? 0;
        const ax1 = activePad.axes[1] ?? 0;
        const ax2 = activePad.axes[2] ?? 0;
        const normStick = normalizeMoveVector(ax0, ax1, 0.16);
        gx = normStick.x;
        gz = normStick.z;

        if (Math.abs(ax2) > 0.2) {
          cameraYawDelta -= ax2 * 1.4;
        }

        // D-Pad (standard mapping buttons 12..15)
        if (activePad.buttons[14]?.pressed) gx -= 1;
        if (activePad.buttons[15]?.pressed) gx += 1;
        if (activePad.buttons[12]?.pressed) gz -= 1;
        if (activePad.buttons[13]?.pressed) gz += 1;

        const isEdge = (btnIdx: number): boolean => {
          const pressed = Boolean(activePad?.buttons[btnIdx]?.pressed);
          const was = this.prevGamepadButtons[btnIdx] ?? false;
          return pressed && !was;
        };

        // 0: Xbox A / PS Cross -> Dash + Confirm
        if (isEdge(0)) {
          dashJustPressed = true;
          confirmJustPressed = true;
        }
        // 2: Xbox X / PS Square OR 1: Xbox B / PS Circle -> Paper Pulse
        if (isEdge(2) || isEdge(1) || isEdge(5)) {
          pulseJustPressed = true;
        }
        // 9: Start / Options -> Pause
        if (isEdge(9)) {
          pauseJustPressed = true;
        }

        for (let i = 0; i < activePad.buttons.length; i++) {
          this.prevGamepadButtons[i] = Boolean(activePad.buttons[i]?.pressed);
        }
      } else {
        this.detectedBrand = 'none';
        this.prevGamepadButtons.length = 0;
      }
    }

    const combined = normalizeMoveVector(
      kx + gx + this.touchMove.x,
      kz + gz + this.touchMove.z,
      0.08,
    );

    this.justPressedKeys.clear();
    this.virtualDashQueued = false;
    this.virtualPulseQueued = false;

    return {
      moveX: combined.x,
      moveZ: combined.z,
      cameraYawDelta,
      dashJustPressed,
      pulseJustPressed,
      pauseJustPressed,
      muteJustPressed,
      restartJustPressed,
      confirmJustPressed,
      controllerBrand: this.detectedBrand,
    };
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
    window.removeEventListener('gamepadconnected', this.onGamepadConnectedBound);
    window.removeEventListener('gamepaddisconnected', this.onGamepadDisconnectedBound);
  }
}
