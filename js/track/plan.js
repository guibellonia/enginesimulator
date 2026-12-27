/*
 * plan.js - o que o piloto automatico e o operador do dinamometro decidem
 * antes de comecar: giro de largada, ponto de cada troca, marcha da puxada.
 * So contas em cima do perfil; quem executa e a fisica, no AudioWorklet.
 */
import { dyno } from '../setup/parts.js';

const RPM = Math.PI / 30, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** torque no volante (Nm) em qualquer giro, a partir da curva de dyno() */
export function reader(curve) {
  return (r) => {
    if (r <= curve[0][0]) return curve[0][2];
    for (let i = 1; i < curve.length; i++) if (r <= curve[i][0]) { const a = curve[i - 1], b = curve[i]; return a[2] + (b[2] - a[2]) * (r - a[0]) / (b[0] - a[0]); }
    return 0;
  };
}

/** velocidade (km/h) numa marcha e num giro */
export const speedAt = (p, gear, rpm) => rpm * RPM / (p.drivetrain.gearRatios[gear] * p.drivetrain.finalDrive) * p.drivetrain.wheelRadius * 3.6;

/** forca que segura o carro na pista (N), a mesma conta da fisica */
export function roadLoad(p, kmh) { const d = p.drivetrain, v = kmh / 3.6; return 0.6 * d.dragArea * v * v + d.rollResist * (d.mass + 80) * 9.81; }

/** a maior velocidade que a forca vence, e em que marcha */
export function topSpeed(p) {
  const d = p.drivetrain, nm = reader(dyno(p)); let best = [0, 0];
  d.gearRatios.forEach((g, i) => {
    for (let r = p.engine.limiterRpm; r > p.engine.idleRpm; r -= 20) {
      const v = speedAt(p, i, r); if (nm(r) * g * d.finalDrive * d.efficiency / d.wheelRadius < roadLoad(p, v)) continue;
      if (v > best[0]) best = [v, i]; break;
    }
  });
  return { kmh: best[0], gear: best[1] };
}

/** arrancada: larga perto da forca e troca quando a proxima marcha empurra mais */
export function dragPlan(p) {
  const e = p.engine, d = p.drivetrain, L = e.limiterRpm, G = d.gearRatios, nm = reader(dyno(p)), diesel = e.fuel === 'diesel';
  const cap = diesel ? L * 0.97 : L - Math.max(70, L * 0.014);
  const crowd = G.length > 8;   // caminhao: pula marcha enquanto sobra giro
  const up = [], next = [];
  G.forEach((g, i) => {
    let to = Math.min(G.length - 1, i + 1); if (crowd) while (to < G.length - 1 && to < i + 3 && cap * G[to + 1] / g > L * 0.56) to++;
    let at = cap; for (let r = L * 0.55; r < cap; r += 25) if (nm(r) * g <= nm(r * G[to] / g) * G[to]) { at = r; break; }
    up.push(i === G.length - 1 ? Infinity : at); next.push(to);
  });
  const pk = dyno(p).reduce((a, b) => (b[2] > a[2] ? b : a))[0];
  const sweet = p.turbo.enabled ? Math.max(pk, p.turbo.fullRpm * 0.92) : pk;   // com turbo, so depois que ele enche
  return { launch: Math.round(clamp(sweet, e.idleRpm + (diesel ? 350 : 1400), L * 0.60) / 50) * 50, up, next, flat: d.shiftTime <= 0.15 };
}

/** puxada: a marcha mais perto de 1 para 1 que nao passe dos 270 km/h nos rolos */
export function dynoPlan(p) {
  const e = p.engine, d = p.drivetrain, L = e.limiterRpm, G = d.gearRatios;
  let gear = 0; G.forEach((g, i) => { if (Math.abs(Math.log(g)) < Math.abs(Math.log(G[gear])) && speedAt(p, i, L) <= 270) gear = i; });
  const from = Math.round(Math.max(e.idleRpm * 1.35, L * (L > 3500 ? 0.20 : 0.36)) / 50) * 50;
  const share = d.drive === 'integral' ? 1 : 0.58;
  /* Rolos leves o bastante para qualquer motor subir em 9,5 s: quem passa do
     ritmo e segurado pelo freio, e quem nao chega estragaria a medida. */
  const top = speedAt(p, gear, L) / 3.6, watts = Math.max(...dyno(p).map((q) => q[1])) * 735.5, mass = Math.max(120, Math.min(d.mass * 0.5, 0.62 * watts * 9.5 / (top * top)));
  return { gear, from, to: L, sweep: (L - from) / 9.5, mass, loss: 1.5 * d.rollResist * d.mass * 9.81 * share };
}
