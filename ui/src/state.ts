// The film that's open, what's picked, where the playhead is, and everything that can be done to it.
import { useSyncExternalStore } from 'react';
import { merge } from '/engine/merge.js'; import { TYPES, layer as fresh, id as newId } from '/engine/schema.js'; import { at as valueAt } from '/engine/math.js'; import { before } from '/engine/cuts.js';

export type Any = any; export type Layer = Any;
export const S: Any = (window as any).studioState = { page: 'home', id: null, p: null, rev: null, base: null, media: [], versions: [], sel: [], part: null, pane: 'layer', t: 0, playing: false, zoom: 40, from: 0, mark: null, undo: [], redo: [], saved: true, films: [], ready: [], root: '', dir: '', parts: {}, fonts: [], sounds: [], templates: [], jobs: {}, say: null, dialog: null, snap: true, tab: 'parts', shelf: 'flat', over: false, loud: 1, adding: null, tick: 0, ahead: {}, library: [], app: '' };
const ears = new Set<() => void>(); let n = 0; export const bump = () => { n++; ears.forEach((f) => f()); }; const sub = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };
/** Part of the state; the component draws again only when that part is another one. */
export function use<T>(f: (s: Any) => T): T { return useSyncExternalStore(sub, () => f(S)); }
export const set = (o: Any) => { Object.assign(S, o); bump(); };

export async function api(what: string, body: Any = {}): Promise<Any> { const r = await fetch(`/api/${what}`, { method: 'POST', body: JSON.stringify(body) }); if (!r.ok) throw new Error((await r.text()) || r.statusText); return r.json(); }
let hush: Any; export function say(text: string, o: Any = {}) { clearTimeout(hush); set({ say: { text, ...o } }); if (!o.stay) hush = setTimeout(() => set({ say: null }), o.bad ? 9000 : 4200); }
export const oops = (e: Any) => say(String(e?.message || e).replace(/^Error: /, ''), { bad: true });

/* ── changing it ── */
let lastKey = '', lastAt = 0;
/** Every change goes through here. A run of changes with the same key (a drag, a slider) is one step back. */
export function edit(f: (p: Any) => Any, key = '') {
    const p = f(S.p); if (!p || p === S.p) return; const now = Date.now(); if (!key || key !== lastKey || now - lastAt > 900) { S.undo = [...S.undo.slice(-199), S.p]; } lastKey = key; lastAt = now; S.redo = []; S.p = p; S.saved = false; keep(); bump();
}
export const settle = () => { lastKey = ''; };
const clean = () => { const ids = new Set(S.p.layers.map((l) => l.id)); S.sel = S.sel.filter((i) => ids.has(i)); if (!S.sel.length) S.part = null; };
export function back() { if (!S.undo.length) return; S.redo = [...S.redo, S.p]; S.p = S.undo.at(-1); S.undo = S.undo.slice(0, -1); lastKey = ''; S.saved = false; clean(); keep(); bump(); }
export function again() { if (!S.redo.length) return; S.undo = [...S.undo, S.p]; S.p = S.redo.at(-1); S.redo = S.redo.slice(0, -1); lastKey = ''; S.saved = false; clean(); keep(); bump(); }

export const patch = (id: string, o: Any, key = '') => edit((p) => ({ ...p, layers: p.layers.map((l) => (l.id === id ? tidy({ ...l, ...o }) : l)) }), key && `${key}:${id}`);
export const patchAll = (m: Record<string, Any>, key = '') => edit((p) => ({ ...p, layers: p.layers.map((l) => (m[l.id] ? tidy({ ...l, ...m[l.id] }) : l)) }), key);
const tidy = (l: Any) => { for (const k in l) if (l[k] === undefined) delete l[k]; return l; };
export const find = (id: string | null) => S.p?.layers.find((l) => l.id === id) || null;
export const picked = () => S.p?.layers.filter((l) => S.sel.includes(l.id)) || [];
export function pick(id: string | null, o: Any = {}) { if (o.more && id) { S.sel = S.sel.includes(id) ? S.sel.filter((x) => x !== id) : [...S.sel, id]; S.part = null; } else { S.sel = id ? [id] : []; S.part = o.part || null; } S.pane = 'layer'; S.over = !!o.over; bump(); }

