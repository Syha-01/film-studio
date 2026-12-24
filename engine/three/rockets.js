// Fireworks in the round. Where every spark is follows from the time alone, so any frame can be drawn on its own.
import { ENV, SURF } from './air.js'; import { at } from '../math.js'; import { def } from '../schema.js'; import { col, rand } from './stuff.js';
const SEG = 9, MOST = 300, UP = 1.15, g = (L, k, t) => at(L, k, t, def('rockets', k));
/* sparks, how soon the air stops them, fall, seconds, tail in seconds, how much of the inside is filled, twinkle, how bright */
const KIND = { peony: [260, 2.7, 0.10, 1.9, 0.16, 0.22, 0.7, 1.35], chrys: [300, 1.9, 0.13, 2.8, 0.62, 0.42, 0.6, 1.15], willow: [280, 1.30, 0.16, 5.0, 1.45, 0.60, 1, 1.0], ring: [72, 2.5, 0.09, 1.7, 0.12, 0, 0.5, 1.5] };
const SPARK = [`${ENV}layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform vec4 pt,how,look;uniform vec3 c0,c1;uniform vec2 res;uniform mat3 rot;uniform float foc,inv,fill,op,ground_;out vec3 C;out vec2 g;
 vec3 fly(float t){t=max(t,0.);if(how.y<0.){float r=clamp(1.-t/${UP.toFixed(2)},0.,1.),s=b.x;vec3 p=vec3(pt.x,mix(pt.y,ground_,r*r),pt.z);p.xz+=vec2(sin(r*9.+pt.x),cos(r*8.))*.008*pt.w+(b.yz-.5)*pt.w*.10*s;p.y-=pt.w*.10*s*s;return p;}
  float k=how.y,e=1.-exp(-k*t);float s=a.w*mix(1.,.30+.70*pow(b.x,.45),fill);vec3 p=pt.xyz+rot*a.xyz*pt.w*s*e;p.y-=pt.w*how.z*(t-e/k)*k*.62;p.x+=t*pt.w*.022;return p;}
 void main(){int i=gl_VertexID>>1;float side=float(gl_VertexID&1)*2.-1.,u=clamp(float(i-1)/${SEG}.,0.,1.),cap=i==0?1.:i==${SEG + 2}?-1.:0.;bool up=how.y<0.;float t=how.x-(up?b.x*b.x*.42:0.),life=how.w*mix(.72,1.12,b.y),q=t/life;
  if(t<0.||q>1.){gl_Position=vec4(0.,0.,-9.,1.);C=vec3(0.);g=vec2(0.);return;}
  float tail=min(look.x,t),tt=t-u*tail;vec3 p=fly(tt);vec4 A=place(p),Z=place(fly(tt+.02)),Y=place(fly(max(0.,tt-.02)));vec2 d=(Z.xy/Z.w-Y.xy/Y.w)*res;float l=length(d);d=l>1e-3?d/l:vec2(0.,1.);
  float px=max(look.w*foc/A.w,.95*res.y/1080.)*mix(1.,.55,u),thin=min(1.,look.w*foc/A.w/px*1.6);g=vec2(side,cap)*2.6;A.xy+=(vec2(-d.y,d.x)*side+d*cap)*2.6*px/res*2.*A.w;gl_Position=A;
  float hot=exp(-t*11.),turn=smoothstep(.34,.60,q);vec3 c=mix(mix(c0,c1,turn),vec3(1.,.86,.66)*1.5,hot);c=mix(c,vec3(1.,.42,.10)*.55,smoothstep(.10,.9,u)*step(.2,look.x));
  float tw=mix(1.,step(.46,h1(floor(how.x*(15.+9.*b.z))+b.y*91.))*1.7,smoothstep(.50,.80,q)*look.y),gone=1.-smoothstep(.62,1.,q),k=pow(1.-u,1.5)*gone*tw*(1.+2.2*hot);
  if(up)k=(1.-u)*(1.-b.x*.8)*.55*smoothstep(0.,.12,t);C=c*k*look.z*thin*inv*op*(gnd.a>0.&&mir>0.?1.:1.)*smoothstep(-.01*pt.w,.02*pt.w,p.y);}`,
`in vec3 C;in vec2 g;out vec4 o;void main(){o=vec4(C*exp(-dot(g,g)*.9),0.);}`];
/* What it leaves: a glow while it burns, then smoke that keeps a little of its colour */
const PUFF = [`${ENV}uniform vec4 pt;uniform vec3 rt,uq;out vec2 u;out vec3 Q;void main(){vec2 k[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(1,1),vec2(-1,-1),vec2(1,1),vec2(-1,1));u=k[gl_VertexID];Q=pt.xyz+(rt*u.x+uq*u.y)*pt.w*2.4;gl_Position=place(Q);}`,
`${ENV}${SURF}in vec2 u;in vec3 Q;out vec4 o;uniform vec3 c0;uniform vec4 how;uniform float inv,seed,op,size_;void main(){if(Q.y<0.)discard;float r=length(u)*2.4,t=how.x;vec3 lum=c0*exp(-r*r*1.5)*how.y*inv;float s=.55+.42*(1.-exp(-t*1.6));vec3 q=vec3(u*1.25+seed,seed*.37+t*.035);float n=textureLod(N,q*.55,0.).r*.6+textureLod(N,q*1.3+.3,0.).r*.4;float al=(1.-smoothstep(.25,1.15,r/s+(.5-n)*1.7))*smoothstep(.25,1.1,t)*exp(-t*.42)*.20*how.z;vec3 sm=amb(vec3(0.,.6,.4))*.85+c0*inv*how.y*1.1;o=vec4(lum+sm*al,al)*smoothstep(0.,.2*size_,Q.y)*op;}`];
const flash = (t) => (t < 0 ? 0 : Math.min(1, t / 0.07) * (0.75 * Math.exp(-t * 5) + 0.25 * Math.exp(-t * 1.5)));
function sparks(w) {
    const { K } = w, rnd = rand(7), strip = (n, dir) => { const o = []; for (let i = 0; i < n; i++) o.push(...dir(i), 0.95 + 0.08 * rnd(), rnd(), rnd(), rnd(), i); const v = K.gl.createVertexArray(), m = { v, b: [], n: 2 * (SEG + 3) }; K.each(m, 0, [4, 4], new Float32Array(o), K.gl.STATIC_DRAW); return m; };
    // Thrown evenly, as a good shell is; the order is shuffled so any first so many are even too
    const pts = [...Array(MOST).keys()].map((i) => { const y = 1 - 2 * (i + 0.5) / MOST, a = i * 2.39996, c = Math.sqrt(1 - y * y); return [c * Math.cos(a), y, c * Math.sin(a)].map((v) => v + (rnd() - 0.5) * 0.10); }); for (let i = MOST - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [pts[i], pts[k]] = [pts[k], pts[i]]; } return { ball: strip(MOST, (i) => pts[i]), hoop: strip(72, (i) => [Math.cos(i * Math.PI / 36), 0, Math.sin(i * Math.PI / 36)]) };
}
export const ROCKETS = {
    box(w, L, t) { const W = g(L, 'wide', t) / 200, H = g(L, 'high', t) / 100, R = g(L, 'big', t) / 200; return [-W - R, Math.max(0, H * 0.72 - R), -W * 0.3 - R, W + R, H * 1.15 + R, W * 0.3 + R]; },
    /** Every one that's in the air at T: when it opens, where, how wide, in what colours. */
    list(w, L, T) {
        const t = T - L.start, rate = Math.max(0.02, g(L, 'rate', 0)), W = w.stand(L, T), wide = g(L, 'wide', 0) / 200, high = g(L, 'high', 0) / 100, big = g(L, 'big', 0) / 200, kinds = (L.kind || 'mixed') === 'mixed' ? ['chrys', 'peony', 'chrys', 'willow', 'peony', 'ring'] : [L.kind], pal = [col(g(L, 'color', t)), col(g(L, 'color2', t)), col(g(L, 'color3', t))], out = [], at0 = L.at?.length ? L.at : null; const last = Math.floor((t + UP) * rate) + 1, n0 = Math.max(0, Math.floor((t - 9) * rate));
        const one = (i, when) => { const r = rand((L.seed ?? 1) * 1013 + i * 7717), s = (i * 0.618034 + r() * 0.25) % 1; const R = big * (0.72 + 0.5 * r()), p = [(s * 2 - 1) * wide, high * (0.78 + 0.34 * r()), (r() - 0.5) * wide * 0.6], kind = kinds[Math.floor(r() * kinds.length)], a = Math.floor(r() * 3), b = Math.floor(r() * 3), age = t - when; if (age < -UP || age > 9) return; const q = [0, 1, 2].map((k) => W.m[k] * p[0] + W.m[4 + k] * p[1] + W.m[8 + k] * p[2] + W.m[12 + k]); out.push({ t: age, at: q, R: R * W.k, kind, c0: kind === 'willow' ? [1, 0.43, 0.085] : pal[a], c1: kind === 'willow' ? [1, 0.36, 0.06] : pal[b], id: i, op: W.op, foot: W.m[13] }); };
        if (at0) at0.forEach((v, i) => one(i, v)); else for (let i = n0; i <= last; i++) { const r = rand((L.seed ?? 1) * 77 + i * 31); one(i, (i + 0.25 + r() * 0.5) / rate + 0.35); } return out.filter((s) => s.op > 0);
    },
    clear(w, L, t, C) {
        const { K } = w, list = this.list(w, L, C.T), inv = 1 / w.S.expo, gain = g(L, 'glow', t); if (!list.length) return; w.sparks ||= sparks(w); const P = w.prog('PUFF', PUFF), V = C.V, foc = C.res[1] / 2 / V.tan[1]; C.set(P, { inv, rt: V.right, uq: C.mir < 0 ? [V.up[0], -V.up[1], V.up[2]].map((v) => v) : V.up });
        for (const s of list) { if (s.t <= 0 || s.t > 8) continue; K.put(P, { pt: [s.at[0] + s.t * s.R * 0.022, s.at[1] - s.R * 0.04 * s.t, s.at[2], s.R], c0: s.c0, how: [s.t, flash(s.t) * 0.55 * gain, (s.kind === 'willow' ? 0.7 : 1) * g(L, 'smoke', t), 0], seed: s.id * 0.731 % 1, op: s.op, size_: s.R }); K.bare(6); }
        const Q = w.prog('SPARK', SPARK); C.set(Q, { res: C.res, foc, inv });
        for (const s of list) {
            const [n, k, fall, life, tail, fill, tw, bright] = KIND[s.kind], up = s.t < 0; if (!up && s.t > life * 1.15) continue; const y = s.id * 2.1, q = s.kind === 'ring' ? 0.5 + (s.id % 3) * 0.35 : s.id * 1.3, [a, b, c, d] = [Math.cos(y), Math.sin(y), Math.cos(q), Math.sin(q)], fat = s.R * 0.014;
            K.put(Q, { rot: new Float32Array([a, b * d, -b * c, 0, c, d, b, -a * d, a * c]), pt: [...s.at, s.R], c0: up ? [1, 0.55, 0.2] : s.c0, c1: s.c1, fill, op: s.op * gain, ground_: Math.max(0, s.foot), how: up ? [s.t + UP, -1, 0, 9] : [s.t, k, fall, life], look: up ? [0.10, 0, 4, fat * 0.7] : [tail, tw, 6.5 * bright, fat] }); K.draw(s.kind === 'ring' && !up ? w.sparks.hoop : w.sparks.ball, up ? 26 : n, K.gl.TRIANGLE_STRIP);
        }
    },
};
/** The three that light the world most just now. */
export function brightest(list, inv) { const l = list.map((s) => ({ s, f: flash(s.t) * s.R * s.R * 2.6 * (s.kind === 'willow' ? 0.7 : 1) * s.op })).filter((v) => v.f > 0.02).sort((a, b) => b.f - a.f).slice(0, 3), p = new Float32Array(9), c = new Float32Array(9); l.forEach(({ s, f }, i) => { p.set(s.at, i * 3); c.set(s.c0.map((v) => v * f * inv), i * 3); }); return { p, c }; }
