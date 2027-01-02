/*
 * stage.js - o estudio onde o motor da oficina e fotografado, em WebGL2.
 *
 * Metal so convence quando reflete alguma coisa. Como nao ha cena em volta, o
 * ambiente e um estudio calculado: um softbox comprido em cima, uma tira fria
 * a direita e outra quente a esquerda. As luzes andam com a camera: e como se
 * o motor girasse num prato, e ele fica bem iluminado de qualquer lado.
 *
 * Por que e rapido:
 *   - tudo que nao se mexe e um lote so, um desenho so (ver Batch em geo.js);
 *   - pistao, biela, valvula e engrenagem sao copias: um desenho por tipo;
 *   - uma passada so de profundidade vem antes: cada ponto da tela e pintado
 *     uma vez, por mais pecas que haja uma atras da outra;
 *   - o material e uma linha de tabela. Trocar cor ou acabamento muda a tabela,
 *     e nao a geometria: e instantaneo, da para arrastar o seletor de cor;
 *   - a sombra do que e parado fica guardada; so a do que gira e refeita;
 *   - se a placa nao der conta, a qualidade desce sozinha, um degrau por vez;
 *   - os programas compilam em segundo plano: enquanto nao ficam prontos,
 *     ready() responde que nao, e a pagina segue solta.
 */
import { STRIDE, mul, look, ortho, T, S } from './geo.js';

