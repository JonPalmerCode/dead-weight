// Abstract input layer. Devices (keyboard+mouse now, touch later) write into a shared InputState.
// Game code only ever reads InputState, so adding a TouchDevice later needs no gameplay changes.
export class InputState {
  constructor() {
    this.move = { x: 0, y: 0 };      // x: right+, y: forward+ (camera-relative intent, -1..1)
    this.aim = { x: 0, y: 0 };       // normalised screen coords (-1..1), y up+
    this.aimActive = true;           // false when the device has no cursor (touch uses aimDir)
    this.aimDir = null;              // optional world-space direction override {x,z} (touch stick)
    this.sprint = false;
    this.sneak = false;
    this.primaryHeld = false;        // attack / shoot
    this.cameraDrag = { x: 0, y: 0 };// accumulated orbit delta this frame
    this.zoom = 0;
    this.pressed = new Set();        // edge-triggered actions this frame
  }
  was(action) { return this.pressed.has(action); }
}

export class InputManager {
  constructor() {
    this.state = new InputState();
    this.devices = [];
  }
  addDevice(d) { this.devices.push(d); d.attach(this.state); return d; }
  // call once per frame BEFORE game update
  poll() { for (const d of this.devices) d.poll?.(this.state); return this.state; }
  // call once per frame AFTER game update to clear edge triggers
  endFrame() { this.state.pressed.clear(); this.state.cameraDrag.x = 0; this.state.cameraDrag.y = 0; this.state.zoom = 0; }
}
