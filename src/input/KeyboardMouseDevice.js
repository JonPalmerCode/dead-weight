const KEYMAP = {
  KeyG: 'grenade', KeyE: 'interact', KeyR: 'throwRock', KeyF: 'flashlight',
  Digit1: 'slot1', Digit2: 'slot2', Digit3: 'slot3', Digit4: 'slot4', Digit5: 'slot5', Digit6: 'slot6',
  Escape: 'pause', KeyB: 'inventory', KeyI: 'inventory', Tab: 'inventory', KeyH: 'heal',
};

export class KeyboardMouseDevice {
  constructor(canvas) { this.canvas = canvas; this.keys = new Set(); this.drag = false; this.enabled = true; }
  attach(state) {
    this.state = state;
    const c = this.canvas;
    addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.code.startsWith('Arrow') || e.code === 'Tab' || e.code === 'Space') e.preventDefault();
      if (!e.repeat) {
        this.keys.add(e.code);
        const a = KEYMAP[e.code]; if (a) state.pressed.add(a);
        if (e.code === 'F2') state.pressed.add('cycleQuality');
        if (e.code === 'F3') { e.preventDefault(); state.pressed.add('toggleStats'); }
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); state.primaryHeld = false; });
    c.addEventListener('mousemove', (e) => {
      const r = c.getBoundingClientRect();
      state.aim.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      state.aim.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
      if (this.drag) { state.cameraDrag.x += e.movementX; state.cameraDrag.y += e.movementY; }
    });
    c.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (e.button === 0) { state.primaryHeld = true; state.pressed.add('primary'); }
      else if (e.button === 2) state.pressed.add('interact');
      else if (e.button === 1) { this.drag = true; e.preventDefault(); }
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) state.primaryHeld = false; if (e.button === 1) this.drag = false; });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey || e.altKey) state.zoom += Math.sign(e.deltaY); else state.pressed.add(e.deltaY > 0 ? 'nextWeapon' : 'prevWeapon'); }, { passive: false });
  }
  poll(state) {
    const k = this.keys;
    state.move.x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    state.move.y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    state.sprint = k.has('ShiftLeft') || k.has('ShiftRight');
    state.sneak = k.has('KeyC') || k.has('ControlLeft');
  }
}