/* ── saving ── */
let wait: Any, going: Promise<void> | null = null;
function keep() { clearTimeout(wait); wait = setTimeout(save, 450); }
export async function save(): Promise<void> {
    clearTimeout(wait); if (going) { await going; } if (S.saved || !S.p) return; const p = S.p, id = S.id;
    going = (async () => { try { const r = await api('save', { id, p, rev: S.rev }); if (S.id !== id) return; if (r.clash) { take(r.p, r.rev); return; } S.rev = r.rev; S.base = p; if (S.p === p) { S.saved = true; bump(); } else keep(); } catch (e) { oops(`This couldn’t be saved: ${e.message}`); wait = setTimeout(save, 4000); } })(); await going; going = null;
}
/** The file on disk is another one now: Claude, or somebody, changed it. Theirs and mine are put together. */
export function take(theirs: Any, rev: string, note = false) { const mine = S.p, out = merge(S.base, mine, theirs); S.rev = rev; S.base = theirs; if (JSON.stringify(out) !== JSON.stringify(mine)) { S.undo = [...S.undo.slice(-199), mine]; S.redo = []; S.p = out; clean(); if (note) say('The film changed on disk and is up to date here. Undo takes it back.'); } S.saved = JSON.stringify(out) === JSON.stringify(theirs); if (!S.saved) keep(); bump(); }

/* ── opening ── */
export async function home() { await save(); set({ page: 'home', id: null, p: null, playing: false, sel: [], part: null, undo: [], redo: [], parts: {} }); refreshHome(); }
export async function refreshHome() { try { const r = await api('films'); const t = await api('templates'); document.title = r.name; set({ app: r.name, films: r.films, ready: r.ready, root: r.root, templates: t.templates }); } catch (e) { oops(e); } }
export async function open(id: string) {
    try { const r = await api('open', { id }); const seen = JSON.parse(localStorage.getItem('at:' + id) || 'null') || {}; const film = r.p.layers.some((l) => l.type === 'scene'); set({ page: 'film', id, p: r.p, base: r.p, rev: r.rev, media: r.media, versions: r.versions, dir: r.dir, sel: [], part: null, pane: 'layer', t: Math.min(seen.t || 0, r.p.duration), zoom: 0, from: 0, mark: null, undo: [], redo: [], saved: true, playing: false, parts: {}, ahead: {}, tab: film ? 'parts' : 'add' }); location.hash = encodeURIComponent(id); } catch (e) { oops(e); home(); }
}
export const remember = () => { if (S.id) localStorage.setItem('at:' + S.id, JSON.stringify({ t: S.t })); };
export const reloadMedia = async () => { if (S.id) set({ media: (await api('media', { id: S.id })).media }); };

