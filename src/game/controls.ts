import { useEffect, useRef } from 'react';

export interface ControlInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  /** Continuous analog steering: +1 = full left, -1 = full right, 0 = neutral */
  steerAxis: number;
  drift: boolean;
  nitro: boolean;
}

/**
 * Shared mutable touch state updated directly by MobileControls at 60Hz
 * without triggering React re-renders.
 */
export const touchControlState: ControlInput = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  steerAxis: 0,
  drift: false,
  nitro: false,
};

export function resetTouchControls(): void {
  touchControlState.forward = false;
  touchControlState.backward = false;
  touchControlState.left = false;
  touchControlState.right = false;
  touchControlState.steerAxis = 0;
  touchControlState.drift = false;
  touchControlState.nitro = false;
}

export function getMergedControlInput(keyboard: ControlInput): ControlInput {
  const keySteer = (keyboard.left ? 1 : 0) - (keyboard.right ? 1 : 0);
  const combinedSteer = Math.max(-1, Math.min(1, keySteer + touchControlState.steerAxis));

  return {
    forward: keyboard.forward || touchControlState.forward,
    backward: keyboard.backward || touchControlState.backward,
    left: keyboard.left || touchControlState.steerAxis > 0.12,
    right: keyboard.right || touchControlState.steerAxis < -0.12,
    steerAxis: combinedSteer,
    drift: keyboard.drift || touchControlState.drift,
    nitro: keyboard.nitro || touchControlState.nitro,
  };
}

export function useVehicleControls(callbacks?: {
  onCycleCamera?: () => void;
  onResetCar?: () => void;
  onTogglePause?: () => void;
}) {
  const inputRef = useRef<ControlInput>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    steerAxis: 0,
    drift: false,
    nitro: false,
  });

  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') inputRef.current.forward = true;
      if (code === 'KeyS' || code === 'ArrowDown') inputRef.current.backward = true;
      if (code === 'KeyA' || code === 'ArrowLeft') inputRef.current.left = true;
      if (code === 'KeyD' || code === 'ArrowRight') inputRef.current.right = true;
      if (code === 'Space') {
        e.preventDefault();
        inputRef.current.drift = true;
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight') inputRef.current.nitro = true;
      if (code === 'KeyC' && !e.repeat) callbacksRef.current?.onCycleCamera?.();
      if (code === 'KeyR' && !e.repeat) callbacksRef.current?.onResetCar?.();
      if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
        callbacksRef.current?.onTogglePause?.();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') inputRef.current.forward = false;
      if (code === 'KeyS' || code === 'ArrowDown') inputRef.current.backward = false;
      if (code === 'KeyA' || code === 'ArrowLeft') inputRef.current.left = false;
      if (code === 'KeyD' || code === 'ArrowRight') inputRef.current.right = false;
      if (code === 'Space') inputRef.current.drift = false;
      if (code === 'ShiftLeft' || code === 'ShiftRight') inputRef.current.nitro = false;
    };

    const onBlur = () => {
      inputRef.current = {
        forward: false,
        backward: false,
        left: false,
        right: false,
        steerAxis: 0,
        drift: false,
        nitro: false,
      };
      resetTouchControls();
    };

    const onVisibility = () => {
      if (document.hidden) onBlur();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      resetTouchControls();
    };
  }, []);

  return inputRef;
}
