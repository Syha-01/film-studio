// What the engine asks for from outside: files, clips a frame at a time, and films that draw themselves.
import { Input, ALL_FORMATS, UrlSource, VideoSampleSink } from './media.js';
import { mixdown } from './audio.js';

export class Clip {
    constructor(url) { this.url = url; this.open = (async () => { const i = new Input({ formats: ALL_FORMATS, source: new UrlSource(url) }), v = await i.getPrimaryVideoTrack(); if (!v) throw new Error('no picture in it'); if (!(await v.canDecode())) throw new Error('can’t be read here'); this.length = await i.computeDuration(); this.sink = new VideoSampleSink(v); })(); this.open.catch(() => {}); this.now = null; this.turn = Promise.resolve(); }
    /** The frame showing at t. Asked in order it just reads on; asked for something else it starts again there. */
    at(t) { const go = this.turn.then(() => this.get(t)); this.turn = go.catch(() => {}); return go; }
    async get(t) {
        try { await this.open; } catch { return null; } if (this.done) return null; t = Math.max(0, Math.min(t, this.length - 0.001)); const n = this.now; if (n && t >= n.a - 1e-4 && t < n.b - 1e-4) return n; const step = async () => { const v = (await this.it.next()).value || null; if (this.done) { v?.close(); return null; } return v; };
        if (!this.it || !n || t < n.a - 1e-4 || t > n.b + 1.5) { await this.it?.return?.(); this.next?.close(); this.next = null; this.it = this.sink.samples(t); this.next = await step(); }
        let s = this.next, more = null; this.next = null; while (s) { more = await step(); if (!more || more.timestamp > t + 1e-4) break; s.close(); s = more; more = null; } if (!s || this.done) { s?.close(); more?.close(); return this.done ? null : n; } this.next = more; n?.image?.close?.(); const image = s.toVideoFrame(); this.now = { image, a: s.timestamp, b: more ? more.timestamp : Math.max(this.length, s.timestamp + (s.duration || 1 / 24)) }; s.close(); return this.now;
    }
    free() { this.done = true; this.turn.then(() => { this.it?.return?.(); this.next?.close(); this.now?.image?.close?.(); this.next = this.now = this.it = null; }); }
}

