// The key engine: it publishes what is held and what was pressed since the last fixed step, and
// nothing else. A scheme (input-scheme.js) turns that into each player's command on the same
// keyboard; the global keys (start, pause, mute) are read here as one-shot presses.

/** Global actions, not tied to a player. */
export const GLOBAL = { CONFIRM: 'confirm', PAUSE: 'pause', MUTE: 'mute', DEBUG: 'debug', HELP: 'help' };

const GLOBAL_KEYS = new Map([
  ['Enter', GLOBAL.CONFIRM],
  ['Space', GLOBAL.CONFIRM],
  ['Escape', GLOBAL.PAUSE],
  ['KeyP', GLOBAL.PAUSE],
  ['KeyM', GLOBAL.MUTE],
  ['KeyC', GLOBAL.HELP],
  ['Backquote', GLOBAL.DEBUG],
]);

/** A key the page must not scroll with: arrows, space, escape and the fighters' letters. */
const OWNED = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Escape', 'Enter',
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL',
  'Semicolon', 'Quote', 'KeyP', 'KeyM', 'KeyC', 'KeyQ', 'KeyT', 'Backquote',
]);

export function createInput() {
  const held = new Set();
  /** Codes pressed since the last fixed step; consumed once by takeFrame. */
  const pressed = new Set();
  const globals = new Set();

  window.addEventListener('keydown', (event) => {
    if (!OWNED.has(event.code)) return;
    event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    const action = GLOBAL_KEYS.get(event.code);
    if (action !== undefined) globals.add(action);
  });
  window.addEventListener('keyup', (event) => {
    if (!OWNED.has(event.code)) return;
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });

  return {
    /** Whether a physical code is down right now. */
    down(code) {
      return held.has(code);
    },
    /** Whether a code went down since the last fixed step. */
    pressed(code) {
      return pressed.has(code);
    },
    /** Clear the one-shot presses: the loop calls this after consuming a step, never before. */
    endStep() {
      pressed.clear();
    },
    /** The global one-shots pressed since the last frame, in order. */
    takeGlobals() {
      const taken = [...globals];
      globals.clear();
      return taken;
    },
  };
}
