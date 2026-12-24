// Where the camera is and which way it looks. The window's map of its path uses the same sums as the picture.
import { at, clamp, smooth, EASE, RAD } from './math.js';
const LONG = 0.3, SOON = 0.05, minus = (a, b) => a.map((v, i) => v - b[i]), size = (v) => Math.hypot(...v), WAY = ['x', 'y', 'z'];
/** How far it stands back from what's at depth 0, so that one px there is one px of the film. */
export const back = (p) => p.height / 2 / Math.tan(20 * RAD);
/** Its place, in px: across, down, and away from us. */
export const eye = (p, T) => { const c = p.camera || {}; return [at(c, 'x', T, 0), at(c, 'y', T, 0), at(c, 'z', T, 0) - back(p)]; };
const leaps = (ks = []) => ks.flatMap((q, i) => (i && q[1] !== ks[i - 1][1] && (ks[i - 1][2] === 'hold' || q[0] - ks[i - 1][0] <= SOON) ? [i] : []));
/** When it's somewhere else all at once. */
export const jumps = (c) => [...new Set(WAY.flatMap((k) => leaps(c?.keys?.[k]).map((i) => c.keys[k][i][0])))].sort((a, b) => a - b);
/** The layers it looks at, at some time or other. */
export const aimed = (p) => { const c = p.camera || {}, a = new Set(c.keys?.aim?.length ? c.keys.aim.map((q) => q[1]) : [c.aim]); return p.layers.filter((l) => a.has(l.id)); };

// The way it's going, over a little more than half a second so a corner doesn't snap it round. Standing still it keeps the last way it went
function heading(p, T) {
    const ks = WAY.flatMap((k) => (p.camera.keys?.[k]?.length > 1 ? p.camera.keys[k] : [])).map((q) => q[0]); if (!ks.length) return null; const j = jumps(p.camera), a = Math.max(Math.min(...ks), ...j.filter((t) => t <= T + 1e-6)), next = j.find((t) => t > T + 1e-6), b = Math.max(a + 1e-3, Math.min(Math.max(...ks), next === undefined ? 1e9 : next - SOON)), w = Math.min(LONG, (b - a) / 2), go = (t) => { const m = clamp(t, a + w, b - w); return minus(eye(p, m + w), eye(p, m - w)); };
    let d = go(T); for (let s = 0.2; size(d) < 1 && s < b - a + 0.2; s += 0.2) { d = go(T - s); if (size(d) < 1) d = go(T + s); } return d;
}
/** Degrees to the right and down. What's set by hand is on top of what it follows. heart(L, t) is the middle of a layer. */
export function looking(p, T, heart) {
    const c = p.camera || {}, ks = c.keys?.aim, own = [at(c, 'pan', T, 0), at(c, 'tilt', T, 0)], to = (aim) => { const L = aim && aim !== 'hand' && aim !== 'path' && p.layers.find((l) => l.id === aim), d = aim === 'path' ? heading(p, T) : L ? minus(heart(L, clamp(T, L.start, L.end - 1e-3)), eye(p, T)) : null; return d && size(d) > 1e-3 ? [Math.atan2(d[0], d[2]) / RAD, clamp(Math.atan2(d[1], Math.hypot(d[0], d[2])) / RAD, -89, 89)] : [0, 0]; };
    // Between two keys it turns from the one to the other, the short way round
    let r; if (!ks?.length) r = to(c.aim); else { let i = 0; while (i < ks.length - 1 && T >= ks[i + 1][0]) i++; const [ta, a, how = 'smooth'] = ks[i], n = ks[i + 1]; r = to(a); if (n && n[1] !== a && how !== 'hold' && T > ta) { const k = (how === 'smooth' ? smooth : EASE[how] || smooth)(clamp((T - ta) / (n[0] - ta || 1))), q = to(n[1]); r = [r[0] + ((((q[0] - r[0]) % 360) + 540) % 360 - 180) * k, r[1] + (q[1] - r[1]) * k]; } }
    return [r[0] + own[0], r[1] + own[1]];
}

/** Where it jumps in the middle of a cut, each side goes on with a camera of its own: the old one past the cut, the new one before it. */
export function sides(p, t, from, to) {
    const c = p.camera || {}, A = { ...(c.keys || {}) }, B = { ...A }; let any = false; for (const [k, ks] of Object.entries(c.keys || {})) {
        const i = leaps(ks).find((n) => Math.abs(ks[n][0] - t) <= SOON); if (!i) continue; any = true; const was = ks.slice(0, i), then = ks.slice(i), one = (q) => [q[0], q[1]]; if (typeof was[0][1] === 'string') { A[k] = [...was.slice(0, -1), one(was.at(-1))]; B[k] = then; continue; }
        // It keeps the speed it had, so neither stops dead in the middle
        const o = { keys: { k: ks } }, e = was.at(-1), late = then[0][0] - e[0] <= SOON, va = late && was.length > 1 ? (e[1] - at(o, 'k', e[0] - 0.01, 0)) / 0.01 : 0, vb = then.length > 1 ? (at(o, 'k', then[0][0] + 0.01, 0) - then[0][1]) / 0.01 : 0; A[k] = [...was.slice(0, -1), [e[0], e[1], 'linear'], [to + 1, e[1] + va * (to + 1 - e[0])]]; B[k] = [[from - 1, then[0][1] - vb * (then[0][0] - from + 1), 'linear'], ...then];
    }
    return any ? [{ ...p, camera: { ...c, keys: A } }, { ...p, camera: { ...c, keys: B } }] : null;
}