export class Host {
    constructor(base, o = {}) { this.base = base; this.o = o; this.clips = new Map(); this.frames = new Set(); this.buffers = new Map(); this.lengths = new Map(); this.side = o.side || (() => [1920, 1080]); this.stamp = {}; }
    url(src) { return this.base + src.split('/').map(encodeURIComponent).join('/') + (this.stamp[src] ? `?${this.stamp[src]}` : ''); }
    changed() { this.o.changed?.(); }
    length(src) { return this.buffers.get(src)?.duration || this.clips.get(src)?.length || this.clips.get(src + '|1')?.length || 0; }
    /** Two pieces of one clip that are on at once read it each for themselves. */
    clip(src, n = 0) { const k = n ? `${src}|${n}` : src; let c = this.clips.get(k); if (!c) this.clips.set(k, (c = new Clip(this.url(src)))); return c; }
    /** A film's own page, kept in a frame off to the side; it answers to window.film. Pieces of a cut film share one, unless something only read while it loads is different between them. */
    async scene(L) {
        const [w, h] = this.side(), want = L.edits || {}; let s = this.frameOf(L); if (s && (s.w !== w || s.h !== h)) { this.shut(s); s = null; }
        if (!s) for (const x of [...this.frames]) if (x.src === L.src && x.w === w && x.h === h) { try { await x.open; } catch { continue; } if (this.frames.has(x) && (x.film.heavy?.(want) ?? '') === (x.film.heavy?.(x.first) ?? '')) { s = x; break; } }
        s ||= this.frameOf(L) || this.show(L, w, h); for (const x of this.frames) if (x !== s) x.users.delete(L.id); s.users.add(L.id);
        try { await s.open; } catch { return null; } if ((s.film.heavy?.(want) ?? '') !== (s.film.heavy?.(s.first) ?? '')) { s.users.delete(L.id); if (!s.users.size) this.shut(s); this.o.again?.(L); return this.scene(L); } this.o.opened && !s.told.has(L.id) && (s.told.add(L.id), this.o.opened(L, s.film));
        const f = s.film, lock = (go) => { const r = s.turn.then(go); s.turn = r.catch(() => {}); return r; }, wear = async () => { const e = JSON.stringify(want); if (s.edits !== e) { s.edits = e; s.at = null; await f.set(want, L.added || []); } }; await lock(wear);
        const look = async (t) => { if (s.look === null) return null; s.look ||= new Clip(this.url(L.src.replace(/[^/]*$/, 'look.mp4'))); const q = await s.look.at(t); if (!q) s.look = null; return q; };
        return { canvas: f.canvas, film: f, boxes: (t) => lock(async () => { await wear(); if (parseFloat(s.at) !== t) s.at = null; return f.boxes?.(t) || []; }),
            /** Draws the moment t and hands it to take() before anybody else has a turn. */
            draw: (t, final, quick, take) => lock(async () => { await wear(); if (quick && (!f.touched || !Object.keys(f.touched(t, t + 0.02)).length)) { const q = await look(t); if (q) { take?.(q.image); return; } } const k = t + (final ? 'f' : ''); if (s.at !== k) { await f.draw(Math.max(0, Math.min(t, f.duration - 1e-4)), final); s.at = k; } take?.(f.canvas); }) };
    }
    frameOf(L) { for (const s of this.frames) if (s.users.has(L.id) && s.src === L.src) return s; return null; }
    show(L, w, h) {
        const el = document.createElement('iframe'), s = { src: L.src, el, w, h, at: null, users: new Set([L.id]), told: new Set(), first: L.edits || {}, edits: null, turn: Promise.resolve() }; el.edits = s.first; el.style.cssText = 'position:fixed;left:-9999px;top:0;width:16px;height:16px;border:0;visibility:hidden'; el.src = `${this.url(L.src)}?w=${w}&h=${h}${this.o.draft ? '&draft=1' : ''}`; this.frames.add(s);
        s.open = new Promise((ok, no) => { el.onload = async () => { try { const win = el.contentWindow; for (let i = 0; i < 1200 && !win.film && !win.broke; i++) await new Promise((r) => setTimeout(r, 50)); if (win.broke || !win.film) throw new Error(win.broke || 'it never got ready'); await win.film.ready; s.film = win.film; ok(s); this.changed(); } catch (e) { s.bad = String(e.stack || e.message || e); if (this.frames.has(s)) { this.o.broke?.(L, s.bad); this.changed(); } no(e); } }; }); s.open.catch(() => {}); document.body.append(el); return s;
    }
    shut(s) { s.look?.free(); s.el.remove(); this.frames.delete(s); }
    film(id) { for (const s of this.frames) if (s.users.has(id)) return s.film; }
    again(src) { for (const s of [...this.frames]) if (!src || s.src === src) this.shut(s); }
    /** Lets go of what the film no longer uses. */
    tidy(p) { const ids = new Set(p.layers.filter((l) => l.type === 'scene').map((l) => l.id)); for (const s of [...this.frames]) { for (const u of s.users) if (!ids.has(u)) s.users.delete(u); if (!s.users.size) this.shut(s); } const srcs = new Set(p.layers.map((l) => l.src)); for (const [k, c] of this.clips) if (!srcs.has(k.replace(/\|\d$/, ''))) { c.free(); this.clips.delete(k); } }
    free() { this.again(); this.clips.forEach((c) => c.free()); this.clips.clear(); }
    /** A sound as samples. The server hands over wav, whatever it was. */
    sound(src) { let b = this.loading?.get(src); if (!b) { (this.loading ||= new Map()).set(src, (b = (async () => { const r = await fetch(this.base.replace(/^\/p\//, '/sound/') + src.split('/').map(encodeURIComponent).join('/')); if (!r.ok) throw new Error(await r.text()); const ctx = this.ctx || (this.ctx = new OfflineAudioContext(2, 1, 48000)), v = await ctx.decodeAudioData(await r.arrayBuffer()); this.buffers.set(src, v); this.changed(); return v; })())); b.catch(() => {}); } return b; }
    async sounds(p) { await Promise.all([...new Set(p.layers.filter((l) => (l.type === 'sound' || l.type === 'video') && l.src).map((l) => l.src))].map((s) => this.sound(s).catch(() => {}))); }
    async mix(p) { await this.sounds(p); return mixdown(p, this.buffers); }
}
