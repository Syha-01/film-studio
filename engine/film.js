// What a film that draws itself needs to be edited: a list of its parts, and somebody to ask what each is set to now.
// A film's page puts { ready, canvas, duration, draw(t, final), set(edits), boxes(t), parts(), touched(a, b) } on window.film.
import { at as keyedAt } from './math.js'; import { Clip } from './host.js';
const box = window.frameElement, Q = new URLSearchParams(location.search);
export const SIZE = [+(Q.get('w') || 1920), +(Q.get('h') || 1080)], DRAFT = Q.get('draft') === '1';
/** Fields a line of words has. Times are seconds of the film, places are pixels of a 1920 frame from its middle. */
export const words = (o = {}) => [{ k: 'text', label: 'Words', kind: 'text', def: o.text ?? '' }, ...(o.text2 != null ? [{ k: 'text2', label: 'Second line', kind: 'text', def: o.text2 }] : []), ...(o.x != null ? [{ k: 'x', label: 'Across', kind: 'num', def: o.x, min: -1400, max: 1400, step: 1, unit: 'px', anim: true }, { k: 'y', label: 'Down', kind: 'num', def: o.y, min: -900, max: 900, step: 1, unit: 'px', anim: true }, { k: 'scale', label: 'Size', kind: 'num', def: 1, min: 0.05, max: 8, step: 0.01, unit: '×', anim: true }] : [])];
export const fades = (a, b) => [{ k: 'fi', label: 'Comes in over', kind: 'num', def: a, min: 0, max: 10, step: 0.05, unit: 's' }, { k: 'fo', label: 'Leaves over', kind: 'num', def: b, min: 0, max: 10, step: 0.05, unit: 's' }];
export const num = (k, label, def, min, max, step, o = {}) => ({ k, label, kind: 'num', def, min, max, step, ...o });
export const media = (k, label) => ({ k, label, kind: 'media', of: 'image', def: '', empty: true, tip: 'Leave it empty for the one it was made with.' });

export function film() {
    let parts = [], by = new Map(), edits = box?.edits || {}, kept = new Map(), rev = 0; const pics = new Map(); let make = null;
    const F = {
        get rev() { return rev; },
        parts(list) { parts = list; by = new Map(list.map((p) => [p.id, p])); kept.clear(); },
        /** Everything part id is set to at t: how it was made, with what was changed over it. */
        at(id, t) { const e = edits[id]; if (e?.keys && Object.keys(e.keys).length) { const o = { ...F.base(id), ...e }; for (const k in e.keys) o[k] = keyedAt(e, k, t ?? 0, o[k]); return o; } let o = kept.get(id); if (!o) kept.set(id, (o = { ...F.base(id), ...e })); return o; },
        base(id) { const p = by.get(id); if (!p) throw new Error(`the film has no part "${id}"`); return (p.base ||= { from: p.from, to: p.to, ...Object.fromEntries(p.fields.map((f) => [f.k, f.def])) }); },
        changed: (id, k) => edits[id]?.[k] !== undefined,
        /** A picture somebody chose, or nothing. */
        pic: (src) => (src ? pics.get(src)?.t || null : null),
        /** A picture, or a clip at t seconds in. */
        async show(src, t) { const q = pics.get(src); if (!q?.clip) return q?.t || null; const f = await q.clip.at(t); if (!f) return null; if (q.at !== f.a) { q.at = f.a; F.drop?.(q.t); q.t = make(f.image); q.t.w = f.image.displayWidth; q.t.h = f.image.displayHeight; } return q.t; },
        maker(f) { make = f; },
        async load() { const want = new Set(); for (const [id, e] of Object.entries(edits)) for (const f of by.get(id)?.fields || []) if (f.kind === 'media' && e[f.k]) want.add(e[f.k]); await Promise.all([...want].map((s) => { let q = pics.get(s); if (!q) { q = {}; pics.set(s, q); q.wait = (async () => { try { const url = '../../' + s.split('/').map(encodeURIComponent).join('/'); if (/\.(mp4|webm|mov|m4v|mkv)$/i.test(s)) { q.clip = new Clip(new URL(url, location.href).href); await q.clip.open; return; } const i = new Image(); i.src = url; await i.decode(); q.t = make(i); q.t.img = i; } catch { pics.delete(s); } })(); } return q.wait; })); },
        /** What's only read while the film loads: when it's another, the film has to be opened again. */
        heavy: (x) => JSON.stringify(parts.flatMap((p) => p.fields.filter((f) => f.heavy).map((f) => x?.[p.id]?.[f.k] ?? null))),
        async set(e) { edits = e || {}; kept.clear(); rev++; await F.load(); },
        list: () => parts.map(({ base, ...p }) => p),
        /** Which changes can be seen between a and b, so the rest of the film needn't be drawn again. */
        touched(a, b) { const o = {}; for (const [id, e] of Object.entries(edits)) { const p = by.get(id); if (!p || !Object.keys(e).length) continue; if (p.whole) { const { keys, ...still } = e, s = {}; for (const k in keys || {}) s[k] = Array.from({ length: Math.ceil((b - a) * 10) + 1 }, (_, i) => +keyedAt(e, k, a + i / 10, 0).toFixed(6)); const flat = Object.entries(s).filter(([k, v]) => v.some((x) => x !== (F.base(id)[k] ?? 0))); if (Object.keys(still).some((k) => still[k] !== F.base(id)[k]) || flat.length) o[id] = [still, Object.fromEntries(flat)]; } else { const from = Math.min(p.from, e.from ?? p.from) - 1.6, to = Math.max(p.to, e.to ?? p.to) + 1.6; if (from < b && to > a) o[id] = e; } } return o; },
    }; return F;
}
/** One box round everything a part drew. Points come as [x, y] in halves of the frame, y down. */
export function boxed(list) { const m = new Map(); for (const { id, pts } of list) { if (!id || pts.some((p) => !Number.isFinite(p[0] + p[1]))) continue; const b = m.get(id) || [9, 9, -9, -9]; for (const [x, y] of pts) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } m.set(id, b); } return [...m].filter(([, b]) => b[2] > -1 && b[0] < 1 && b[3] > -1 && b[1] < 1).map(([id, b]) => ({ id, pts: [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]] })); }