/* ── layers ── */
export const rows = (p = S.p) => Math.max(0, ...p.layers.map((l) => l.row + 1));
const clash = (p: Any, row: number, a: number, b: number, but: string[] = []) => p.layers.some((l) => l.row === row && !but.includes(l.id) && l.start < b - 1e-6 && l.end > a + 1e-6);
/** A layer lands in the first row in front of the picture that has room, sounds in one of their own at the back. */
export function add(type: string, o: Any = {}, long?: number) {
    const T = TYPES[type]; let L: Any = null; edit((p) => { const a = Math.min(S.t, p.duration - 0.1), dur = long ?? (T.full ? p.duration : type === 'sound' ? 3 : 4), start = T.full && long == null ? 0 : a, end = type === 'sound' || type === 'video' ? start + dur : Math.min(p.duration, start + dur); const n = rows(p), same = (r) => p.layers.some((l) => l.row === r && (l.type === 'sound') === (type === 'sound')); let row = -1; for (let r = 0; r < n; r++) if (same(r) && !clash(p, r, start, end) && (type !== 'back' || r > 0)) { row = r; break; }
        let layers = p.layers; if (T.full && type !== 'bits') { const pics = layers.filter((l) => l.type !== 'sound' && (type !== 'world' || l.type !== 'back')), last = pics.length ? Math.max(...pics.map((l) => l.row)) + 1 : 0; row = last; layers = layers.map((l) => (l.row >= last ? { ...l, row: l.row + 1 } : l)); } else if (row < 0) { if (type === 'sound') row = n; else { row = 0; layers = layers.map((l) => ({ ...l, row: l.row + 1 })); } }
        L = fresh(type, { ...o, row, start: +start.toFixed(4), end: +end.toFixed(4) }); return { ...p, duration: Math.max(p.duration, type === 'video' || type === 'sound' ? Math.min(end, p.layers.length ? p.duration : end) : p.duration), layers: [...layers, L] }; }); if (L) pick(L.id); return L;
}
/** A thing in the round needs light and something to stand on, so the first one brings them. One step back takes both away. */
export function addRound(type: string, o: Any = {}, long?: number) {
    if (type === 'world' || S.p.layers.some((l) => l.type === 'world')) return add(type, o, long); const out = ['train', 'station', 'board', 'rockets'].includes(type), pics = S.p.layers.some((l) => l.type !== 'sound' && l.type !== 'back'); add('world', out ? (type === 'rockets' ? { sun: -12, way: 0 } : {}) : { light: 'lamps', ground: type === 'planet' ? 'none' : pics || S.p.layers.length ? 'shadow' : 'floor' }); const L = add(type, o, long ?? S.p.duration - S.t); S.undo = S.undo.slice(0, -1); return L;
}
/** Rows nobody is on close up. */
export const closeUp = (p: Any) => { const on = [...new Set(p.layers.map((l) => l.row))].sort((a: number, b: number) => a - b), m = new Map(on.map((r, i) => [r, i])); return on.every((r, i) => r === i) ? p : { ...p, layers: p.layers.map((l) => ({ ...l, row: m.get(l.row) })) }; };
const unaim = (c: Any, ids: string[]) => { const ks = c.keys?.aim, own = ks?.filter((q) => !ids.includes(q[1])); if (!ids.includes(c.aim) && own?.length === ks?.length) return c; const { aim, ...rest } = c.keys || {}, keys = own?.length ? { ...rest, aim: own } : rest; void aim; return tidy({ ...c, aim: ids.includes(c.aim) ? undefined : c.aim, keys: Object.keys(keys).length ? keys : undefined }); };
export function remove(ids = S.sel, ripple = false) { if (!ids.length) return; edit((p) => { let layers = p.layers.filter((l) => !ids.includes(l.id)); if (ripple) for (const l of p.layers.filter((x) => ids.includes(x.id))) layers = layers.map((q) => (q.row === l.row && q.start >= l.end - 1e-6 ? shift(q, -(l.end - l.start)) : q)); return closeUp({ ...p, layers, ...(p.camera ? { camera: unaim(p.camera, ids) } : {}) }); }); set({ sel: [], part: null }); }
const shift = (l: Any, d: number) => ({ ...l, start: +(l.start + d).toFixed(4), end: +(l.end + d).toFixed(4) });
const later = (keys: Any, d: number) => keys && Object.fromEntries(Object.entries(keys).map(([k, v]: Any) => [k, v.map(([t, x, e]) => (e ? [+(t - d).toFixed(4), x, e] : [+(t - d).toFixed(4), x]))]));
const runs = (l: Any) => ['video', 'sound', 'scene'].includes(l.type);
/** One layer as two, cut at t. */
export function halves(l: Any, t: number) { const d = t - l.start, a: Any = { ...l, end: t }, b: Any = { ...l, id: newId(), start: t }; delete b.cut; if (runs(l)) b.trim = +((l.trim || 0) + d * (l.speed || 1)).toFixed(4); if (l.keys) b.keys = later(l.keys, d); if (l.out) a.out = { type: 'none' }; if (l.in) b.in = { type: 'none' }; if (l.fadeOut) a.fadeOut = 0; if (l.fadeIn) b.fadeIn = 0; return [a, b]; }
export function split(all = false) { const t = +S.t.toFixed(4); edit((p) => { let hit = false; const layers = p.layers.flatMap((l) => { if ((!all && S.sel.length && !S.sel.includes(l.id)) || l.lock || t <= l.start + 0.02 || t >= l.end - 0.02) return [l]; hit = true; return halves(l, t); }); return hit ? { ...p, layers } : p; }); }
// Where a sound was cut and joined to somewhere else it would click
const join = (l: Any, k: string) => (l.type === 'sound' || l.type === 'video' ? { ...l, [k]: 0.02 } : l);
/** Takes the time between a and b out of the whole film; what follows closes up. */
export function cutOut(a: number, b: number) { const d = b - a; if (d <= 0.01) return; edit((p) => { const layers = p.layers.flatMap((l) => { if (l.end <= a + 1e-6) return [l]; if (l.start >= b - 1e-6) return [shift(l, -d)]; const out: Any[] = []; let r = l; if (l.start < a - 1e-6) { const [x, y] = halves(l, a); out.push(join(x, 'fadeOut')); r = y; } if (l.end > b + 1e-6) { const [, y] = r.start < b ? halves(r, b) : [null, r]; out.push(join(shift(out.length ? y : { ...y, id: l.id }, -d), 'fadeIn')); } return out; }); const cam = (o) => (o?.keys ? { ...o, keys: Object.fromEntries(Object.entries(o.keys).map(([k, v]: Any) => [k, v.filter(([t]) => t <= a || t >= b).map(([t, ...x]) => [t >= b ? +(t - d).toFixed(4) : t, ...x])])) } : o); return closeUp({ ...p, duration: +Math.max(0.5, p.duration - d).toFixed(4), layers, camera: cam(p.camera), look: cam(p.look) }); }); set({ mark: null, t: Math.min(a, S.p.duration), sel: [], part: null }); }
export function twice() { const ids: string[] = []; edit((p) => ({ ...p, layers: [...p.layers, ...picked().map((l) => { const d = l.end - l.start, c: Any = { ...structuredClone(l), id: newId() }; delete c.cut; ids.push(c.id); if (!clash(p, l.row, l.end, l.end + d)) return shift(c, d); c.row = rows(p); return c; })] })); set({ sel: ids, part: null }); }
let board: Any[] = []; export const copy = () => { board = structuredClone(picked()); if (board.length) say(board.length > 1 ? `${board.length} layers copied` : 'Copied'); };
export function paste() { if (!board.length) return; const a = Math.min(...board.map((l) => l.start)), ids: string[] = []; edit((p) => { let q = p; for (const l of board) { const c = { ...structuredClone(l), id: newId() }, m = shift(c, S.t - a); let r = c.row; while (clash(q, r, m.start, m.end)) r++; ids.push(m.id); q = { ...q, layers: [...q.layers, { ...m, row: r }] }; } return q; }); set({ sel: ids, part: null }); }
export function swapRow(from: number, to: number) { edit((p) => ({ ...p, layers: p.layers.map((l) => (l.row === from ? { ...l, row: to } : from < to && l.row > from && l.row <= to ? { ...l, row: l.row - 1 } : from > to && l.row >= to && l.row < from ? { ...l, row: l.row + 1 } : l)) })); }

