/*
 * gl.js - renderizador 3D minimo, em WebGL2, para o motor da oficina.
 *
 * Metal so convence quando reflete alguma coisa. Como nao ha cena em volta,
 * o ambiente e um estudio de fotografia calculado: um softbox comprido em
 * cima, uma tira fria a direita e outra quente a esquerda. Mais sombra
 * projetada, clarao das queimas e calor andando pelos tubos.
 */
const TAU = Math.PI * 2;

/* ================= matrizes (coluna a coluna) ================= */
export const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
export const S = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
export const RX = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
export const RY = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
export const RZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
function mul2(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
export const mul = (...m) => m.reduce(mul2);
export const apply = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export function look(eye, at, up = [0, 1, 0]) {
  const z = norm(sub(eye, at)), x = norm(cross(up, z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}
export function persp(fov, asp, n, f) { const k = 1 / Math.tan(fov / 2); return [k / asp, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; }
const ortho = (w, h, n, f) => [1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1];

/* ================= geometria ================= */
const geo = () => ({ p: [], n: [], s: [], i: [] });
function quad(g, a, b, c, d, n, sa = 0, sb = 0) {
  const k = g.p.length / 3, N = Array.isArray(n[0]) ? n : [n, n, n, n];
  g.p.push(...a, ...b, ...c, ...d); g.n.push(...N[0], ...N[1], ...N[2], ...N[3]); g.s.push(sa, sb, sb, sa);
  g.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
function tri(g, a, b, c, n) { const k = g.p.length / 3; g.p.push(...a, ...b, ...c); g.n.push(...n, ...n, ...n); g.s.push(0, 0, 0); g.i.push(k, k + 1, k + 2); }

export function xf(g, m) {
  const o = geo(); o.s = g.s.slice(); o.i = g.i.slice();
  for (let k = 0; k < g.p.length; k += 3) {
    o.p.push(...apply(m, [g.p[k], g.p[k + 1], g.p[k + 2]]));
    const x = g.n[k], y = g.n[k + 1], z = g.n[k + 2]; o.n.push(...norm([m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]));
  }
  return o;
}
export function join(list) {
  const o = geo();
  for (const g of list) { const k = o.p.length / 3; for (const v of g.p) o.p.push(v); for (const v of g.n) o.n.push(v); for (const v of g.s) o.s.push(v); for (const v of g.i) o.i.push(v + k); }
  return o;
}
/** torneado em volta de y. perfil de baixo para cima: [[raio, y], ...] */
export function lathe(prof, seg = 28, a0 = 0, a1 = TAU, inward = false) {
  const g = geo(), f = inward ? -1 : 1;
  for (let k = 0; k < prof.length - 1; k++) {
    const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], l = Math.hypot(r1 - r0, y1 - y0); if (l < 1e-6) continue;
    const nr = (y1 - y0) / l * f, ny = -(r1 - r0) / l * f;
    for (let j = 0; j < seg; j++) {
      const a = a0 + (a1 - a0) * j / seg, b = a0 + (a1 - a0) * (j + 1) / seg, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      quad(g, [r0 * ca, y0, r0 * sa], [r1 * ca, y1, r1 * sa], [r1 * cb, y1, r1 * sb], [r0 * cb, y0, r0 * sb], [[nr * ca, ny, nr * sa], [nr * ca, ny, nr * sa], [nr * cb, ny, nr * sb], [nr * cb, ny, nr * sb]]);
    }
  }
  return g;
}
export const cyl = (r, h, seg = 24, c = Math.min(r, h) * 0.12) => lathe([[0, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [r, h / 2 - c], [r - c, h / 2], [0, h / 2]], seg);
/** cilindro deitado no eixo x */
export const rod = (r, l, seg = 24, c) => xf(cyl(r, l, seg, c), RZ(-Math.PI / 2));

/** caixa com quinas chanfradas */
export function box(w, h, d, b = 0.02) {
  const g = geo(), H = [w / 2, h / 2, d / 2]; b = Math.min(b, ...H.map((v) => v * 0.9));
  const P = (ax, s, u, v) => { const q = [0, 0, 0]; q[ax] = s * H[ax]; const i = (ax + 1) % 3, j = (ax + 2) % 3; q[i] = u * (H[i] - b); q[j] = v * (H[j] - b); return q; };
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[ax] = s; quad(g, P(ax, s, -1, -1), P(ax, s, 1, -1), P(ax, s, 1, 1), P(ax, s, -1, 1), n); }
  for (let ax = 0; ax < 3; ax++) {   // arestas paralelas a ax
    const i = (ax + 1) % 3, j = (ax + 2) % 3;
    for (const si of [-1, 1]) for (const sj of [-1, 1]) {
      const V = (e, onI) => { const q = [0, 0, 0]; q[ax] = e * (H[ax] - b); q[i] = si * (H[i] - (onI ? 0 : b)); q[j] = sj * (H[j] - (onI ? b : 0)); return q; };
      const n = [0, 0, 0]; n[i] = si * Math.SQRT1_2; n[j] = sj * Math.SQRT1_2; quad(g, V(-1, 1), V(1, 1), V(1, 0), V(-1, 0), n);
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(g, [x * H[0], y * (H[1] - b), z * (H[2] - b)], [x * (H[0] - b), y * H[1], z * (H[2] - b)], [x * (H[0] - b), y * (H[1] - b), z * H[2]], norm([x, y, z]));
  return g;
}
/** contorno no plano xy, espessura em z. o contorno precisa enxergar o centro */
export function extrude(pts, d, smooth = false) {
  const g = geo(), n = pts.length, c = pts.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]), z = d / 2;
  const E = pts.map((p, k) => { const q = pts[(k + 1) % n]; return norm([q[1] - p[1], p[0] - q[0], 0]); });
  for (let k = 0; k < n; k++) {
    const a = pts[k], b = pts[(k + 1) % n]; let na = E[k], nb = E[k];
    if (smooth) { const pr = E[(k + n - 1) % n], nx = E[(k + 1) % n]; na = norm([na[0] + pr[0], na[1] + pr[1], 0]); nb = norm([nb[0] + nx[0], nb[1] + nx[1], 0]); }
    quad(g, [...a, -z], [...b, -z], [...b, z], [...a, z], [na, nb, nb, na]);
    tri(g, [...c, z], [...a, z], [...b, z], [0, 0, 1]); tri(g, [...c, -z], [...b, -z], [...a, -z], [0, 0, -1]);
  }
  return g;
}
/** anel: contorno de fora e de dentro com o mesmo numero de pontos */
export function ring(out, inn, d, a = 0, b = out.length) {
  const g = geo(), n = out.length, z = d / 2;
  for (let k = a; k < b; k++) {
    const p = out[k % n], q = out[(k + 1) % n], u = inn[k % n], v = inn[(k + 1) % n];
    quad(g, [...p, z], [...q, z], [...v, z], [...u, z], [0, 0, 1]); quad(g, [...p, -z], [...q, -z], [...v, -z], [...u, -z], [0, 0, -1]);
    quad(g, [...p, -z], [...q, -z], [...q, z], [...p, z], norm([q[1] - p[1], p[0] - q[0], 0])); quad(g, [...u, -z], [...v, -z], [...v, z], [...u, z], norm([u[1] - v[1], v[0] - u[0], 0]));
  }
  return g;
}
export function smoothPath(pts, sub = 8) {
  const o = [], n = pts.length;
  for (let k = 0; k < n - 1; k++) {
    const a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[Math.min(n - 1, k + 2)];
    for (let j = 0; j < sub; j++) { const t = j / sub, t2 = t * t, t3 = t2 * t; o.push([0, 1, 2].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t2 + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t3))); }
  }
  o.push(pts[n - 1]); return o;
}
/** tubo ao longo de um caminho; `s` guarda a distancia percorrida, para o calor andar nele */
export function tube(path, r, seg = 14, s0 = 0) {
  const g = geo(), n = path.length, R = typeof r === 'function' ? r : () => r; let u = null, len = s0; const rings = [];
  for (let k = 0; k < n; k++) {
    const t = norm(sub(path[Math.min(n - 1, k + 1)], path[Math.max(0, k - 1)]));
    if (!u) u = norm(cross(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); else u = norm(sub(u, t.map((v) => v * dot(u, t))));
    const v = cross(t, u); if (k) len += Math.hypot(...sub(path[k], path[k - 1]));
    const rr = R(k / (n - 1)); rings.push({ s: len, q: Array.from({ length: seg }, (_, j) => { const a = j / seg * TAU, c = Math.cos(a), s = Math.sin(a), d = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s]; return [path[k].map((x, i) => x + d[i] * rr), d]; }) });
  }
  for (let k = 0; k < n - 1; k++) for (let j = 0; j < seg; j++) {
    const a = rings[k].q[j], b = rings[k + 1].q[j], c = rings[k + 1].q[(j + 1) % seg], d = rings[k].q[(j + 1) % seg];
    quad(g, a[0], b[0], c[0], d[0], [a[1], b[1], c[1], d[1]], rings[k].s, rings[k + 1].s);
  }
  g.len = len; return g;
}
/** engrenagem no eixo x; helix em radianos de torcao ao longo da largura */
export function gear(z, r, w, helix = 0) {
  const g = geo(), h = Math.min(0.045, r * 0.22), pts = [], st = helix ? 5 : 1;
  for (let k = 0; k < z; k++) for (const [f, rr] of [[0, r - h], [0.22, r - h], [0.34, r], [0.66, r], [0.78, r - h]]) { const a = (k + f) / z * TAU; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  const at = (p, t) => { const a = helix * (t - 0.5), c = Math.cos(a), s = Math.sin(a); return [(t - 0.5) * w, p[0] * c - p[1] * s, p[0] * s + p[1] * c]; };
  for (let q = 0; q < st; q++) for (let k = 0; k < pts.length; k++) {
    const a = at(pts[k], q / st), b = at(pts[(k + 1) % pts.length], q / st), c = at(pts[(k + 1) % pts.length], (q + 1) / st), d = at(pts[k], (q + 1) / st);
    quad(g, a, b, c, d, norm(cross(sub(b, a), sub(d, a))).map((v) => v));
  }
  for (const t of [0, 1]) for (let k = 0; k < pts.length; k++) tri(g, [(t - 0.5) * w, 0, 0], at(pts[k], t), at(pts[(k + 1) % pts.length], t), [t ? 1 : -1, 0, 0]);
  return g;
}
/** roda de compressor ou turbina, eixo x, boca virada para +x */
export function wheel(r, h, blades, curl) {
  const list = [xf(lathe([[0, 0], [r * 0.98, 0], [r * 0.96, h * 0.08], [r * 0.45, h * 0.35], [r * 0.24, h * 0.8], [r * 0.16, h * 1.05], [0, h * 1.1]], 20), RZ(-Math.PI / 2))];
  const g = geo(), N = 7;
  for (let b = 0; b < blades; b++) {
    const row = (t) => { const a = b / blades * TAU + curl * t * t, hub = [h * (0.95 - 0.87 * t), r * (0.20 + 0.76 * t ** 1.5)], tip = [h * (1.0 - 0.55 * t * t), r * (0.68 + 0.30 * t ** 3)]; return [hub, tip].map(([x, rr]) => [x, Math.cos(a) * rr, Math.sin(a) * rr]); };
    for (let k = 0; k < N; k++) { const [a, d] = row(k / N), [bb, c] = row((k + 1) / N); quad(g, a, bb, c, d, norm(cross(sub(bb, a), sub(d, a)))); }
  }
  return join([...list, g]);
}
export const area = (g) => g.i.length / 3;

/* ================= programas ================= */
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in float s;
uniform mat4 M, V, L; out vec3 w, N; out vec4 lp; out float S;
void main(){ vec4 q = M * vec4(p,1.); w = q.xyz; N = mat3(M) * n; S = s; lp = L * q; gl_Position = V * q; }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 w, N; in vec4 lp; in float S; out vec4 o;
uniform vec3 col, eye, emit, accent; uniform float metal, rough, grain, alpha, sel, tint, heat; uniform int mode;
uniform vec4 fire[6]; uniform vec3 fireCol; uniform vec2 puls[10]; uniform vec3 pulsCol; uniform float time; uniform sampler2DShadow sh;
float h3(vec3 p){ p = fract(p*vec3(.1031,.11369,.13787)); p += dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
float ns(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
const vec3 K = normalize(vec3(-.35,.86,.48));
vec3 studio(vec3 r, float ro){
 vec3 c = mix(vec3(.030,.034,.040), vec3(.20,.22,.25), smoothstep(-.6,1.,r.y));
 float a = mix(.07,.60,ro), g = mix(2.5,.80,ro);
 c += vec3(1.,.97,.92)*g*smoothstep(a,0.,abs(r.z-.28)-.20)*smoothstep(.30-a*.5,.38+a*.7,r.y);
 c += vec3(.50,.68,1.)*g*.62*smoothstep(a,0.,abs(r.x-.80)-.07)*smoothstep(-.45-a,.05+a,r.y);
 c += vec3(1.,.70,.46)*g*.40*smoothstep(a,0.,abs(r.x+.84)-.05)*smoothstep(-.35-a,.10+a,r.y);
 return c; }
float shade(vec3 n){ vec3 q = lp.xyz/lp.w*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 1.; float b=.0016+.004*(1.-max(dot(n,K),0.)), s=0.;
 for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) s += texture(sh, vec3(q.xy+vec2(i,j)*.0009, q.z-b)); return s/9.; }
void main(){
 vec3 v = normalize(eye-w), n = normalize(N); if(dot(n,v)<0.) n=-n;
 if(mode==3){ float f=1.-smoothstep(1.2,4.6,length(w.xz*vec2(.62,1.)-vec2(.45,.2))); o=vec4(mix(vec3(.00258,.00344,.00448),vec3(.014,.0165,.0195)*(.30+.70*shade(vec3(0,1,0))),f),1.); o.rgb=pow(o.rgb*1.6,vec3(1./2.2)); return; }
 if(mode==1){ float f=pow(1.-abs(dot(n,v)),2.2); vec3 c=col*(.25+studio(reflect(-v,n),.08)*.8)+emit; o=vec4(pow(c,vec3(1./2.2)),clamp(alpha*(.35+f*1.4),0.,1.)); return; }
 if(mode==2){ float k=ns(w*9.+vec3(0,-time*5.,time*2.))*.7+ns(w*21.-vec3(0,time*9.,0))*.5; float e=pow(abs(dot(n,v)),.8); o=vec4(emit*(.45+k),alpha*e*(.5+.7*k)); return; }
 float ro=rough; vec3 base=col;
 if(grain>0.){ vec3 q=w*34.; float a=ns(q); n=normalize(n+grain*.26*(vec3(a,ns(q+7.3),ns(q+13.1))-.5)); ro=clamp(ro+grain*.12*(a-.5),.05,1.); base*=1.-grain*.22*ns(w*9.); }
 if(tint>0.){ float t=exp(-S*1.15)*tint; vec3 tc=mix(vec3(.62,.47,.30),mix(vec3(.45,.25,.42),vec3(.22,.30,.52),smoothstep(.45,.85,t)),smoothstep(.15,.5,t)); base=mix(base,tc,smoothstep(.02,.35,t)*.85); }
 vec3 F0=mix(vec3(.045),base,metal), r=reflect(-v,n); float nv=max(dot(n,v),0.), nk=max(dot(n,K),0.), sd=shade(n);
 vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);
 float occ=.45+.55*clamp(w.y*.45+.75,0.,1.);
 vec3 dif=base*(1.-metal)*(nk*sd*1.55+mix(vec3(.10,.11,.13),vec3(.30,.33,.38),n.y*.5+.5)*occ);
 vec3 sp=studio(r,ro)*F*mix(.42,1.,sd)*occ; vec3 hv=normalize(v+K); sp+=F*pow(max(dot(n,hv),0.),mix(220.,10.,ro))*mix(2.2,.35,ro)*sd;
 vec3 c=dif+sp;
 for(int i=0;i<6;i++){ if(fire[i].w<=0.) continue; vec3 d=fire[i].xyz-w; float l=length(d); d/=l; float a=fire[i].w/(1.+22.*l*l); c+=fireCol*a*(base*(.35+.9*max(dot(n,d),0.))+F*pow(max(dot(r,d),0.),mix(40.,6.,ro))*1.6); }
 float gl=0.; for(int i=0;i<10;i++){ if(puls[i].y<=0.) continue; float d=(S-puls[i].x)/.15; gl+=puls[i].y*exp(-d*d); }
 c+=pulsCol*gl*(.35+.65*nv)*1.7; if(heat>0.) c+=vec3(1.,.16,.03)*heat*exp(-S*.75)*(.25+.75*nv);
 c+=emit; if(sel>0.) c+=accent*sel*(.028+1.0*pow(1.-nv,2.4));
 c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),alpha);
}`;
const PV = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 c; uniform mat4 V; uniform float px; out vec4 k;
void main(){ gl_Position = V*vec4(a.xyz,1.); gl_PointSize = a.w*px/gl_Position.w; k = c; }`;
const PF = `#version 300 es
precision highp float; in vec4 k; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.) discard; float f=(1.-d); o=vec4(k.rgb,1.)*k.a*f*f; }`;
const DV = `#version 300 es
layout(location=0) in vec3 p; uniform mat4 M, L; void main(){ gl_Position = L*M*vec4(p,1.); }`;
const DF = `#version 300 es
precision lowp float; void main(){}`;

export const MATS = {
  cast: { col: [0.50, 0.515, 0.53], metal: 0.95, rough: 0.46, grain: 0.55 }, alu: { col: [0.72, 0.735, 0.75], metal: 1, rough: 0.24 },
  chrome: { col: [0.80, 0.81, 0.82], metal: 1, rough: 0.10 }, steel: { col: [0.50, 0.51, 0.525], metal: 1, rough: 0.27 }, dark: { col: [0.10, 0.105, 0.11], metal: 0.8, rough: 0.42 },
  iron: { col: [0.115, 0.125, 0.135], metal: 0.45, rough: 0.55, grain: 0.7 }, hot: { col: [0.25, 0.185, 0.145], metal: 0.7, rough: 0.58, grain: 0.9 },
  cut: { col: [0.50, 0.030, 0.022], metal: 0, rough: 0.34 }, pit: { col: [0.020, 0.022, 0.025], metal: 0, rough: 0.9 }, inox: { col: [0.56, 0.53, 0.50], metal: 1, rough: 0.20 },
  brass: { col: [0.78, 0.56, 0.22], metal: 1, rough: 0.24 }, gold: { col: [0.85, 0.62, 0.20], metal: 1, rough: 0.16 }, black: { col: [0.018, 0.019, 0.021], metal: 0, rough: 0.40 },
  hose: { col: [0.025, 0.075, 0.24], metal: 0, rough: 0.30 }, red: { col: [0.42, 0.028, 0.02], metal: 0.1, rough: 0.38 }, comb: { col: [0.50, 0.42, 0.33], metal: 0.2, rough: 0.7 }
};

export class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('sem WebGL2');
    this.c = canvas;
    const prog = (v, f) => {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; for (let k = 0; k < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); k++) { const n = gl.getActiveUniform(p, k).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
      return { p, u };
    };
    this.main = prog(VS, FS); this.pts = prog(PV, PF); this.dep = prog(DV, DF);
    const R = this.res = 2048; this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, R, R, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.pv = gl.createVertexArray(); this.pb = gl.createBuffer(); gl.bindVertexArray(this.pv); gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); for (const k of [0, 1]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, k * 16); } gl.bindVertexArray(null);
    this.meshes = [];
  }
  mesh(g) {
    const gl = this.gl, n = g.p.length / 3, d = new Float32Array(n * 7); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let k = 0; k < n; k++) { for (let j = 0; j < 3; j++) { const v = g.p[k * 3 + j]; d[k * 7 + j] = v; d[k * 7 + 3 + j] = g.n[k * 3 + j]; if (v < lo[j]) lo[j] = v; if (v > hi[j]) hi[j] = v; } d[k * 7 + 6] = g.s[k]; }
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    for (const [k, c, o] of [[0, 3, 0], [1, 3, 12], [2, 1, 24]]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, c, gl.FLOAT, false, 28, o); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g.i), gl.STATIC_DRAW); gl.bindVertexArray(null);
    const m = { vao, vb, ib, n: g.i.length, lo, hi, len: g.len || 0 }; this.meshes.push(m); return m;
  }
  free() { const gl = this.gl; for (const m of this.meshes) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); } this.meshes = []; }

  size(w, h) { if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; } }

  /** items: { mesh, m, mat, part, ... }. env: { eye, V, fires, fireCol, accent, sel, hover, time, points } */
  draw(items, env) {
    const gl = this.gl, L = mul(ortho(6.6, 3.6, 0.1, 20), look([-2.6, 8.6, 5.0], [0.9, 0, 0]));
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, this.res, this.res); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.dep.p); gl.uniformMatrix4fv(this.dep.u.L, false, L);
    for (const it of items) if (!it.mode) { gl.uniformMatrix4fv(this.dep.u.M, false, it.m); gl.bindVertexArray(it.mesh.vao); gl.drawElements(gl.TRIANGLES, it.mesh.n, gl.UNSIGNED_INT, 0); }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.c.width, this.c.height); gl.clearColor(0.0825, 0.094, 0.106, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { p, u } = this.main; gl.useProgram(p); gl.uniformMatrix4fv(u.V, false, env.V); gl.uniformMatrix4fv(u.L, false, L); gl.uniform3fv(u.eye, env.eye); gl.uniform1f(u.time, env.time); gl.uniform3fv(u.fireCol, env.fireCol); gl.uniform3fv(u.accent, env.accent);
    const F = new Float32Array(24); env.fires.slice(0, 6).forEach((f, k) => F.set(f, k * 4)); gl.uniform4fv(u.fire, F); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.sh, 0);
    const none = new Float32Array(20);
    const one = (it) => {
      const a = it.mat || MATS.steel; gl.uniformMatrix4fv(u.M, false, it.m); gl.uniform1i(u.mode, it.mode || 0); gl.uniform3fv(u.col, it.col || a.col); gl.uniform1f(u.metal, a.metal || 0); gl.uniform1f(u.rough, a.rough ?? 0.4); gl.uniform1f(u.grain, a.grain || 0);
      gl.uniform1f(u.alpha, it.alpha ?? 1); gl.uniform3fv(u.emit, it.emit || [0, 0, 0]); gl.uniform1f(u.tint, it.tint || 0); gl.uniform1f(u.heat, it.heat || 0); gl.uniform1f(u.sel, it.part && it.part === env.sel ? 0.8 : it.part && it.part === env.hover ? 0.4 : 0);
      if (it.puls && it.puls.length) { const q = new Float32Array(20); it.puls.slice(-10).forEach((v, k) => { q[k * 2] = v[0]; q[k * 2 + 1] = v[1]; }); gl.uniform2fv(u.puls, q); gl.uniform3fv(u.pulsCol, it.pulsCol); } else gl.uniform2fv(u.puls, none);
      gl.bindVertexArray(it.mesh.vao); gl.drawElements(gl.TRIANGLES, it.mesh.n, gl.UNSIGNED_INT, 0);
    };
    for (const it of items) if (!it.mode || it.mode === 3) one(it);
    gl.enable(gl.BLEND); gl.depthMask(false);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); for (const it of items) if (it.mode === 1) one(it);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE); for (const it of items) if (it.mode === 2) one(it);
    if (env.points.length) {
      gl.useProgram(this.pts.p); gl.uniformMatrix4fv(this.pts.u.V, false, env.V); gl.uniform1f(this.pts.u.px, this.c.height * env.k);
      gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.pv); gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(env.points.flat()), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, env.points.length);
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
}