const SUN = [-3.5, 8.6, 5.0], KEY = [-0.335, 0.823, 0.459], AT = [0.9, 0, 0];
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
`;
const VS = HEAD + `
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec3 e; layout(location=3) in float c; layout(location=4) in uvec4 id;
layout(location=5) in vec4 r0; layout(location=6) in vec4 r1; layout(location=7) in vec4 r2; layout(location=8) in float ov;
uniform mat4 V; out vec3 w, N, E, O; out float C; flat out ivec4 I; invariant gl_Position;
void main(){ vec4 q = vec4(p,1.); w = vec3(dot(r0,q),dot(r1,q),dot(r2,q)); N = vec3(dot(r0.xyz,n.xyz),dot(r1.xyz,n.xyz),dot(r2.xyz,n.xyz));
 E = e; O = p; C = c; I = ivec4(id); if(ov >= 0.) I.x = int(ov); gl_Position = V*vec4(w,1.); }`;
/* o corte: a varredura anda em x. Atras dela some o que esta do lado de ca do plano; as faces serradas so existem atras dela */
const CUT = `
uniform float sweep;
bool gone(){ return I.w == 1 ? w.x > sweep : (C > 0. && w.x < sweep); }`;
const NOISE = `
float h3(vec3 p){ p = fract(p*vec3(.1031,.11369,.13787)); p += dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
float ns(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
const LIGHT = `
uniform sampler2DShadow sa, sb; uniform mat4 L; uniform vec3 eye, K; uniform vec2 giro;
float bx(float d, float a){ return smoothstep(a, -a, d); }
vec3 studio(vec3 r, float ro){ r.xz = vec2(r.x*giro.x-r.z*giro.y, r.x*giro.y+r.z*giro.x);
 float a = mix(.05,.75,ro), g = mix(1.9,.72,ro), y = max(r.y,.04);
 vec3 c = mix(vec3(.020,.023,.028), vec3(.17,.185,.21), smoothstep(-.55,1.,r.y));
 vec2 q = r.xz/y; float up = smoothstep(.02,.30+a*.4,r.y);
 c += vec3(1.,.97,.92)*g*bx(abs(q.y-.38)-.34,a)*bx(abs(q.x)-2.4,a*1.6)*up;
 c += vec3(.80,.90,1.)*g*.38*bx(abs(q.y+1.15)-.16,a)*bx(abs(q.x)-2.0,a*1.6)*up;
 c += vec3(.50,.68,1.)*g*.52*bx(abs(r.x-.80)-.06,a)*smoothstep(-.45-a,.05+a,r.y);
 c += vec3(1.,.70,.46)*g*.36*bx(abs(r.x+.84)-.045,a)*smoothstep(-.35-a,.10+a,r.y);
 c += vec3(.27,.285,.31)*mix(1.,.55,ro)*smoothstep(-.25,.95,r.z)*smoothstep(-.75,.25,r.y)*(1.-.55*smoothstep(.1,.5,r.y));   // parede clara atras da camera
 c += vec3(.034,.035,.038)*smoothstep(.1,-.6,r.y); return c; }
float shade(vec3 p, vec3 n){ vec4 h = L*vec4(p + n*.012,1.); vec3 q = h.xyz*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 1.; q.z -= .0011;
 float s=0.; const float o=.00062; for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; s += min(texture(sa,vec3(q.xy+d*o,q.z)), texture(sb,vec3(q.xy+d*o*1.6,q.z))); } return s*.25; }`;
/* tabela de materiais, 3 por linha: cor e metal | aspereza, verniz, desenho, forca | segunda cor e queimado */
const FS = HEAD + NOISE + LIGHT + `
in vec3 w, N, E, O; in float C; flat in ivec4 I; out vec4 o;
uniform sampler2D mt, pt, at; uniform vec3 accent, fireCol; uniform vec4 fire[6]; uniform float time, heat, sel, selk, hov, roll, ldr, wipe, plain;` + CUT + `
vec3 tone(vec3 c){ c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
mat2x3 span3(vec3 n){ vec3 px=dFdx(w), py=dFdy(w); vec2 a=dFdx(E.yz), b=dFdy(E.yz); vec3 r1=cross(py,n), r2=cross(n,px); vec3 t=r1*a.x+r2*b.x, u=r1*a.y+r2*b.y; float m=inversesqrt(max(max(dot(t,t),dot(u,u)),1e-12)); return mat2x3(t*m,u*m); }
vec3 burn(float t){ return mix(mix(vec3(.62,.50,.34),vec3(.66,.44,.20),smoothstep(.10,.35,t)),mix(vec3(.42,.20,.42),vec3(.13,.25,.58),smoothstep(.55,.85,t)),smoothstep(.35,.60,t)); }
void main(){
 if(gone()) discard;
 vec4 m0=texelFetch(mt,ivec2(0,I.x),0), m1=texelFetch(mt,ivec2(1,I.x),0), m2=texelFetch(mt,ivec2(2,I.x),0);
 vec3 v=normalize(eye-w), n=normalize(N); if(dot(n,v)<0.) n=-n; vec3 base=m0.rgb; float metal=m0.a, ro=m1.x, coat=m1.y, k=m1.w, alpha=1., glow=0.; int pat=plain>0.?0:int(m1.z+.5); vec3 ng=n;
 if(I.w==2){ vec4 t=texture(at,E.yz); alpha=t.a; if(alpha<.02) discard; base=t.rgb/max(t.a,.001); base=pow(base,vec3(2.2)); metal=m0.a; }
 else if(pat==1){ vec3 q=O*34.; float a=ns(q); n=normalize(n+k*.20*(vec3(a,ns(q+7.3),ns(q+13.1))-.5)+k*.10*(vec3(ns(q*3.3),ns(q*3.3+7.3),ns(q*3.3+13.1))-.5)); ro=clamp(ro+k*.10*(a-.5),.05,1.); base*=1.-k*.14*ns(O*9.); }
 else if(pat==2){ mat2x3 f=span3(n); float a=ns(vec3(E.y*3.,E.z*210.,1.))+.5*ns(vec3(E.y*9.,E.z*520.,4.)); n=normalize(n+f[1]*(a-.75)*.13*k); ro=clamp(ro+.10*(a-.75),.05,1.); base*=.93+.10*a; }
 else if(pat==3){ mat2x3 f=span3(n); vec2 q=E.yz/.0165, i=floor(q), g=fract(q)-.5; float far=smoothstep(.35,1.1,max(length(dFdx(q)),length(dFdy(q)))); bool up=mod(i.x-i.y,4.)<2.; vec3 dir=up?f[1]:f[0]; float bend=up?g.x:g.y; n=normalize(n+(up?f[0]:f[1])*bend*.55); vec3 hh=normalize(v+K); float an=sqrt(max(0.,1.-pow(dot(dir,hh),2.))); base=mix(mix(vec3(.010),vec3(.075),pow(an,14.))*(.72+.5*cos(bend*3.1))+m0.rgb*.35*pow(an,20.),vec3(.026),far); n=normalize(mix(n,ng,far)); ro=.34; metal=.35; }
 else if(pat==4){ vec3 q=O*130.; float a=abs(ns(q)-.5)*2., b=abs(ns(q*1.9+5.)-.5)*2.; vec3 d=vec3(a-abs(ns(q+vec3(.5,0,0))-.5)*2.,a-abs(ns(q+vec3(0,.5,0))-.5)*2.,a-abs(ns(q+vec3(0,0,.5))-.5)*2.); n=normalize(n+d*.55*k); base*=.74+.34*a+.08*b; ro=clamp(ro+.14*(1.-a),.2,1.); }
 else if(pat==5){ float s=E.x>0.?E.x:E.z*.6, d=abs(fract(s/k)-.5)*k; d=k*.5-d; float t=exp(-d*26.)*1.05+.10*ns(O*7.); base=mix(base,burn(clamp(t,0.,1.)),smoothstep(.05,.30,t)*.92); base*=1.-.38*smoothstep(.009,.004,d); mat2x3 f=span3(n); float a=ns(vec3(E.y*3.,E.z*190.,1.)); n=normalize(n+f[1]*(a-.5)*.10); }
 else if(pat==6){ vec3 q=floor(O*150.); float a=h3(q); vec3 j=vec3(h3(q+3.1),h3(q+5.7),h3(q+9.2))-.5; n=normalize(n+j*.34*k); base=mix(base,m2.rgb,step(.62,a)*.55); }
 else if(pat==7){ vec3 q=O*13.; n=normalize(n+(vec3(ns(q),ns(q+7.),ns(q+13.))-.5)*1.15*k+(vec3(ns(q*3.1),ns(q*3.1+7.),ns(q*3.1+3.))-.5)*.5*k); }
 else if(pat==8){ float r=fract((E.x-roll)/.045); base*=.55+.75*smoothstep(.12,.30,r)*smoothstep(.88,.70,r); }
 if(m2.a>0. && E.x>0.){ float t=exp(-E.x*1.15)*m2.a; base=mix(base,burn(clamp(t*1.1,0.,1.)),smoothstep(.02,.35,t)*.85); }
 vec3 F0=mix(vec3(.045),base,metal), r=reflect(-v,n); float nv=max(dot(n,v),1e-3), nk=max(dot(n,K),0.), sd=plain>0.?.8:shade(w,ng);
 vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.); float occ=.55+.45*clamp(w.y*.45+.75,0.,1.);
 vec3 dif=base*(1.-metal)*(nk*sd*1.55+mix(vec3(.10,.11,.13),vec3(.30,.33,.38),n.y*.5+.5)*occ);
 vec3 h=normalize(v+K); float nh=max(dot(n,h),0.), a2=max(ro*ro*ro*ro,1e-4), D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));
 vec3 sp=studio(r,ro)*F*mix(.42,1.,sd)*occ + F*min(D*.25,9.)*nk*sd/mix(nv,1.,.6)*.55; vec3 c=dif+sp;
 if(coat>0.){ vec3 rc=reflect(-v,ng); float fc=(.04+.96*pow(1.-max(dot(ng,v),0.),5.))*coat, hc=max(dot(ng,h),0.); c=c*(1.-fc)+(studio(rc,.06)*mix(.5,1.,sd)*occ+min(pow(hc,900.)*14.,9.)*sd)*fc; }
 if(plain<=0.) for(int i=0;i<6;i++){ if(fire[i].w<=0.) continue; vec3 d=fire[i].xyz-w; float l=length(d); d/=l; float a=fire[i].w/(1.+22.*l*l); c+=fireCol*a*(base*(.35+.9*max(dot(n,d),0.))+F*pow(max(dot(r,d),0.),mix(40.,6.,ro))*1.6); }
 if(I.z>0){ vec4 z=texelFetch(pt,ivec2(4,I.z),0); float gl=0.; for(int i=0;i<4;i++){ vec4 q=texelFetch(pt,ivec2(i,I.z),0); float a=(E.x-q.x)/.15, b=(E.x-q.z)/.15; gl+=q.y*exp(-a*a)+q.w*exp(-b*b); } c+=mix(vec3(1.,.36,.08),vec3(1.,.42,.14),z.y)*gl*(.35+.65*nv)*1.7; c+=vec3(1.,.16,.03)*heat*z.x*exp(-E.x*.75)*(.25+.75*nv); }
 if(pat==9) c+=vec3(1.,.13,.02)*heat*heat*.55;
 if(pat==10) c+=base*2.2;
 float s=I.y<1?0.:max(float(I.y)==sel?selk:0.,float(I.y)==hov?.30:0.); if(s>0.) c+=accent*s*(.022+.9*pow(1.-nv,2.6));
 if(wipe>0. && C>-.03){ float d=(w.x-sweep)*9.; c+=accent*wipe*3.*exp(-d*d); }
 o=vec4(ldr>0.?tone(c):c,alpha); }`;
const DF = `#version 300 es
precision highp float; precision highp int; in vec3 w; in float C; flat in ivec4 I;` + CUT + ` void main(){ if(gone()) discard; }`;
const GV = HEAD + `layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=5) in vec4 r0; layout(location=6) in vec4 r1; layout(location=7) in vec4 r2; layout(location=9) in vec4 k;
uniform mat4 V; out vec3 w, N; out vec4 q4; void main(){ vec4 q=vec4(p,1.); w=vec3(dot(r0,q),dot(r1,q),dot(r2,q)); N=vec3(dot(r0.xyz,n.xyz),dot(r1.xyz,n.xyz),dot(r2.xyz,n.xyz)); q4=k; gl_Position=V*vec4(w,1.); }`;
/* gas e liquido */
const GF = HEAD + NOISE + LIGHT + `in vec3 w, N; in vec4 q4; uniform float time, wet, ldr; out vec4 o;
void main(){ vec3 v=normalize(eye-w), n=normalize(N); if(dot(n,v)<0.) n=-n; float nv=dot(n,v);
 if(wet>0.){ float f=pow(1.-nv,2.2); vec3 c=q4.rgb*(.55+studio(reflect(-v,n),.08)*.8); o=vec4(ldr>0.?pow(c,vec3(1./2.2)):c,clamp(q4.a*(.35+f*1.4),0.,1.)); }
 else { float k=ns(w*9.+vec3(0,-time*5.,time*2.))*.7+ns(w*21.-vec3(0,time*9.,0))*.5; o=vec4(q4.rgb*(.45+k),q4.a*pow(nv,.8)*(.5+.7*k)); } }`;
const PV = HEAD + `layout(location=0) in vec4 a; layout(location=1) in vec4 c; uniform mat4 V; uniform float px; out vec4 k; void main(){ gl_Position=V*vec4(a.xyz,1.); gl_PointSize=a.w*px/gl_Position.w; k=c; }`;
const PF = HEAD + `in vec4 k; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.) discard; float f=1.-d; o=vec4(k.rgb,1.)*k.a*f*f; }`;
const FV = HEAD + `uniform mat4 V; uniform float gy; out vec3 w; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; w=vec3(q.x*22.+.6,gy,q.y*13.); gl_Position=V*vec4(w,1.); }`;
/* o piso: cimento polido, com o reflexo borrado do motor */
const FF = HEAD + NOISE + LIGHT + `in vec3 w; uniform sampler2D rt; uniform vec3 back; uniform vec2 px; uniform float mir, ldr, half2; out vec4 o;
void main(){ float f=1.-smoothstep(1.4,5.6,length((w.xz-vec2(half2,.2))*vec2(.60,1.))), g=ns(vec3(w.xz*2.3,1.))*.5+ns(vec3(w.xz*9.,4.))*.25; vec3 v=normalize(eye-w);
 float sd=shade(w,vec3(0,1,0)), fr=.10+.55*pow(1.-max(v.y,0.),4.); vec3 c=mix(back,(vec3(.021,.0235,.027)*(.85+.4*g))*(.34+.66*sd),f);
 if(mir>0.){ vec2 u=gl_FragCoord.xy*px; vec3 r=vec3(0.); float a=6.2832*h3(vec3(gl_FragCoord.xy,1.)), sc=.006+.012*g; for(int i=0;i<8;i++){ float q=(float(i)+.5)/8., b=a+float(i)*2.4; r+=min(textureLod(rt,u+vec2(cos(b)*.6,sin(b)*1.5)*sqrt(q)*sc,1.5).rgb,2.); } c+=max(r*.125-back,0.)*fr*(.55+.6*g)*f; }
 if(ldr>0.){ c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(c,vec3(1./2.2)); } o=vec4(c,1.); }`;
/* ---- depois da foto ---- */
const QV = HEAD + `out vec2 u; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; u=q; gl_Position=vec4(q*2.-1.,0.,1.); }`;
const AO = HEAD + `in vec2 u; out vec4 o; uniform sampler2D dt; uniform vec4 pj; uniform vec2 px;
float Z(vec2 q){ return pj.w/(textureLod(dt,q,0.).r*2.-1.+pj.z); } vec3 P(vec2 q){ return vec3((q*2.-1.)/pj.xy,-1.)*Z(q); }
void main(){ vec3 p=P(u); if(-p.z>40.){ o=vec4(1.); return; } vec3 l=p-P(u-vec2(px.x,0.)), r=P(u+vec2(px.x,0.))-p, d=p-P(u-vec2(0.,px.y)), t=P(u+vec2(0.,px.y))-p;
 vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(t.z)?d:t)); float R=.34, a0=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832, s=0.; float rs=R*pj.y*.5/(-p.z);
 for(int i=0;i<13;i++){ float f=(float(i)+.5)/13., a=a0+f*6.2832*5.; vec2 q=u+vec2(cos(a)*px.x/px.y,sin(a))*rs*f; vec3 e=P(q)-p; float dd=dot(e,e), dn=dot(e,n)-.004*(-p.z)*.25; s+=max(0.,dn)/(dd+.0012)*pow(max(0.,1.-dd/(R*R)),1.5); }
 o=vec4(clamp(1.-s*.105,0.,1.)); }`;
const BL = HEAD + `in vec2 u; out vec4 o; uniform sampler2D a; uniform vec2 px; uniform int k; void main(){ vec4 c=vec4(0.);
 if(k==0){ for(int i=0;i<4;i++) for(int j=0;j<4;j++) c+=textureLod(a,u+(vec2(i,j)-1.5)*px,0.); o=c/16.; }
 else if(k==1){ for(int i=0;i<4;i++) c+=min(max(textureLod(a,u+(vec2(i&1,i>>1)*2.-1.)*px,0.)-1.25,0.),vec4(5.)); o=c*.25; }
 else { const float W[5]=float[5](.227,.1946,.1216,.054,.0162); c=textureLod(a,u,0.)*W[0]; for(int i=1;i<5;i++) c+=(textureLod(a,u+px*float(i),0.)+textureLod(a,u-px*float(i),0.))*W[i]; o=c; } }`;
const CO = HEAD + `in vec2 u; out vec4 o; uniform sampler2D c0, ao, bl; uniform float hasAo;
void main(){ vec3 c=textureLod(c0,u,0.).rgb; float a=hasAo>0.?textureLod(ao,u,0.).r:1., e=smoothstep(1.2,3.5,max(c.r,max(c.g,c.b))); c*=mix(mix(vec3(.10,.09,.085),vec3(1.),a),vec3(1.),e*.7); c+=textureLod(bl,u,0.).rgb*.45;
 vec2 q=u-.5; c*=1.-dot(q,q)*.42; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; o=vec4(c,1.); }`;

/** instancias de um tipo de peca: 3 linhas da matriz e a troca de material */
export class Inst {
  constructor(n = 16, w = 13) { this.w = w; this.f = new Float32Array(n * w); this.n = 0; }
  room() { if ((this.n + 1) * this.w > this.f.length) { const f = new Float32Array(this.f.length * 2); f.set(this.f); this.f = f; } return this.n++ * this.w; }
  add(m, a = -1, b, c, d) { const k = this.room(), f = this.f; f[k] = m[0]; f[k + 1] = m[4]; f[k + 2] = m[8]; f[k + 3] = m[12]; f[k + 4] = m[1]; f[k + 5] = m[5]; f[k + 6] = m[9]; f[k + 7] = m[13]; f[k + 8] = m[2]; f[k + 9] = m[6]; f[k + 10] = m[10]; f[k + 11] = m[14]; f[k + 12] = a; if (this.w > 13) { f[k + 13] = b; f[k + 14] = c; f[k + 15] = d; } }
}

export class Stage {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('sem WebGL2');
    this.c = canvas; this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear');
    this.tier = this.hdr ? 3 : 0; this.slow = 0; this.scale = 1; this.back = [0.0042, 0.0062, 0.0150];
    const prog = (v, f) => { const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, src]) => { const h = gl.createShader(t); gl.shaderSource(h, src); gl.compileShader(h); gl.attachShader(p, h); return h; }); gl.linkProgram(p); return { p, sh, u: null }; };
    this.par = gl.getExtension('KHR_parallel_shader_compile');
    this.pr = { main: prog(VS, FS), dep: prog(VS, DF), glow: prog(GV, GF), pts: prog(PV, PF), floor: prog(FV, FF), ao: prog(QV, AO), blur: prog(QV, BL), comp: prog(QV, CO) };
    const shadow = (n) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return { t, f, n }; };
    this.sa = shadow(2048); this.sb = shadow(1024); this.aimSun(0);
    const data = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
    this.mt = data(3, 96); this.pt = data(5, 64); this.at = gl.createTexture(); this.atlas(null);
    this.vao0 = gl.createVertexArray(); this.pv = gl.createVertexArray(); this.pb = gl.createBuffer(); gl.bindVertexArray(this.pv); gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); for (const k of [0, 1]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, k * 16); } gl.bindVertexArray(null);
    this.kinds = new Map(); this.sdirty = true;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
  }

  /** os programas ja compilaram? So pergunta o resultado quando a resposta nao faz esperar */
  ready() {
    if (this.set) return true; const gl = this.gl, all = Object.values(this.pr); if (this.par && !all.every((q) => gl.getProgramParameter(q.p, this.par.COMPLETION_STATUS_KHR))) return false;
    for (const q of all) { if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(q.sh.map((h) => gl.getShaderInfoLog(h)).join('') || gl.getProgramInfoLog(q.p)); q.u = {}; for (let k = 0; k < gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); k++) { const n = gl.getActiveUniform(q.p, k).name; q.u[n.replace('[0]', '')] = gl.getUniformLocation(q.p, n); } }
    return (this.set = true);
  }

  /* ---- o que vai para a placa ---- */
  #vao(batch, inst) {
    const gl = this.gl, v = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, batch.B.subarray(0, batch.nv * STRIDE), gl.STATIC_DRAW);
    for (const [k, c, t, n, o] of [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.SHORT, true, 12], [2, 3, gl.FLOAT, false, 20], [3, 1, gl.FLOAT, false, 32]]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, c, t, n, STRIDE, o); }
    gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_BYTE, STRIDE, 36); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, batch.idx.subarray(0, batch.ni), gl.STATIC_DRAW);
    let nb = null; if (inst) { nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nb); const w = inst.w * 4; for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(5 + k); gl.vertexAttribPointer(5 + k, 4, gl.FLOAT, false, w, k * 16); gl.vertexAttribDivisor(5 + k, 1); } const c = inst.w > 13 ? 9 : 8; gl.enableVertexAttribArray(c); gl.vertexAttribPointer(c, inst.w > 13 ? 4 : 1, gl.FLOAT, false, w, 48); gl.vertexAttribDivisor(c, 1); }
    gl.bindVertexArray(null); return { v, vb, ib, nb, n: batch.ni };
  }
  #drop(o) { if (!o) return; const gl = this.gl; gl.deleteVertexArray(o.v); gl.deleteBuffer(o.vb); gl.deleteBuffer(o.ib); if (o.nb) gl.deleteBuffer(o.nb); }
  still(batch) { this.#drop(this.a); this.a = this.#vao(batch); this.sdirty = true; }
  tags(batch) { this.#drop(this.d); this.d = batch.ni ? this.#vao(batch) : null; }
  /** cadastra um tipo de peca movel. glow: 'gas' ou 'liquido' vao para o passo transparente */
  kind(name, batch, { glow = null, shadow = true } = {}) { const old = this.kinds.get(name); if (old) this.#drop(old.g); const inst = new Inst(16, glow ? 16 : 13); const k = { g: this.#vao(batch, inst), inst, glow, shadow }; this.kinds.set(name, k); return inst; }
  clear() { for (const k of this.kinds.values()) this.#drop(k.g); this.kinds.clear(); }
  mats(f) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.mt); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 3, f.length / 12, gl.RGBA, gl.FLOAT, f); }
  pulses(f) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.pt); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 5, f.length / 20, gl.RGBA, gl.FLOAT, f); }
  atlas(cv) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.at); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); if (cv) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); }

  /* ---- telas intermediarias ---- */
  size(w, h) {
    if (this.w === w && this.h === h && this.made === this.tier) return; const gl = this.gl; this.w = w; this.h = h; this.made = this.tier; this.c.width = w; this.c.height = h;
    for (const t of this.rt || []) { gl.deleteFramebuffer(t.f); if (t.t) gl.deleteTexture(t.t); if (t.z) gl.deleteTexture(t.z); for (const r of t.r || []) gl.deleteRenderbuffer(r); } this.rt = []; this.ms = this.one = this.mir = this.aoA = this.aoB = this.blA = this.blB = null; if (!this.tier) return;
    const tex = (f, w2, h2, lv = 1, fl = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, lv, f, w2, h2); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, lv > 1 ? gl.LINEAR_MIPMAP_LINEAR : fl); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fl); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const plain = (f, w2, h2) => { const t = tex(f, w2, h2), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const o = { t, f: fb, w: w2, h: h2 }; this.rt.push(o); return o; };
    { const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), f = gl.createFramebuffer(), c = gl.createRenderbuffer(), z = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); this.ms = { f, r: [c, z], w, h }; this.rt.push(this.ms); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { this.tier = 0; return this.size(w, h); } }
    this.one = plain(gl.RGBA16F, w, h); this.one.z = tex(gl.DEPTH_COMPONENT24, w, h, 1, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.one.z, 0);
    const w2 = Math.max(1, w >> 1), h2 = Math.max(1, h >> 1); if (this.tier > 1) { this.aoA = plain(gl.R8, w2, h2); this.aoB = plain(gl.R8, w2, h2); } this.blA = plain(gl.RGBA16F, w2 >> 1 || 1, h2 >> 1 || 1); this.blB = plain(gl.RGBA16F, w2 >> 1 || 1, h2 >> 1 || 1);
    if (this.tier > 2) { const t = tex(gl.RGBA16F, w2, h2, 5), f = gl.createFramebuffer(), z = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w2, h2); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); this.mir = { t, f, r: [z], w: w2, h: h2 }; this.rt.push(this.mir); }
  }
  /** vira as luzes junto com a camera; a sombra do que e parado e refeita quando o angulo muda */
  aimSun(a) { const c = Math.cos(a), s = Math.sin(a), rot = ([x, y, z]) => [x * c + z * s, y, -x * s + z * c], d = rot(SUN); this.turn = a; this.key = rot(KEY); this.giro = [c, s]; this.sun = mul(ortho(6.8 * Math.abs(c) + 4.2 * Math.abs(s), 4.2 + 1.4 * Math.abs(s), 0.1, 24), look([AT[0] + d[0], AT[1] + d[1], AT[2] + d[2]], AT)); this.sdirty = true; }

  /** a placa nao deu conta por um tempo: desce um degrau; no ultimo, desenha menor. Folgada por
      um bom tempo: tenta subir de volta, no maximo duas vezes */
  pace(ms) {
    if (ms > 200) return; this.slow = ms > 26 ? this.slow + 1 : Math.max(0, this.slow - 0.5); this.easy = ms < 19 ? (this.easy || 0) + 1 : 0;
    if (this.slow > 45 && (this.tier > 0 || this.scale > 0.5)) { if (this.tier > 0) this.tier--; else this.scale -= 0.25; this.slow = -60; this.easy = 0; } else if (this.easy > 600 && this.hdr && this.tier < 3 && (this.tries || 0) < 2) { this.tier++; this.tries = (this.tries || 0) + 1; this.easy = 0; this.slow = 0; }
  }

  #tex(unit, t) { this.gl.activeTexture(this.gl.TEXTURE0 + unit); this.gl.bindTexture(this.gl.TEXTURE_2D, t); }
  #still() { const gl = this.gl; gl.vertexAttrib4f(5, 1, 0, 0, 0); gl.vertexAttrib4f(6, 0, 1, 0, 0); gl.vertexAttrib4f(7, 0, 0, 1, 0); gl.vertexAttrib1f(8, -1); }
  #solid(shadowOnly) { const gl = this.gl; for (const k of this.kinds.values()) if (!k.glow && k.inst.n && (!shadowOnly || k.shadow)) { gl.bindVertexArray(k.g.v); gl.drawElementsInstanced(gl.TRIANGLES, k.g.n, gl.UNSIGNED_INT, 0, k.inst.n); this.calls++; this.tris += k.g.n / 3 * k.inst.n; } }
  #one(a) { const gl = this.gl; gl.bindVertexArray(a.v); gl.drawElements(gl.TRIANGLES, a.n, gl.UNSIGNED_INT, 0); this.calls++; this.tris += a.n / 3; }

  /** env: { eye, V, P, fires, fireCol, accent, sel, hover, time, heat, roll, sweep, wipe, points, ground, mid, inside } */
  draw(env) {
    if (this.lost || !this.a) return; const gl = this.gl, { main, dep, glow, pts, floor } = this.pr; this.calls = this.tris = 0; const ldr = this.tier ? 0 : 1; if (Math.abs(env.turn - this.turn) > 0.004) this.aimSun(env.turn);
    const light = (u) => { gl.uniformMatrix4fv(u.L, false, this.sun); if (u.K) gl.uniform3fv(u.K, this.key); if (u.giro) gl.uniform2fv(u.giro, this.giro); };
    for (const k of this.kinds.values()) if (k.inst.n) { gl.bindBuffer(gl.ARRAY_BUFFER, k.g.nb); gl.bufferData(gl.ARRAY_BUFFER, k.inst.f.subarray(0, k.inst.n * k.inst.w), gl.DYNAMIC_DRAW); }
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); this.#still();
    // sombras: a do que e parado so quando muda
    gl.useProgram(dep.p); gl.uniformMatrix4fv(dep.u.V, false, this.sun); gl.uniform1f(dep.u.sweep, env.sweep); if (env.wipe > 0) this.sdirty = true;
    if (this.sdirty) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.sa.f); gl.viewport(0, 0, this.sa.n, this.sa.n); gl.clear(gl.DEPTH_BUFFER_BIT); this.#one(this.a); this.sdirty = false; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sb.f); gl.viewport(0, 0, this.sb.n, this.sb.n); gl.clear(gl.DEPTH_BUFFER_BIT); this.#solid(true);

    this.#tex(0, this.sa.t); this.#tex(1, this.sb.t); this.#tex(2, this.mt); this.#tex(3, this.pt); this.#tex(4, this.at);
    const F = this.F || (this.F = new Float32Array(24)); F.fill(0); env.fires.slice(0, 6).forEach((f, k) => F.set(f, k * 4));
    const setMain = (V, eye, plain = 0) => {
      const { p, u } = main; gl.useProgram(p); gl.uniformMatrix4fv(u.V, false, V); gl.uniform3fv(u.eye, eye); light(u); gl.uniform1i(u.sa, 0); gl.uniform1i(u.sb, 1); gl.uniform1i(u.mt, 2); gl.uniform1i(u.pt, 3); gl.uniform1i(u.at, 4);
      gl.uniform1f(u.time, env.time); gl.uniform1f(u.heat, env.heat); gl.uniform1f(u.roll, env.roll); gl.uniform1f(u.sweep, env.sweep); gl.uniform1f(u.wipe, env.wipe); gl.uniform1f(u.ldr, ldr); gl.uniform1f(u.plain, plain); gl.uniform1f(u.sel, env.sel); gl.uniform1f(u.selk, env.selK); gl.uniform1f(u.hov, env.hover); gl.uniform3fv(u.fireCol, env.fireCol); gl.uniform3fv(u.accent, env.accent); gl.uniform4fv(u.fire, F);
    };
    const scene = (V, eye, plain) => {
      gl.useProgram(dep.p); gl.uniformMatrix4fv(dep.u.V, false, V); gl.uniform1f(dep.u.sweep, env.sweep); gl.colorMask(false, false, false, false); this.#one(this.a); this.#solid(false); gl.colorMask(true, true, true, true);
      setMain(V, eye, plain); gl.depthFunc(gl.EQUAL); gl.depthMask(false); this.#one(this.a); this.#solid(false); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    };
    const decals = () => { if (!this.d) return; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); setMain(env.V, env.eye); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2); gl.enable(gl.CULL_FACE); this.#one(this.d); gl.disable(gl.CULL_FACE); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND); };
    const wipe = () => { gl.clearColor(...this.back.map((v) => (ldr ? Math.pow(v * 1.7, 1 / 2.2) : v)), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); };

    if (this.mir) {   // o motor de cabeca para baixo, para o piso
      const M = mul(T(0, 2 * env.ground, 0), S(1, -1, 1)); gl.bindFramebuffer(gl.FRAMEBUFFER, this.mir.f); gl.viewport(0, 0, this.mir.w, this.mir.h); wipe(); scene(mul(env.V, M), [env.eye[0], 2 * env.ground - env.eye[1], env.eye[2]], 1); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.mir.t); gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms ? this.ms.f : null); gl.viewport(0, 0, this.w, this.h); wipe(); scene(env.V, env.eye); decals();
    { const { p, u } = floor; gl.useProgram(p); gl.uniformMatrix4fv(u.V, false, env.V); gl.uniform3fv(u.eye, env.eye); gl.uniform3fv(u.back, this.back); light(u); gl.uniform1i(u.sa, 0); gl.uniform1i(u.sb, 1); gl.uniform1i(u.rt, 5); gl.uniform2f(u.px, 1 / this.w, 1 / this.h); gl.uniform1f(u.gy, env.ground); gl.uniform1f(u.mir, this.mir ? 1 : 0); gl.uniform1f(u.ldr, ldr); gl.uniform1f(u.half2, env.mid); gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); this.calls++; }

    // transparentes
    gl.enable(gl.BLEND); gl.depthMask(false);
    { const { p, u } = glow; gl.useProgram(p); gl.uniformMatrix4fv(u.V, false, env.V); gl.uniform3fv(u.eye, env.eye); gl.uniform1f(u.time, env.time); gl.uniform1f(u.ldr, ldr); light(u);
      for (const pass of ['liquido', 'gas']) { gl.uniform1f(u.wet, pass === 'liquido' ? 1 : 0); gl.blendFunc(gl.SRC_ALPHA, pass === 'liquido' ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE); for (const k of this.kinds.values()) if (k.glow === pass && k.inst.n) { gl.bindVertexArray(k.g.v); gl.drawElementsInstanced(gl.TRIANGLES, k.g.n, gl.UNSIGNED_INT, 0, k.inst.n); this.calls++; } } }
    if (env.points.n) { gl.useProgram(pts.p); gl.uniformMatrix4fv(pts.u.V, false, env.V); gl.uniform1f(pts.u.px, this.h * env.k); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.pv); gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); gl.bufferData(gl.ARRAY_BUFFER, env.points.f.subarray(0, env.points.n * 8), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, env.points.n); this.calls++; }
    gl.depthMask(true); gl.disable(gl.BLEND); if (this.ms) this.#finish(env); gl.bindVertexArray(null);
  }

  #finish(env) {
    const gl = this.gl, { ao, blur, comp } = this.pr, { w, h } = this, quad = (p, to) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : w, to ? to.h : h); gl.useProgram(p.p); };
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.one.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vao0); const go = () => { gl.drawArrays(gl.TRIANGLES, 0, 3); this.calls++; };
    if (this.aoA) {
      quad(ao, this.aoA); this.#tex(6, this.one.z); gl.uniform1i(ao.u.dt, 6); gl.uniform4f(ao.u.pj, env.P[0], env.P[5], env.P[10], env.P[14]); gl.uniform2f(ao.u.px, 1 / w, 1 / h); go();
      quad(blur, this.aoB); this.#tex(6, this.aoA.t); gl.uniform1i(blur.u.a, 6); gl.uniform1i(blur.u.k, 0); gl.uniform2f(blur.u.px, 1 / this.aoA.w, 1 / this.aoA.h); go();
    }
    quad(blur, this.blA); this.#tex(6, this.one.t); gl.uniform1i(blur.u.a, 6); gl.uniform1i(blur.u.k, 1); gl.uniform2f(blur.u.px, 1 / w, 1 / h); go();
    for (const d of [[1.4, 0], [0, 1.4], [2.6, 0], [0, 2.6]]) { const from = d[0] ? this.blA : this.blB, to = d[0] ? this.blB : this.blA; quad(blur, to); this.#tex(6, from.t); gl.uniform1i(blur.u.k, 2); gl.uniform2f(blur.u.px, d[0] / from.w, d[1] / from.h); go(); }
    quad(comp, null); this.#tex(6, this.one.t); if (this.aoB) this.#tex(7, this.aoB.t); this.#tex(8, this.blA.t); gl.uniform1i(comp.u.c0, 6); gl.uniform1i(comp.u.ao, 7); gl.uniform1i(comp.u.bl, 8); gl.uniform1f(comp.u.hasAo, this.aoB ? 1 : 0); go();
  }
}