/* ── cuts ── */
/** The layer that comes in at the cut somebody means: at an edge of what's picked, or else the one nearest the playhead. */
export function nearCut(sound = false): Any { const p = S.p, own = picked(), can = p.layers.filter((l) => (l.type === 'sound') === sound && before(p, l)), mine = own.length ? can.filter((l) => own.includes(l) || own.includes(before(p, l))) : can, d = (l: Any) => Math.abs(l.start - S.t); return (mine.length ? mine : own.length === 1 && own[0].type !== 'sound' ? own : can).sort((a: Any, b: Any) => d(a) - d(b))[0] || null; }
export const setCut = (id: string, type: string | null) => { const l = find(id); patch(id, { cut: type ? { ...(l.cut?.dur ? { dur: l.cut.dur } : {}), ...(l.cut?.all ? { all: true } : {}), type } : undefined }); };

/* ── whatever the inspector is looking at, layers and parts of films alike ── */
export type Target = { id: string; fields: Any[]; t: number; at0: number; rate: number; own: Any; val: (k: string) => Any; base: (k: string) => Any; write: (o: Any, key?: string) => void; long: number };
export function layerTarget(l: Any): Target { const T = TYPES[l.type]; return { id: l.id, fields: T.fields, t: S.t - l.start, at0: l.start, rate: 1, own: l, long: l.end - l.start, base: (k) => T.fields.find((f) => f.k === k)?.def, val: (k) => valueAt(l, k, S.t - l.start, T.fields.find((f) => f.k === k)?.def), write: (o, key) => patch(l.id, o, key) }; }
export function partTarget(l: Any, part: Any): Target { const e = l.edits?.[part.id] || {}, own = e, base = (k) => part.fields.find((f) => f.k === k)?.def, t = (S.t - l.start) * (l.speed || 1) + (l.trim || 0); return { id: l.id + '/' + part.id, fields: part.fields.filter((f) => f.kind !== 'fixed'), t, at0: l.start - (l.trim || 0) / (l.speed || 1), rate: 1 / (l.speed || 1), own, long: part.to - part.from, base, val: (k) => valueAt(e, k, t, base(k)), write: (o, key) => patchPart(l.id, part, o, key) }; }
/** A change to a part of a film. What goes back to how it was made isn't kept as a change. */
export function patchPart(id: string, part: Any, o: Any, key = '') { const l = find(id), e = { ...(l.edits?.[part.id] || {}), ...o }; for (const k in e) { const d = part.fields.find((f) => f.k === k)?.def; if (e[k] === undefined || (k !== 'keys' && JSON.stringify(e[k]) === JSON.stringify(d))) delete e[k]; } if (e.keys && !Object.keys(e.keys).length) delete e.keys; const edits = { ...(l.edits || {}) }; if (Object.keys(e).length) edits[part.id] = e; else delete edits[part.id]; patch(id, { edits }, key && `${key}:${part.id}`); }
export function worldTarget(k: 'camera' | 'look', fields: Any[]): Target { const own = S.p[k] || {}, base = (f) => fields.find((x) => x.k === f)?.def; return { id: k, fields, t: S.t, at0: 0, rate: 1, own, long: S.p.duration, base, val: (f) => valueAt(own, f, S.t, base(f)), write: (o, key) => edit((p) => ({ ...p, [k]: tidy({ ...(p[k] || {}), ...o }) }), key && `${key}:${k}`) }; }
const HALF = () => 0.5 / (S.p?.fps || 60);
/** A new value: on its keys if it has any, or for good. */
export function put(T: Target, k: string, v: Any, key = k) { const ks = T.own.keys?.[k]; if (ks?.length) { const i = ks.findIndex((q) => Math.abs(q[0] - T.t) < HALF()), n = i >= 0 ? ks.map((q, j) => (j === i ? [q[0], v, ...(q[2] ? [q[2]] : [])] : q)) : [...ks, [+T.t.toFixed(4), v]].sort((a, b) => a[0] - b[0]); T.write({ keys: { ...T.own.keys, [k]: n } }, key); } else T.write({ [k]: v }, key); }
export const keyHere = (T: Target, k: string) => T.own.keys?.[k]?.find((q) => Math.abs(q[0] - T.t) < HALF()) || null;
export function toggleKey(T: Target, k: string) { const ks = T.own.keys?.[k] || [], here = keyHere(T, k); if (here) { const n = ks.filter((q) => q !== here), keys = { ...T.own.keys, [k]: n }; if (!n.length) { delete keys[k]; T.write({ keys: Object.keys(keys).length ? keys : undefined, [k]: here[1] }); } else T.write({ keys }); } else T.write({ keys: { ...(T.own.keys || {}), [k]: [...ks, [+T.t.toFixed(4), T.val(k)]].sort((a, b) => a[0] - b[0]) } }); }
export const easeKey = (T: Target, k: string, how: string) => { const here = keyHere(T, k); if (here) T.write({ keys: { ...T.own.keys, [k]: T.own.keys[k].map((q) => (q === here ? (how === 'smooth' ? [q[0], q[1]] : [q[0], q[1], how]) : q)) } }); };
export const target = (): Target | null => { if (!S.p) return null; const l = S.sel.length === 1 ? find(S.sel[0]) : null; if (!l) return null; if (S.part) { const part = S.parts[l.id]?.find((q) => q.id === S.part); return part ? partTarget(l, part) : layerTarget(l); } return layerTarget(l); };

