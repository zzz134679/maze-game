// input.js — keyboard and mouse, kept apart from the game rules.
// Keyboard: WASD / arrows to walk, Enter to start, R to retry a level,
// P to pause, M to mute. Mouse: click a maze cell to walk there by itself,
// click buttons on the title / clear / win / fail screens.

export const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 },
  KeyW: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  KeyA: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  KeyD: { dx: 1, dy: 0 },
};

export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set();
    this.click = null; // { x, y } in canvas pixels, consumed by the game loop
    this.onKey = null; // game assigns: (code) => void, for one-shot keys

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        this.pressed.add(event.code);
        if (this.onKey) this.onKey(event.code);
      }
      this.held.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.held.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.held.clear();
    });
    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.click = {
        x: (event.clientX - rect.left) * scaleX,
        y: (event.clientY - rect.top) * scaleY,
      };
    });
  }

  // The direction key currently held down, if any (first match wins).
  heldDirection() {
    for (const code of Object.keys(KEY_DIRS)) {
      if (this.held.has(code)) return KEY_DIRS[code];
    }
    return null;
  }

  // Was this one-shot key pressed since the last frame?
  wasPressed(code) {
    return this.pressed.has(code);
  }

  // Take the pending click, if any, and clear it.
  takeClick() {
    const click = this.click;
    this.click = null;
    return click;
  }

  // Called at the end of every frame so one-shot presses don't linger.
  endFrame() {
    this.pressed.clear();
  }
}
