// Draws the film in the window. The sound keeps the time; the picture follows it as well as it can.
import { Engine } from '/engine/engine.js'; import { Host } from '/engine/host.js'; import { schedule } from '/engine/audio.js'; import { apply } from '/engine/math.js'; import { TYPES } from '/engine/schema.js'; import { S, set, bump, oops, say, remember, find, type Any } from './state';
const WIDE = 1280;
class Player {
    cv: HTMLCanvasElement | null = null; eng: Any = null; host: Any = null; pid: string | null = null; busy = false; dirty = true; boxes: Any[] = []; boxesFor = ''; ctx: AudioContext | null = null; gain: GainNode | null = null; stopSound: Any = null; t0 = 0; w0 = 0; rest: Any = 0; heardP: Any = null; ms: number[] = []; loops = 0; opening = new Set<string>(); warmed = new Set<string>(); soon: Any = 0;
    side = () => { const p = S.p, k = Math.min(1, WIDE / Math.max(p.width, p.height)); return [Math.round(p.width * k / 8) * 8, Math.round(p.height * k / 4) * 4]; };
    /** The canvas is on the page: everything starts here. */
    attach(cv: HTMLCanvasElement) {
        this.cv = cv; this.pid = S.id; this.host = new Host(`/p/${encodeURIComponent(S.id)}/`, { draft: true, side: this.side, changed: () => { this.dirty = true; bump(); }, broke: (L, e) => { this.opening.delete(L.id); say(`${L.name || 'The scene'} can’t be drawn: ${String(e).split('\n')[0]}`, { bad: true, stay: true }); console.error(e); }, opened: (L, f) => { this.opening.delete(L.id); S.parts = { ...S.parts, [L.id]: f.parts?.() || [] }; this.dirty = true; bump(); }, again: (L) => { this.opening.add(L.id); bump(); } }); for (const l of S.p.layers) if (l.type === 'scene') this.opening.add(l.id);
        try { this.eng = new Engine(cv, this.host); } catch (e) { oops(`This computer’s graphics can’t draw it: ${e.message}`); return; } this.dirty = true; const go = () => { if (this.cv !== cv) return; requestAnimationFrame(go); this.beat(); }; requestAnimationFrame(go); this.host.sounds(S.p).then(() => bump()); (window as Any).player = this;
    }
    drop() { this.pause(); clearTimeout(this.soon); this.warmed.clear(); this.cv = null; this.host?.free(); this.eng?.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.eng = null; this.host = null; }
    now() { if (!S.playing) return S.t; return this.w0 + this.ctx!.currentTime - (this.ctx!.outputLatency || 0) - this.t0; }
    beat() {
        if (!this.eng || !S.p) return; if (S.playing) { const t = this.now(), end = S.mark && S.mark[1] > S.mark[0] && this.loops ? S.mark[1] : S.p.duration; if (t >= end) { if (this.loops) { this.jump(S.mark ? S.mark[0] : 0); return; } this.pause(); S.t = S.p.duration; bump(); return; } S.t = Math.max(0, t); this.dirty = true; bump(); }
        if (S.p !== this.heardP) { this.heardP = S.p; this.dirty = true; this.host.sounds(S.p).then(() => bump()); if (S.playing) this.resound(); } if (this.dirty && !this.busy) this.draw();
    }
    async draw(fine = false) {
        const p = S.p, T = Math.min(S.t, p.duration - 1e-3), a = performance.now(); this.busy = true; this.dirty = false; try { const [w, h] = this.side(); this.eng.set(p); this.eng.size(w, h); this.host.tidy(p); const quick = !fine, round = p.layers.some((l) => TYPES[l.type]?.three && T >= l.start && T < l.end); await this.eng.render(T, quick ? { final: false, samples: round ? (S.playing ? 2 : 4) : 1, quick: true } : { final: true, samples: undefined, stale: () => S.p !== p || (Math.abs(S.t - T) > 1e-4 && T < p.duration - 0.01) });
            if (!fine) { this.ms.push(performance.now() - a); if (this.ms.length > 40) this.ms.shift(); } clearTimeout(this.rest); if (!S.playing) { if (!fine) this.rest = setTimeout(() => { if (!this.busy && !this.dirty && !S.playing && this.eng) this.draw(true); }, 140); this.look(T, p); } } catch (e) { console.error(e); } this.busy = false; if (fine) this.ahead();
    }
    /** While nobody's doing anything, the 3D scenes that come later are made ready, one at a time. */
    ahead() { clearTimeout(this.soon); const next = S.p?.layers.find((l) => TYPES[l.type]?.three && !l.hidden && !this.warmed.has(l.id)); if (!next) return; this.soon = setTimeout(async () => { if (this.busy || this.dirty || S.playing || !this.eng) return; this.busy = true; for (const l of S.p.layers) if (TYPES[l.type]?.three && Math.abs(l.start - next.start) < 0.05) this.warmed.add(l.id); try { await this.eng.warm(next.start + 0.02); } catch (e) { console.error(e); } this.busy = false; if (!this.dirty) this.ahead(); }, 500); }
    /** Where everything on screen is, for clicking on. */
    async look(T: number, p: Any) { const k = T + '|' + (p === (this as Any).bp); (this as Any).bp = p; if (k === this.boxesFor) return; this.boxesFor = k; try { const b = await this.eng.where(T); if (S.p === p) { this.boxes = b; bump(); } } catch (e) { console.error(e); } }
    /** Asks for another look once the picture has settled. */
    fresh() { this.boxesFor = ''; this.dirty = true; }
    async play() {
        if (S.playing || !S.p) return; this.ctx ||= new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' }); if (!this.gain) { this.gain = this.ctx.createGain(); this.gain.connect(this.ctx.destination); } this.gain.gain.value = S.loud; await this.ctx.resume(); if (S.t >= S.p.duration - 0.05) S.t = 0; clearTimeout(this.rest); await this.host.sounds(S.p); this.start(); set({ playing: true });
    }
    start() { this.stopSound?.(); this.w0 = S.t; this.t0 = this.ctx!.currentTime + 0.06; this.stopSound = schedule(this.ctx, this.gain, S.p, S.t, this.t0, this.host.buffers); }
    resound() { S.t = Math.max(0, this.now()); this.start(); }
    pause() { if (!S.playing) return; const t = Math.max(0, this.now()); this.stopSound?.(); this.stopSound = null; const f = S.p?.fps || 60; set({ playing: false, t: Math.min(S.p?.duration ?? t, Math.round(t * f) / f) }); this.fresh(); remember(); }
    toggle() { if (S.playing) this.pause(); else this.play(); }
    jump(t: number) { const f = S.p.fps; S.t = Math.min(S.p.duration, Math.max(0, Math.round(t * f) / f)); this.dirty = true; if (S.playing) this.start(); else remember(); bump(); }
    loud(v: number) { set({ loud: v }); if (this.gain) this.gain.gain.value = v; }
    /** What's under a point, in px from the middle of the film: what's in front first, and the smallest part of a film. */
    hit(x: number, y: number) { const on = (b) => { let c = false; const q = b.hull || b.pts; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [xi, yi] = q[i], [xj, yj] = q[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }, area = (b) => Math.abs((b.pts[1][0] - b.pts[0][0]) * (b.pts[3][1] - b.pts[0][1]) - (b.pts[1][1] - b.pts[0][1]) * (b.pts[3][0] - b.pts[0][0])); const all = this.boxes.filter((b) => on(b) && !find(b.id)?.lock), first = all.find((b) => !['scene', 'back', 'bits', 'rockets'].includes(find(b.id)?.type)), parts = all.filter((b) => b.part).sort((a, b) => area(a) - area(b)); return first || parts[0] || null; }
    /** How far a layer moves on screen for one px of its own. */
    per(L: Any) { const V = { cam: this.eng.camera(S.t), flat: this.eng.camera(S.t, { flat: true }) }, o = (x, y) => { const { keys, ...r } = L, c = apply(this.eng.matrix({ ...r, x, y }, S.t, V), [0, 0]); return [c[0] / c[3] * S.p.width / 2, -c[1] / c[3] * S.p.height / 2]; }, a = o(0, 0), b = o(100, 0), c = o(0, 100); return [[(b[0] - a[0]) / 100, (b[1] - a[1]) / 100], [(c[0] - a[0]) / 100, (c[1] - a[1]) / 100]]; }
    async still(wide = 0) { const j = await this.eng.jpeg(wide || this.cv!.width, 0.93); return j; }
}
export const player = new Player();