/* ── what comes from the other side ── */
export function listen() {
    const es = new EventSource('/events'); es.addEventListener('project', async (e: Any) => { const { id } = JSON.parse(e.data); if (id !== S.id) return; try { const r = await api('read', { id }); if (r.rev !== S.rev) take(r.p, r.rev, true); } catch {} });
    es.addEventListener('files', (e: Any) => { const { id, file } = JSON.parse(e.data); if (id !== S.id) return; reloadMedia(); window.dispatchEvent(new CustomEvent('file', { detail: file })); });
    es.addEventListener('export', (e: Any) => { const j = JSON.parse(e.data); set({ jobs: { ...S.jobs, [j.job]: { ...S.jobs[j.job], ...j } } }); if (S.dialog?.kind !== 'export') { if (j.done) say(`${j.files.length > 1 ? `${j.files.length} files are` : `${j.files[0].split('/').pop()} is`} in your Videos folder.`, { file: j.files[0], stay: true }); else if (j.failed) say(`The export didn’t finish: ${j.error}`, { bad: true }); } }); es.addEventListener('adding', (e: Any) => set({ adding: JSON.parse(e.data) })); es.addEventListener('ahead', (e: Any) => { const { id, name, at } = JSON.parse(e.data); if (id === S.id) set({ ahead: { ...S.ahead, [name]: at || true } }); });
}
export const time = (t: number, fine = true) => { const f = Math.max(0, t), m = Math.floor(f / 60), s = f - m * 60; return `${m}:${fine ? s.toFixed(2).padStart(5, '0') : String(Math.floor(s)).padStart(2, '0')}`; };
export const beatLen = () => 60 / (S.p.music?.bpm || 120);
