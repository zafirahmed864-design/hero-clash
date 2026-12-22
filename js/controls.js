/* =========================================================================
   HERO CLASH — js/controls.js
   Conflict-free Keyboard + Multi-Touch Pointer Controls (Desktop & Mobile).
   ========================================================================= */
"use strict";

/* =========================================================================
   6. INPUT MANAGER (conflict-free Keyboard + Multi-Touch Pointer Controls)
   ========================================================================= */
const Input = {
  keys: new Set(),
  touches: { left: false, right: false, block: false, jump: false, punch: false, kick: false, special: false },
  pointerMap: new Map(),
  buffer: [], // buffered action presses { action, time }

  init() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
        e.preventDefault();
      }
      Sound.unlock();

      if (code === 'Escape') {
        if (Game.mode === 'FIGHT') Game.togglePause();
        return;
      }

      if (!this.keys.has(code)) {
        this.keys.add(code);
        if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') this.pushBuffer('jump');
        if (code === 'KeyJ') this.pushBuffer('punch');
        if (code === 'KeyK') this.pushBuffer('kick');
        if (code === 'KeyL') this.pushBuffer('special');
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.resetTouches();
    });

    // Multi-touch safe pointer controls
    const touchRoot = document.getElementById('touch-controls');
    touchRoot.querySelectorAll('[data-action]').forEach((btn) => {
      const action = btn.getAttribute('data-action');
      const down = (e) => {
        e.preventDefault();
        Sound.unlock();
        this.pointerMap.set(e.pointerId, { action, btn });
        btn.classList.add('pressed');
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
        this.touches[action] = true;
        if (['jump', 'punch', 'kick', 'special'].includes(action)) {
          this.pushBuffer(action);
        }
      };
      const up = (e) => {
        const entry = this.pointerMap.get(e.pointerId);
        if (entry) {
          entry.btn.classList.remove('pressed');
          this.pointerMap.delete(e.pointerId);
          // Keep action active if another finger holds same button
          let stillHeld = false;
          this.pointerMap.forEach((v) => { if (v.action === entry.action) stillHeld = true; });
          this.touches[entry.action] = stillHeld;
        }
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
    });
  },

  resetTouches() {
    Object.keys(this.touches).forEach((k) => { this.touches[k] = false; });
    this.pointerMap.forEach((v) => v.btn.classList.remove('pressed'));
    this.pointerMap.clear();
  },

  pushBuffer(action) {
    this.buffer.push({ action, time: performance.now() });
    if (this.buffer.length > 8) this.buffer.shift();
  },

  consume(action, maxAgeMs = 150) {
    const now = performance.now();
    for (let i = 0; i < this.buffer.length; i++) {
      const item = this.buffer[i];
      if (item.action === action && now - item.time <= maxAgeMs) {
        this.buffer.splice(i, 1);
        return true;
      }
    }
    return false;
  },

  isLeft() { return this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touches.left; },
  isRight() { return this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touches.right; },
  isBlock() { return this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touches.block; },

  shouldShowTouch() {
    if (Storage.data.touchMode === 'on') return true;
    if (Storage.data.touchMode === 'off') return false;
    return ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || window.innerWidth <= 820;
  }
};
