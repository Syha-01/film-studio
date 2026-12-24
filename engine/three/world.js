// Everything that stands in the round shares one sky, one sun, one set of shadows and one mirror. It's in metres, up is up, and the ground is at 0;
// a hundred px of the film are a metre.
import { at, clamp, mix, lin, smooth, mul, light } from '../math.js'; import { def, TYPES } from '../schema.js'; import { kit } from './kit.js';
import { noise, PANO, LAMPS, SKY, SEA, FLOOR, OVER, sunDir, through } from './air.js';
import { WORDS } from './words.js'; import { TRAIN } from './train.js'; import { STATION, BOARD } from './built.js'; import { PLANET } from './planet.js'; import { ROCKETS, brightest } from './rockets.js'; import { MODEL } from './model.js';
export const PX = 100, STEP = 1.5; const THINGS = { solid: WORDS, train: TRAIN, station: STATION, board: BOARD, planet: PLANET, rockets: ROCKETS, model: MODEL };
export const three = (l) => !!TYPES[l.type]?.three;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/* How far the lens has to open for each height of the sun, and how much the night adds */
const HOUR = [[-20, 8.2, 1], [-11, 8, 1], [-7.5, 7, 1], [-4.6, 4.6, 0.9], [-1.8, 2.1, 0.7], [0.4, 1.2, 0.5], [1.4, 0.92, 0.3], [3.2, 0.8, 0.2], [8, 0.62, 0.05], [20, 0.46, 0], [60, 0.38, 0]];
const hour = (el) => { let i = 0; while (i < HOUR.length - 2 && el >= HOUR[i + 1][0]) i++; const a = HOUR[i], b = HOUR[i + 1], k = lin(el, a[0], b[0]); return [mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
/* Sizes of the painted sky while playing, resting and for the file: wide, tall, how many times over, how coarse the steps through a cloud are */
const SKIES = [[3072, 384, 1, 2.2], [5120, 640, 2, 1.3], [10240, 1280, 4, 1]];

export class World {
    constructor(eng) { this.e = eng; this.gl = eng.gl; this.K = kit(this.gl); this.P = {}; this.kept = new Map(); this.res = new Map(); this.R = {}; this.skies = {}; this.turn = 0; this.flat = this.K.tex(Object.assign(document.createElement('canvas'), { width: 2, height: 2 }), { mips: false }); this.noSh = this.K.shadow(4); { const c = document.createElement('canvas'); c.width = c.height = 2; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 2, 2); this.white = this.K.tex(c, { mips: false }); } }
    prog(name, src) { return (this.P[name] ||= this.K.prog(src[0], src[1], name)); }
    get N() { return (this._N ||= noise(this.K)); }
    /** Something made for a layer, until what it's made from changes. */
    hold(L, slot, key, build) { const id = `${L.id}/${slot}`; let k = this.kept.get(id); if (!k || k.key !== key) { k?.free?.(); k = build() || {}; k.key = key; this.kept.set(id, k); } return k; }
    /** Something that has to be fetched or worked out first: v is there once it's ready. */
    later(key, make, free) { let r = this.res.get(key); if (!r) { r = { v: null, bad: null, free }; r.wait = make().then((v) => { r.v = v; this.e.host.changed?.(); }, (e) => { r.bad = String(e?.message || e); this.e.host.changed?.(); }); this.res.set(key, r); } r.used = ++this.turn; if (this.res.size > 60) { const [k, o] = [...this.res].filter(([, x]) => x.v || x.bad).sort((a, b) => a[1].used - b[1].used)[0] || []; if (k && k !== key) { o.free?.(o.v); this.res.delete(k); } } return r; }
    bitmap(src) { return this.later('i:' + src + (this.e.host.stamp?.[src] || ''), async () => { const r = await fetch(this.e.host.url(src)); if (!r.ok) throw new Error(`can’t find ${src}`); const b = await r.blob(), i = /svg/.test(b.type) || /\.svg$/i.test(src) ? await (async () => { const im = new Image(); im.src = URL.createObjectURL(b); await im.decode(); const k = 1024 / Math.max(im.naturalWidth || 300, im.naturalHeight || 300), c = document.createElement('canvas'); c.width = (im.naturalWidth || 300) * k; c.height = (im.naturalHeight || 300) * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return createImageBitmap(c); })() : await createImageBitmap(b); return i; }, (i) => i?.close?.()); }
    /** Many pictures as cards of one shape. */
    pile(srcs, w, h) { return this.later(`p:${w}x${h}:${srcs.map((s) => s + (this.e.host.stamp?.[s] || '')).join('|')}`, async () => { const all = await Promise.all(srcs.map(async (s) => { const r = this.bitmap(s); await r.wait; if (!r.v) return null; const k = Math.max(w / r.v.width, h / r.v.height), c = new OffscreenCanvas(w, h), g = c.getContext('2d'), a = r.v.width * k, b = r.v.height * k; g.imageSmoothingQuality = 'high'; g.drawImage(r.v, (w - a) / 2, (h - b) / 2, a, b); return c; })); const good = all.filter(Boolean); if (!good.length) throw new Error('no pictures'); return this.K.pile(good, w, h); }, (p) => this.K.drop(p)); }
    tidy(p) { const ids = new Set(p.layers.map((l) => l.id)); for (const [k, v] of this.kept) if (!ids.has(k.split('/')[0])) { v.free?.(); this.kept.delete(k); } }

    /* ── what's there at T ── */
    sky(T) { return this.e.stack(T).find((x) => x.L.type === 'world')?.L || null; }
    level(T) { const L = this.sky(T); return L ? at(L, 'y', T - L.start, def('world', 'y')) : def('world', 'y'); }
    needs(L, T) { return (THINGS[L.type]?.needs?.(this, L, T) || []).filter((r) => r && !r.v && !r.bad); }
    /** Why a thing can't be drawn, if it can't. */
    trouble(L) { return (THINGS[L.type]?.needs?.(this, L, this.now?.S?.t ?? 0) || []).map((r) => r?.bad).find(Boolean) || null; }
    /** How the air is at T. */
    air(T, L = this.sky(T)) {
        const t = L ? T - L.start : 0, g = (k) => (L ? at(L, k, t, def('world', k)) : def('world', k)), lamps = !L || (L.light || 'sky') === 'lamps', el = g('sun'), S = { L, lamps, el: lamps ? clamp(L ? el : 38, 8, 85) : el, az: L ? g('way') : -42 + 180, ground: L ? L.ground || def('world', 'ground') : 'none', show: !!L && !lamps && L.back !== false, t };
        if (lamps && L && L.sun === undefined && !L.keys?.sun) S.el = 38; if (lamps && L && L.way === undefined && !L.keys?.way) S.az = 138; const [auto, night] = hour(el); S.expo = (lamps ? 1 : auto) * g('expo'); S.night = lamps ? 0 : night; S.sun = sunDir(S.el, S.az);
        const key = light(L?.key || def('world', 'key')), room = lamps ? g('fill') : 0; S.key = key.slice(0, 3); S.room = [0.30, 0.32, 0.36].map((v) => v * room); S.sunC = lamps ? S.key.map((v) => v * 2.9 * g('strong')) : through(S.sun).map((v) => v * 22); S.cover = 0.30 + 0.52 * g('cover'); if (g('cover') <= 0) S.cover = 0; S.high = g('high'); S.drift = 2600 + (L?.seed ?? 1) * 7919 % 60000 + t * 9 * (L?.drift ?? 1); S.calm = g('calm'); S.gloss = g('gloss'); S.fog = lamps ? 0 : 1 / 14000 * g('fog') ** 2 * 1.4 + 1e-7; S.stars = lamps ? 0 : g('stars') * smooth(clamp((-3 - el) / 6)); const deep = light(L?.deep || def('world', 'deep')), paint = light(L?.paint || def('world', 'paint')); S.deep = deep.slice(0, 3); S.paint = paint.slice(0, 3);
        const up = S.sunC.map((v) => v * Math.max(0, S.sun[1]) * 0.42); S.gnd = S.ground === 'sea' ? [S.deep[0] * 0.3 * up[0], S.deep[1] * 0.3 * up[1], S.deep[2] * 0.3 * up[2], 0.55] : S.ground === 'floor' ? [...S.paint.map((v, i) => v * (up[i] + (lamps ? S.room[i] * 1.2 : 0.12 / S.expo))), 0.06 + 0.4 * S.gloss] : [S.room[0] * 0.25, S.room[1] * 0.25, S.room[2] * 0.25, lamps ? 0.30 : 0.35]; return S;
    }
    /** The sky, painted every second and a half and melted from one into the next. A lamp-lit room is painted once. */
    paint(T, quality) {
        const S = this.air(T), { gl, K } = this, id = S.L?.id || '-'; let q = quality; const [PW, PH, soft, far] = S.lamps ? [1024, 128, 1, 1] : SKIES[q], size = `${S.lamps ? 'lamps' : q}|${id}`; if (!this.skies[size]) { const same = Object.entries(this.skies).filter(([k]) => k.split('|')[0] === size.split('|')[0]).sort((a, b) => a[1].used - b[1].used); if (same.length > 1) { same[0][1].a.forEach((x) => K.drop(x)); delete this.skies[same[0][0]]; } } const sl = (this.skies[size] ||= { used: 0, a: [0, 1].map(() => K.target(gl.RGBA16F, PW, PH, { mips: 9, round: true })), is: ['', ''] });
        sl.used = ++this.turn; const name = (X) => (X.lamps ? JSON.stringify([X.sun, X.key, X.room]) : JSON.stringify([X.sun, X.cover, X.high, X.night, Math.round(X.drift)].flat().map((v) => +v.toFixed(5)))), one = (i, X) => {
            const is = name(X); if (sl.is[i] === is) return; if (sl.is[1 - i] === is) { [sl.a[i], sl.a[1 - i]] = [sl.a[1 - i], sl.a[i]]; [sl.is[i], sl.is[1 - i]] = [sl.is[1 - i], sl.is[i]]; return; } sl.is[i] = is; const r = sl.a[i], P = X.lamps ? this.prog('LAMPS', LAMPS) : this.prog('PANO', PANO); void this.N; K.to(r); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); K.use(P, { sun: X.sun, key: X.key.map((v) => v * 2.2), room: X.room, part: 1 / soft, N: this.N, cover: X.cover, drift: X.drift, high: X.high, nightK: X.night, nightT: [0.0011, 0.0026, 0.0088], nightH: [0.0060, 0.0130, 0.0250], mie: 1, far }); for (let n = 0; n < soft; n++) { K.put(P, { seed: n + 1 }); K.bare(3); } gl.disable(gl.BLEND); K.mip(r);
        };
        if (S.lamps) { one(0, S); this.now = { S, pan0: sl.a[0], pan1: sl.a[0], panK: 0, lodK: Math.log2(PW / 10240) }; return S; }
        const b = Math.floor(S.t / STEP + 1e-6), t0 = S.L.start, A = this.air(t0 + b * STEP, S.L), B = this.air(Math.min(t0 + (b + 1) * STEP, Math.max(S.L.end, T) - 1e-3), S.L), i = ((b % 2) + 2) % 2; one(i, A); one(1 - i, B); this.now = { S, pan0: sl.a[i], pan1: sl.a[1 - i], panK: name(A) === name(B) ? 0 : clamp(S.t / STEP - b), lodK: Math.log2(PW / 10240) }; return S;
    }

    /* ── where a thing stands ── */
    /** Its own metres into the world's, how much of it shows, and how big it is just now. */
    stand(L, T, plain = false) {
        const Y = THINGS[L.type], t = T - L.start, g = (k, d) => at(L, k, t, d), box = Y.box(this, L, t) || [-1, 0, -1, 1, 2, 1], tall = Math.max(0.5, box[4] - Math.min(0, box[1])), p = plain ? { dx: 0, dy: 0, s: 1, rx: 0, op: 1 } : this.e.pose(L, t, tall * PX * g('scale', 1)), h = plain ? { x: 0, y: 0, s: 1, r: 0 } : this.e.held(L, t, L.end - L.start), s = g('scale', 1) * h.s * p.s * (1 + 0.05 * (plain ? 0 : this.e.beat(L, T))), R = Math.PI / 180;
        const a = (g('tiltY', 0) + (h.ry || 0)) * R, b = (g('tiltX', 0) + p.rx) * R, r = (g('rot', 0) + h.r) * R, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cr = Math.cos(r), sr = Math.sin(r), o = [(g('x', 0) + h.x + p.dx) / PX, (g('up', 0) - h.y - p.dy) / PX + (Y.pivot?.(this, L, t) || 0) * s, -g('depth', 0) / PX];
        const Ry = (v) => [ca * v[0] - sa * v[2], v[1], sa * v[0] + ca * v[2]], Rx = (v) => [v[0], cb * v[1] + sb * v[2], -sb * v[1] + cb * v[2]], X = Ry(Rx([cr, -sr, 0])), Y2 = Ry(Rx([sr, cr, 0])), Z = Ry(Rx([0, 0, 1])); return { m: new Float32Array([...X.map((v) => v * s), 0, ...Y2.map((v) => v * s), 0, ...Z.map((v) => v * s), 0, ...o, 1]), X, Y: Y2, Z, o, k: s, op: clamp(g('opacity', 1) * p.op), box };
    }
    /** A point of the world in a thing's own metres. */
    static into(W, q) { const d = [q[0] - W.o[0], q[1] - W.o[1], q[2] - W.o[2]], k = 1 / (W.k || 1e-6); return [dot(d, W.X) * k, dot(d, W.Y) * k, dot(d, W.Z) * k]; }
    corners(W) { const [a, b, c, d, e, f] = W.box, o = []; for (const x of [a, d]) for (const y of [b, e]) for (const z of [c, f]) o.push([0, 1, 2].map((i) => W.m[i] * x + W.m[4 + i] * y + W.m[8 + i] * z + W.m[12 + i])); return o; }
    middle(L, T) { const W = this.stand(L, T, true), [a, b, c, d, e, f] = W.box, x = (a + d) / 2, y = (b + e) / 2, z = (c + f) / 2; return [0, 1, 2].map((i) => W.m[i] * x + W.m[4 + i] * y + W.m[8 + i] * z + W.m[12 + i]); }

    /* ── once a frame: the light, the shadows, and the world upside down for the ground to mirror ── */
    frame(T, V, o, sheets) {
        const { gl, K, e } = this, w = e.cv.width, h = e.cv.height, q = o.quick ? 0 : e.top ?? 1; if (this.R.w !== w || this.R.h !== h) { [this.R.world, this.R.refl, ...(this.R.on || new Map()).values()].forEach((x) => x && K.drop(x.t ? x : { f: x })); const rw = Math.round(w * 0.583), rh = Math.round(h * 0.583); this.R = { w, h, world: K.target(gl.RGBA16F, w, h, { depth: true, linear: false }), refl: K.target(gl.RGBA16F, rw, rh, { depth: true, mips: 7 }), on: new Map() }; }
        this.R.sh ||= K.shadow(2048); gl.disable(gl.BLEND); const S = (this.S = this.paint(T, q)), n = this.now, all = e.stack(T).map((x) => x.L).filter((l) => l.type !== 'world' && three(l)), list = []; for (const L of all) if (L.type === 'rockets') list.push(...ROCKETS.list(this, L, T)); const fw = brightest(list, 1 / S.expo);
        this.env = { N: this.N, pan0: n.pan0, pan1: n.pan1, panK: n.panK, lodK: n.lodK, expo: S.expo, ambK: S.lamps ? 0.30 : 1, sunD: S.sun, sunC: S.sunC, gnd: S.gnd, fogD: S.fog, fogM: S.lamps ? 0 : 1, moonC: [0.004, 0.007, 0.014].map((v) => v * S.night), fwP: fw.p, fwC: fw.c, shT: this.noSh, shK: 0, shS: 0.05, shJ: [0, 0], SH: V.vp, thin: 1, inv: 1 / S.expo };
        const cast = all.filter((L) => L.type !== 'rockets').map((L) => ({ L, W: this.stand(L, T) })).filter((x) => x.W.op > 0.02);
        if (cast.length && S.sun[1] > 0.005 && Math.max(...S.sunC) > 0.02) {
            const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const { W } of cast) for (const c of this.corners(W)) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c[i]); hi[i] = Math.max(hi[i], c[i]); } const eye = V.eye, near = Math.min(60, Math.max(6, Math.hypot(...lo.map((v, i) => clamp(eye[i], v, hi[i]) - eye[i])) * 1.15)), m = add(eye, norm([V.fwd[0], V.fwd[1] * 0.3, V.fwd[2]]), near + 26), far = 95; for (let i = 0; i < 3; i++) { lo[i] = clamp(lo[i], m[i] - far, m[i] + far); hi[i] = clamp(hi[i], m[i] - far, m[i] + far); } const c = lo.map((v, i) => (v + hi[i]) / 2), r = Math.max(0.5, Math.hypot(...lo.map((v, i) => hi[i] - v)) / 2) * 1.03, s = S.sun, x = norm(cross([0, 1, 0], s)), y = cross(s, x), z = r + 160;
            // Held to its own grid, or the edges of the shadows would swim as the camera goes
            const g = 2 * r / 2048, cx = Math.round(dot(c, x) / g) * g, cy = Math.round(dot(c, y) / g) * g, M = new Float32Array([x[0] / r, y[0] / r, -s[0] / z, 0, x[1] / r, y[1] / r, -s[1] / z, 0, x[2] / r, y[2] / r, -s[2] / z, 0, -cx / r, -cy / r, dot(c, s) / z, 1]);
            K.to(this.R.sh); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4); const C = { V: { ...V, vp: M }, mir: 1, T, S, dark: true }; for (const { L, W } of cast) this.solid(L, W, C); gl.disable(gl.POLYGON_OFFSET_FILL); this.env.shT = this.R.sh; this.env.SH = M; this.env.shK = 1; this.env.shS = g; this.shR = r;
        }
        if (S.ground === 'sea' || (S.ground === 'floor' && S.gloss > 0)) { const r = this.R.refl; K.to(r); gl.disable(gl.BLEND); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const C = { V, mir: -1, T, S, res: [r.w, r.h] }; if (!S.lamps) this.heaven(C); else if (S.L) { /* lamps show in a shiny floor by themselves */ } gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); for (const { L, W } of cast) this.solid(L, W, C); if (sheets) { gl.enable(gl.BLEND); gl.depthMask(false); sheets(r); } this.veils(all, C); K.mip(r); }
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    }
    /** What a program needs of where the camera is. */
    view(C) { const { V, mir } = C; return { VP: V.vp, eye: [V.eye[0], V.eye[1] * mir, V.eye[2]], mir, time: C.T + 40 }; }
    solid(L, W, C) { this.gl.disable(this.gl.BLEND); const env = C.dark ? { ...this.env, shT: this.noSh, shK: 0 } : this.env; THINGS[L.type].solid?.(this, L, C.T - L.start, { ...C, W, at: W.m, thin: C.mir < 0 || C.dark ? W.op : 1, set: (P, ...o) => this.K.use(P, env, this.view(C), { at: W.m, thin: C.mir < 0 || C.dark ? W.op : 1 }, ...o) }); }
    veils(all, C) { const { gl } = this; let any = false; for (const L of all) { const Y = THINGS[L.type]; if (!Y.clear) continue; if (!any) { any = true; gl.enable(gl.BLEND); gl.depthMask(false); } gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const W = this.stand(L, C.T); if (W.op > 0.002) Y.clear(this, L, C.T - L.start, { ...C, W, at: W.m, set: (P, ...o) => this.K.use(P, this.env, this.view(C), { at: W.m, thin: 1, op: C.mir < 0 ? W.op : 1 }, ...o) }); } if (any) { gl.depthMask(true); gl.disable(gl.BLEND); } }
    heaven(C) { const { gl, S } = this, { V } = C, dip = S.sunC; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); this.K.use(this.prog('SKY', SKY), this.env, this.view(C), { right: V.right, up: V.up, fwd: V.mid, tan_: V.tan, disc: 0.9 * Math.PI / 180, discC: dip.map((v) => v * 7), starK: S.stars * 0.9 }); this.K.bare(3); }
    ground(C) { const { S, K } = this, r = this.R.refl, o = { refl: r, res: [C.V.w, C.V.h] }; if (S.ground === 'sea') { K.use(this.prog('SEA', SEA), this.env, this.view(C), o, { calm: S.calm, deep: S.deep }); K.bare(6); } else if (S.ground === 'floor' || S.ground === 'shadow') { K.use(this.prog('FLOOR', FLOOR), this.env, this.view(C), o, { paint: S.paint, gloss: S.gloss, only: S.ground === 'shadow' ? 1 : 0, room: S.show ? 0 : 60 }); K.bare(6); } }

    /** Some layers that follow each other, drawn and laid on the film. The depth is kept, so later ones know what stands in front of them. */
    draw(run, T, V, into, i, first) {
        const { gl, K, S } = this, R = this.R, C = { V, mir: 1, T, S, res: [V.w, V.h] }, a = i * 2.4 + 1, k = Math.sqrt((i + 0.5) / 16); this.env.shJ = [Math.cos(a) * k * 0.0011, Math.sin(a) * k * 0.0011];
        const start = (deep) => { K.to(R.world); gl.disable(gl.BLEND); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | (deep ? gl.DEPTH_BUFFER_BIT : 0)); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); }, lay = (op) => { gl.bindFramebuffer(gl.FRAMEBUFFER, into.f); gl.viewport(0, 0, into.w, into.h); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); K.use(this.prog('OVER', OVER), { T: R.world, expo: S.expo, film: S.lamps ? 0 : 1, op, sat: S.lamps ? 1 : 1.08 }); K.bare(3); };
        start(first); const sky = run.find((l) => l.type === 'world'), things = run.filter((l) => l !== sky && THINGS[l.type]).map((L) => ({ L, W: this.stand(L, T) })).filter((x) => x.W.op > 0.002); if (sky && S.L === sky) { if (S.show) { this.heaven(C); gl.enable(gl.DEPTH_TEST); } }
        for (const { L, W } of things) if (W.op > 0.998) this.solid(L, W, C); if (sky && S.L === sky) { gl.enable(gl.DEPTH_TEST); this.ground(C); } this.veils(things.filter((x) => x.W.op > 0.998).map((x) => x.L), C); const fade = sky ? at(sky, 'opacity', T - sky.start, 1) : 1; lay(fade);
        for (const { L, W } of things) if (W.op <= 0.998) { start(false); this.solid(L, W, C); this.veils([L], C); lay(W.op); }
        gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    }
    /** The film's own picture together with our depth, for a flat thing that can pass behind a round one. */
    behind(into) { let f = this.R.on.get(into); if (!f) { f = this.K.frame(into.t, this.R.world.d); this.R.on.set(into, f); } return f; }
    free() { for (const v of this.kept.values()) v.free?.(); for (const r of this.res.values()) if (r.v) r.free?.(r.v); }
}
export { mul };
