// What happens over a cut. It's kept on the layer that comes in, and centred on where that one starts:
// both sides go on a little past the cut, each drawn by itself, and the two pictures are mixed here.
import { TYPES, CUTS, CUTFIELDS } from './schema.js'; import { clamp } from './math.js';
const NEAR = 0.021, seen = new WeakMap(), GO = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0], in: [1, 0], out: [-1, 0], against: [-1, 0] };
export const cutDef = (type, k) => ({ dur: CUTS[type]?.dur ?? 0.8, dir: CUTS[type]?.dir, color: type === 'flash' ? '#ffffff' : '#000000' })[k];
/** Whoever was on the row just before a layer, if they touch. */
export const before = (p, l) => p.layers.find((o) => o !== l && o.id !== l.id && o.row === l.row && !o.hidden && Math.abs(o.end - l.start) < NEAR) || null;
/** A cut can only take everything along where the things in the round are: they share one world. */
export const whole = (p, l) => !!l.cut?.all || [l, before(p, l)].some((x) => TYPES[x?.type]?.three);

/** Every cut with something going on over it, and the film with its layers standing ready for that. */
export function cuts(p) {
    let R = seen.get(p); if (R) return R; const list = [], reach = new Map(), slot = new Map(), mend = new Map(), far = (l, a, b) => { const q = reach.get(l.id) || [l.start, l.end]; reach.set(l.id, [Math.min(q[0], a), Math.max(q[1], b)]); }, off = (l, k) => mend.set(l.id, { ...(mend.get(l.id) || l), [k]: undefined });
    for (const L of p.layers) {
        const c = L.cut; if (!c?.type || !CUTS[c.type] || L.hidden) continue; const O = before(p, L), sound = L.type === 'sound', all = !sound && whole(p, L), pics = (f) => p.layers.filter((l) => !l.hidden && l.type !== 'sound' && Math.abs(f(l) - L.start) < NEAR), ins = all ? pics((l) => l.start) : [L], outs = all ? pics((l) => l.end) : O ? [O] : [], d = Math.max(0.04, c.dur ?? cutDef(c.type, 'dur')), t = L.start;
        // Never longer than what's on either side of it. With nothing before, it opens the layer instead
        const room = Math.min(...ins.map((l) => l.end - l.start)), back = outs.length ? Math.min(d / 2, ...outs.map((l) => l.end - l.start)) : 0, a = t - back, b = t + Math.min(room, outs.length ? d / 2 : d); for (const l of ins) far(l, a, l.end); for (const l of outs) far(l, l.start, b); off(L, 'in'); if (O) off(O, 'out');
        if (O && O.src === L.src && L.src) slot.set(L.id, slot.get(O.id) ? 0 : 1); list.push({ L, O, a, b, sound, all, type: c.type, kind: Object.keys(CUTS).indexOf(c.type), way: GO[c.dir || cutDef(c.type, 'dir')] || [1, 0], color: c.color || cutDef(c.type, 'color'), ins: new Set(ins.map((l) => l.id)), outs: new Set(outs.map((l) => l.id)) });
    }
    R = { list, reach, slot, p: mend.size ? { ...p, layers: p.layers.map((l) => mend.get(l.id) || l) } : p }; seen.set(p, R); return R;
}
/** How far through it is, 0 to 1. */
export const through = (c, T) => clamp((T - c.a) / Math.max(c.b - c.a, 1e-3));

/** The sounds with a cut over them, each lent the stretch it needs on either side. have(src) is how much there is. */
export function sounding(p, l, have) {
    const c = cuts(p).list; if (!c.length) return l; const into = c.find((q) => q.ins.has(l.id)), away = c.find((q) => q.outs.has(l.id)); if (!into && !away) return l; const sp = l.speed || 1, o = { ...l, lead: 0 }; if (into) { const lead = l.loop ? 0 : Math.max(0, Math.min(l.start - into.a, (l.trim || 0) / sp)); o.start = l.start - lead; o.trim = (l.trim || 0) - lead * sp; o.lead = lead; o.cutIn = Math.max(0.01, into.b - o.start); } if (away) { const left = l.loop ? 1e9 : (have - (l.trim || 0)) / sp; o.end = Math.max(l.end - 0.01, Math.min(away.b, l.start + left)); o.cutOut = Math.max(0.01, o.end - away.a); } return o;
}
export { CUTFIELDS };

