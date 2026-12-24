/**
 * Shared state of the on-screen touch controls (phones and tablets).
 * The UI scene writes it; the player, conversations and menus read it.
 */

export type TouchButton = 'attack' | 'cast' | 'talk' | 'technique' | 'spell' | 'friend';

export const touch = {
  /** the controls are shown (a touch screen was used) */
  active: false,
  /** joystick direction, -1..1 */
  dx: 0,
  dy: 0,
  /** joystick pushed far: run */
  run: false,
  pressed: new Set<TouchButton>(),
};

export function pressButton(b: TouchButton): void {
  touch.pressed.add(b);
}

/** true once per tap of this button */
export function consume(b: TouchButton): boolean {
  if (!touch.pressed.has(b)) return false;
  touch.pressed.delete(b);
  return true;
}

/** forget taps nobody used (e.g. Talk pressed far from anyone) */
export function clearPresses(): void {
  touch.pressed.clear();
}

/** Is this probably a phone or tablet? */
export function isTouchDevice(): boolean {
  try {
    return window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}
