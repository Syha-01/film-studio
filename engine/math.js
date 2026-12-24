// Small maths, and the curves everything moves on.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, k) => a + (b - a) * k;
export const lin = (t, a, b) => (b <= a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a)));
export const smooth = (k) => k * k * (3 - 2 * k);
export const rng = (seed) => { let s = (Math.floor(seed) * 2654435761 + 1) >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

export const EASE = {
    linear: (k) => k,
    ease: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2),
    out: (k) => (k >= 1 ? 1 : (1 - 2 ** (-10 * k)) / (1 - 2 ** -10)),
    in: (k) => k ** 3,
    soft: (k) => 0.5 - Math.cos(Math.PI * k) / 2,
    back: (k) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2,
    // A spring that has settled by the end, so it never keeps a frame busy
    spring: (k) => (k >= 1 ? 1 : 1 - Math.exp(-6.5 * k) * Math.cos(9.5 * k) * (1 - k)),
    hold: () => 0,
};

/* ── keys: [[time from the start of the layer, value, how it leaves], …] ── */
// "smooth" goes through its neighbours without overshooting any of them, the same curve the films' cameras use.
export function keyed(keys, t) {
    const n = keys.length; if (!n) return undefined; if (t <= keys[0][0] || n === 1) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (i < n - 2 && t >= keys[i + 1][0]) i++;
    const [ta, a, how = 'smooth'] = keys[i], [tb, b] = keys[i + 1], h = tb - ta, k = clamp((t - ta) / (h || 1));
    if (typeof a === 'string') return typeof b === 'string' && a[0] === '#' ? mixHex(a, b, how === 'smooth' ? smooth(k) : (EASE[how] || smooth)(k)) : a;
    // "flow" goes round its corners at an even pace, for a path; it starts and stops where the flowing does
    if (how === 'flow') { const bend = (i) => { const [t0, v0] = keys[i - 1], [t1, v1] = keys[i], [t2, v2] = keys[i + 1], h1 = t1 - t0 || 1e-6, h2 = t2 - t1 || 1e-6; return v1 === v0 || v2 === v1 ? 0 : ((v1 - v0) / h1 * h2 + (v2 - v1) / h2 * h1) / (h1 + h2); }, m1 = i > 0 && keys[i - 1][2] === 'flow' ? bend(i) : 0, m2 = i + 2 < n && keys[i + 1][2] === 'flow' ? bend(i + 1) : 0, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * a + (k3 - 2 * k2 + k) * h * m1 + (-2 * k3 + 3 * k2) * b + (k3 - k2) * h * m2; }
    if (how !== 'smooth') return mix(a, b, (EASE[how] || smooth)(k));
    const d = (b - a) / h, before = i > 0 && (keys[i - 1][2] ?? 'smooth') === 'smooth', after = i + 2 < n && (keys[i + 1][2] ?? 'smooth') === 'smooth';
    const slope = (d1, d2, h1, h2) => (d1 * d2 <= 0 ? 0 : (3 * (h1 + h2)) / ((2 * h2 + h1) / d1 + (h2 + 2 * h1) / d2));
    const m1 = before ? slope((a - keys[i - 1][1]) / (ta - keys[i - 1][0] || 1), d, ta - keys[i - 1][0], h) : 0, m2 = after ? slope(d, (keys[i + 2][1] - b) / (keys[i + 2][0] - tb || 1), h, keys[i + 2][0] - tb) : 0;
    const k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * a + (k3 - 2 * k2 + k) * h * m1 + (-2 * k3 + 3 * k2) * b + (k3 - k2) * h * m2;
}
/** A property of a layer at a time counted from its start. */
export const at = (o, name, t, def) => { const k = o.keys?.[name]; if (k?.length) return keyed(k, t); return o[name] ?? def; };

/* ── colours: everything is mixed as light, not as numbers ── */
export function hex(c) { if (Array.isArray(c)) return c; let s = String(c || '#000').replace('#', ''); if (s.length < 6) s = [...s].map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255 || 0).concat(s.length >= 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1); }
export const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const light = (c) => { const h = hex(c); return [toLin(h[0]), toLin(h[1]), toLin(h[2]), h[3] ?? 1]; };
export const mixHex = (a, b, k) => { const x = hex(a), y = hex(b); return '#' + [0, 1, 2].map((i) => Math.round(mix(x[i], y[i], k) * 255).toString(16).padStart(2, '0')).join(''); };

/* ── matrices, column by column ── */
export const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const ident = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export const move = (x, y, z = 0) => { const m = ident(); m[12] = x; m[13] = y; m[14] = z; return m; };
export const size = (x, y = x, z = 1) => { const m = ident(); m[0] = x; m[5] = y; m[10] = z; return m; };
export const turnX = (a) => { const c = Math.cos(a), s = Math.sin(a), m = ident(); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; };
export const turnY = (a) => { const c = Math.cos(a), s = Math.sin(a), m = ident(); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; };
export const turnZ = (a) => { const c = Math.cos(a), s = Math.sin(a), m = ident(); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; };
export const apply = (m, [x, y, z = 0]) => [0, 1, 2, 3].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
export const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export const RAD = Math.PI / 180;