/* ── the mixing ── */
export const MIX = `in vec2 v;uniform sampler2D A,B;uniform float k,asp;uniform int kind,solid_;uniform vec2 way;uniform vec3 col;uniform vec4 box;out vec4 o;
float ez(float x){return x<.5?4.*x*x*x:1.-pow(-2.*x+2.,3.)*.5;}
float sm(float a,float b,float x){return smoothstep(a,b,x);}
vec2 mir(vec2 p){return 1.-abs(mod(p,2.)-1.);}
// Two pictures that don't fill the frame are mixed in the box they share
vec4 s_(sampler2D T,vec2 p,float l){return textureLod(T,box.xy+p*box.zw,l);}
// Past its edge a full picture is mirrored, and a small one on nothing has nothing
vec4 at(sampler2D T,vec2 p,float l,bool full){if(full)return s_(T,mir(p),l);vec2 e=step(0.,p)*step(p,vec2(1.));return s_(T,p,l)*e.x*e.y;}
bool full(sampler2D T){return solid_>0||min(min(s_(T,vec2(.004),0.).a,s_(T,vec2(.996),0.).a),min(s_(T,vec2(.004,.996),0.).a,s_(T,vec2(.996,.004),0.).a))>.98;}
vec4 disc(sampler2D T,vec2 p,float r,bool f){float H=float(textureSize(T,0).y),l=max(0.,log2(r*H*.36+1e-4)-.6),n=h1(gl_FragCoord.xy)*6.283;vec4 c=vec4(0);for(int i=0;i<24;i++){float a=float(i)*2.39996+n,q=sqrt((float(i)+.5)/24.)*r;c+=at(T,p+vec2(cos(a)/asp,sin(a))*q,l,f);}return c/24.;}
void main(){vec2 p=(v-box.xy)/box.zw;float e=ez(k),bell=sin(3.14159265*k);if(kind>6&&(p.x<0.||p.y<0.||p.x>1.||p.y>1.)){o=mix(s_(A,p,0.),s_(B,p,0.),sm(0.,1.,k));return;}if(kind==0){o=mix(s_(A,p,0.),s_(B,p,0.),sm(0.,1.,k));return;}
 if(kind==1){vec4 a=s_(A,p,0.),b=s_(B,p,0.),c=vec4(col,1.)*mix(a.a,b.a,sm(.3,.7,k));o=k<.5?mix(a,c,sm(0.,.46,k)):mix(c,b,sm(.54,1.,k));return;}
 if(kind==2){float f=exp(-pow((k-.4)*7.,2.));o=mix(s_(A,p,0.),s_(B,p,0.),sm(.34,.5,k));o.rgb=o.rgb*(1.+f*1.2)+col*f*f*.62*o.a;return;}
 if(kind==3){float r=bell*bell*.085;bool fa=full(A),fb=full(B);o=mix(k<.75?disc(A,p,r,fa):vec4(0),k>.25?disc(B,p,r,fb):vec4(0),sm(.28,.72,k));return;}
 if(kind==4){float r=(abs(way.x)+abs(way.y))*.5,q=(dot(p-.5,way)+r)/(2.*r),s=.07;o=mix(s_(A,p,0.),s_(B,p,0.),1.-sm(e*(1.+s)-s,e*(1.+s),q));return;}
 if(kind==5){float q=length((p-.5)*vec2(asp,1.))/length(vec2(asp,1.)*.5),s=.012;o=mix(s_(A,p,0.),s_(B,p,0.),1.-sm(e*(1.+s)-s,e*(1.+s),q));return;}
 if(kind==6){float q=.66*fbm(p*vec2(asp,1.)*3.4+way*3.)+.34*length((p-.5)*vec2(asp,1.))/length(vec2(asp,1.)*.5),s=.10,m;q=clamp((q-.14)/.68,0.,1.);m=1.-sm(k*(1.+s)-s,k*(1.+s),q);vec4 b=s_(B,p,0.);float rim=m*(1.-m)*4.;o=mix(s_(A,p,0.),b,m);o.rgb*=1.-.35*rim;return;}
 if(kind==7){vec2 a=p-way*e,b=p-way*(e-1.);vec2 i=step(0.,a)*step(a,vec2(1.));o=i.x*i.y>.5?s_(A,a,0.):s_(B,b,0.);return;}
 if(kind==8){bool fa=full(A),fb=full(B);float q=.5-.5*cos(3.14159265*ez(k)),V=12.*pow(k<.5?k:1.-k,2.)*4.*.30,H=float(textureSize(A,0).x),j=h1(gl_FragCoord.xy);vec4 c=vec4(0);for(int i=0;i<28;i++){vec2 s=p-way*(q*4.+((float(i)+j)/28.-.5)*V*step(.002,V));vec2 g=way.x!=0.?vec2(s.x,p.y):vec2(p.x,s.y);float n=abs(floor(way.x!=0.?s.x:s.y)),l=clamp(log2(V*H/28.+1.)-.8,0.,5.);bool one=n<1.5;c+=one?(fa||n<.5?at(A,g,l,true):vec4(0)):(fb||n>3.5?at(B,g,l,true):vec4(0));}o=c/28.;return;}
 if(kind==9){bool fa=full(A),fb=full(B);float s=way.x,ka=exp(s*e*1.9),kb=exp(s*(e-1.)*1.9),V=bell*bell*.42,m=sm(.34,.66,k),j=h1(gl_FragCoord.xy),H=float(textureSize(A,0).y);vec4 a=vec4(0),b=vec4(0);for(int i=0;i<26;i++){float w=1.-V*((float(i)+j)/26.-.35);vec2 q=(p-.5)*w;float l=clamp(log2(length(q*vec2(asp,1.))*V*H/26.+1.),0.,4.);if(m<1.)a+=at(A,.5+q/ka,l,fa);if(m>0.)b+=at(B,.5+q/kb,l,fb);}o=mix(a,b,m)/26.;return;}
 if(kind==10){bool fa=full(A),fb=full(B);float t=1.5708*way.x,V=bell*bell*.55,m=sm(.42,.58,k),j=h1(gl_FragCoord.xy),z=1.+bell*.45,H=float(textureSize(A,0).y);vec4 a=vec4(0),b=vec4(0);vec2 q=(p-.5)*vec2(asp,1.)/z;for(int i=0;i<26;i++){float w=((float(i)+j)/26.-.5)*V,l=clamp(log2(length(q)*V*H/26.+1.),0.,4.);if(m<1.){float r=t*e+w;vec2 s=mat2(cos(r),-sin(r),sin(r),cos(r))*q;a+=at(A,s/vec2(asp,1.)+.5,l,fa);}if(m>0.){float r=t*(e-1.)+w;vec2 s=mat2(cos(r),-sin(r),sin(r),cos(r))*q;b+=at(B,s/vec2(asp,1.)+.5,l,fb);}}o=mix(a,b,m)/26.;return;}
 // A cube: the side that was in front turns away, and the next one comes round
 bool flat_=way.x!=0.;float h=flat_?asp*.5:.5,w=flat_?.5:asp*.5,g=flat_?way.x:way.y,D=1.9,z=-h-.55*bell,th=e*1.5707963,c=cos(th),s=sin(th);vec2 q=(p-.5)*vec2(asp,1.);float U=(flat_?q.x:q.y)*g,V=flat_?q.y:q.x;o=solid_>0?vec4(0,0,0,1):vec4(0);float px=fwidth(U)*1.2,best=1e9;
 float t=(c*D-c*z-h)/(c*D-U*s);if(c>1e-4&&t>0.){float l=(U*t-h*s)/c,m=V*t,a=sm(-px,px,h-abs(l))*sm(-px,px,w-abs(m));if(a>0.){vec2 r=vec2(l*g/(2.*h),m/(2.*w))+.5;vec4 x=s_(A,flat_?r:r.yx,clamp(.6*log2(1./max(c,.04))+.4*bell,0.,3.));x.rgb*=mix(.18,1.,c);o=mix(o,x,a);best=t;}}
 t=(s*D-s*z-h)/(s*D+U*c);if(s>1e-4&&t>0.&&t<best){float l=(U*t+h*c)/s,m=V*t,a=sm(-px,px,h-abs(l))*sm(-px,px,w-abs(m));if(a>0.){vec2 r=vec2(l*g/(2.*h),m/(2.*w))+.5;vec4 x=s_(B,flat_?r:r.yx,clamp(.6*log2(1./max(s,.04))+.4*bell,0.,3.));x.rgb*=mix(.18,1.,s);o=mix(o,x,a);}}
}`;
