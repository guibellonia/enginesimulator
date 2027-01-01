/*
 * gamepad.js - controle de Xbox (360, One, Series) e parentes, pela Gamepad
 * API. O navegador nao avisa quando um botao muda: e preciso perguntar a cada
 * quadro. Aqui isso vira eventos de apertar e soltar, mais os dois gatilhos.
 */
const NAMES = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'back', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right'];
const REST = 0.06;   // folga do gatilho: os do 360 nem sempre voltam a zero

export class Pad {
  constructor({ onPress, onRelease, onPedals, onConnect, onSide }) {
    this.on = { onPress, onRelease, onPedals, onConnect, onSide }; this.lean = 0; this.sideAt = 0;
    this.was = {}; this.gas = 0; this.brake = 0; this.stick = 0; this.again = 0; this.pad = null;
    window.addEventListener('gamepaddisconnected', () => this.poll(performance.now()));
  }

  /** o primeiro controle ligado; volantes e afins sem o mapa padrao ficam de fora */
  find() { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((p) => p && p.connected && p.mapping === 'standard') || null; }

  poll(now) {
    const p = this.find();
    if (!!p !== !!this.pad) { this.pad = p; this.on.onConnect(!!p); if (!p) this.drop(); }
    this.pad = p; if (!p) return;

    const pull = (b) => { const v = p.buttons[b] ? p.buttons[b].value : 0; return v < REST ? 0 : Math.min(1, (v - REST) / (0.98 - REST)); };
    const gas = pull(7), brake = pull(6);
    if (gas !== this.gas || brake !== this.brake) { this.gas = gas; this.brake = brake; this.on.onPedals(gas, brake); }

    NAMES.forEach((name, i) => {
      if (name === 'lt' || name === 'rt' || !p.buttons[i]) return;
      const down = p.buttons[i].pressed;
      if (down && !this.was[name]) this.on.onPress(name); else if (!down && this.was[name]) this.on.onRelease(name);
      this.was[name] = down;
    });

    // cima e baixo repetem quando seguros, no direcional ou no analogico
    const y = p.axes[1] || 0, dir = this.was.up ? -1 : this.was.down ? 1 : Math.abs(y) > 0.55 ? Math.sign(y) : 0;
    if (dir !== this.stick) { this.stick = dir; this.again = now + 380; if (dir && !this.was.up && !this.was.down) this.on.onPress(dir < 0 ? 'up' : 'down', { stick: true }); }
    else if (dir && now > this.again) { this.again = now + 90; this.on.onPress(dir < 0 ? 'up' : 'down', { again: true }); }
    // para os lados tambem, mas so quem precisa escuta: ver onSide
    const x = p.axes[0] || 0, side = this.was.left ? -1 : this.was.right ? 1 : Math.abs(x) > 0.55 && Math.abs(x) > Math.abs(y) ? Math.sign(x) : 0;
    if (side !== this.lean) { this.lean = side; this.sideAt = now + 360; if (side && this.on.onSide) this.on.onSide(side); } else if (side && now > this.sideAt) { this.sideAt = now + 85; if (this.on.onSide) this.on.onSide(side); }
  }

  /** controle sumiu ou a janela perdeu o foco: nada pode ficar apertado */
  drop() {
    for (const n of Object.keys(this.was)) if (this.was[n]) { this.was[n] = false; this.on.onRelease(n); }
    if (this.gas || this.brake) { this.gas = this.brake = 0; this.on.onPedals(0, 0); }
  }

  rumble(strong, weak, ms) {
    const v = this.pad && this.pad.vibrationActuator;
    if (v && v.playEffect) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
  }
}
