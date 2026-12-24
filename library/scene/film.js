// A film that draws itself: one moment t in, one picture out, and nothing remembered in between. Everything in it that somebody might want to change is a part.
import { SIZE, film, boxed, words, fades, num as N, media } from '/engine/film.js';
const LONG = 12, [W, H] = SIZE, K = W / 1920, Ed = film(), cv = document.getElementById('c'), gl = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }); cv.width = W; cv.height = H;
const clamp = (x) => Math.min(1, Math.max(0, x)), ss = (x, a, b) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/* ── what can be changed: id, what it is, its name in the app, when it's on screen, its settings ── */
Ed.parts([
    { id: 'title', kind: 'text', name: 'Title', from: 1.5, to: 11, timed: true, places: true, fields: [...words({ text: 'Your title', x: 0, y: -270 }), { k: 'color', label: 'Colour', kind: 'color', def: '#f7f4ee' }, media('pic', 'A picture instead'), ...fades(0.9, 0.6)] },
    { id: 'sea', kind: 'light', name: 'Sea and sky', from: 0, to: LONG, whole: true, fields: [{ k: 'sky', label: 'Sky', kind: 'color', def: '#d9703f' }, { k: 'deep', label: 'Water', kind: 'color', def: '#0c1a33' }, N('swell', 'Swell', 1, 0, 3, 0.05, { unit: '×', anim: true })] },
    { id: 'camera', kind: 'camera', name: 'Camera', from: 0, to: LONG, whole: true, fields: [N('up', 'Height', 1, 0.3, 4, 0.05, { unit: '×', anim: true })] },
]);

/* ── the picture ── */
const FRAG = `#version 300 es
precision highp float;uniform vec2 R;uniform float t,swell,up,on,open;uniform vec3 sky,deep;uniform sampler2D T;out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float w(vec2 p,float t){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p+t*.6);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 air(vec2 u){float y=u.y;vec2 d=u-vec2(.18,.05);return mix(sky,deep*1.6,smoothstep(-.02,.55,y))+vec3(1.,.72,.4)*(.9*exp(-dot(d,d)*70.)+3.*smoothstep(.034,.031,length(d)));}
vec3 see(vec2 f,float t){vec2 u=(f-.5*R)/R.y;if(u.y>0.)return air(u);float z=.12*up/max(-u.y,.0008);vec2 p=vec2(u.x*z*9.,z*9.+t*.8);float e=.05,a=w(p,t),x=(w(p+vec2(e,0),t)-a)/e,y=(w(p+vec2(0,e),t)-a)/e;vec2 r=vec2(u.x+x*.10*swell,-u.y+abs(y)*.16*swell);float g=.05+.95*pow(1.-clamp(-u.y*2.2/up,0.,1.),4.);return mix(deep*.35,air(r),g);}
void main(){vec3 c=vec3(0);const int N=8;int m=open>0.?N:1;for(int i=0;i<m;i++)c+=see(gl_FragCoord.xy+(open>0.?vec2(h(vec2(i,1)),h(vec2(i,2)))-.5:vec2(0)),t+open*float(i)/float(N));c/=float(m);vec4 q=texture(T,vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R);c=c*(1.-q.a)+q.rgb;c*=on;c+=(h(gl_FragCoord.xy+t)-.5)/255.;o=vec4(c,1);}`;
const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; }, P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}')); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(P); gl.useProgram(P);
const U = (n) => gl.getUniformLocation(P, n), rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
const over = new OffscreenCanvas(W, H), c2 = over.getContext('2d'); let marks = [], drawn = -1; Ed.maker((img) => ({ img })); // whatever pictures need to become; here they're drawn as they are
const mark = (id, x, y, w, h) => marks.push({ id, pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => [a / W * 2 - 1, b / H * 2 - 1]) }); // where a part ended up, so a click finds it

function draw(t, final) {
    marks = []; c2.clearRect(0, 0, W, H); const q = Ed.at('title', t), s = Ed.at('sea', t), a = q.hide ? 0 : ss(t, q.from, q.from + q.fi) * (1 - ss(t, q.to - q.fo, q.to));
    if (a > 0) { c2.save(); c2.globalAlpha = a; c2.translate(W / 2 + q.x * K, H / 2 + (q.y + (1 - ss(t, q.from, q.from + q.fi)) * 40) * K); c2.scale(q.scale * K, q.scale * K); const pic = Ed.pic(q.pic); if (pic) { const h = 260, w = h * pic.img.width / pic.img.height; c2.drawImage(pic.img, -w / 2, -h / 2, w, h); mark('title', W / 2 + (q.x - w / 2 * q.scale) * K, H / 2 + (q.y - h / 2 * q.scale) * K, w * q.scale * K, h * q.scale * K); } else { c2.font = '220px "Bebas Neue"'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillStyle = q.color; const L = q.text.split('\n'); let w = 0; L.forEach((l, i) => { c2.fillText(l, 0, (i - (L.length - 1) / 2) * 210); w = Math.max(w, c2.measureText(l).width); }); mark('title', W / 2 + (q.x - w / 2 * q.scale) * K, H / 2 + (q.y - L.length * 105 * q.scale) * K, w * q.scale * K, L.length * 210 * q.scale * K); } c2.restore(); }
    gl.viewport(0, 0, W, H); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, over); gl.uniform2f(U('R'), W, H); gl.uniform1f(U('t'), t); gl.uniform1f(U('swell'), s.swell); gl.uniform1f(U('up'), Ed.at('camera', t).up); gl.uniform1f(U('open'), final ? 0.5 / 60 : 0); gl.uniform1f(U('on'), ss(t, 0, 0.8) * (1 - ss(t, LONG - 1, LONG - 0.05))); gl.uniform3fv(U('sky'), rgb(s.sky)); gl.uniform3fv(U('deep'), rgb(s.deep)); gl.drawArrays(gl.TRIANGLES, 0, 3); drawn = t;
}
await document.fonts.load('220px "Bebas Neue"'); await Ed.load();
window.film = { ready: true, canvas: cv, duration: LONG, parts: Ed.list, touched: Ed.touched, heavy: Ed.heavy, set: (e) => { drawn = -1; return Ed.set(e); }, draw: async (t, final) => draw(t, final), boxes: async (t) => { if (Math.abs(t - drawn) > 1e-6) draw(t); return boxed(marks); } };
