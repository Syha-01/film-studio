// Type, painted once and kept: whole lines for when it stands still, and every letter on its own for when it moves.
export const FALL = '"Noto Sans", "Noto Sans Math", "Noto Sans CJK JP", "Noto Sans Symbols", "Noto Sans Symbols 2", "Noto Color Emoji", sans-serif';
const ruler = document.createElement('canvas').getContext('2d'), seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export const fontOf = (l, px) => `${l.italic ? 'italic ' : ''}${l.weight || 400} ${px}px "${l.font || 'Inter'}", ${FALL}`;
const asked = new Map();
/** Resolves once the letters can be drawn in their own font. */
export const needFont = (l) => { const f = `${l.italic ? 'italic ' : ''}${l.weight || 400} 40px "${l.font || 'Inter'}"`; if (!asked.has(f)) { const p = document.fonts.load(f, 'Ag0漢').catch(() => {}).then(() => { asked.set(f, true); }); asked.set(f, p); } return asked.get(f); };

/** *Stars* switch to the second colour, \* is a star. */
export function spans(text) { const out = [[]]; let two = false; for (let i = 0; i < text.length; i++) { const c = text[i]; if (c === '\\' && text[i + 1] === '*') { out.at(-1).push(['*', two]); i++; } else if (c === '*') two = !two; else if (c === '\n') out.push([]); else { const last = out.at(-1).at(-1); if (last && last[1] === two) last[0] += c; else out.at(-1).push([c, two]); } } return out; }

function wrap(lines, most, wide) {
    if (!most) return lines; const out = [];
    for (const l of lines) { const words = l.flatMap(([s, two]) => s.split(/(?<=\s)/).map((w) => [w, two])); let cur = [], w = 0; for (const [s, two] of words) { const k = wide(s.trimEnd()), full = wide(s); if (cur.length && w + k > most) { out.push(cur); cur = []; w = 0; } const last = cur.at(-1); if (last && last[1] === two) last[0] += s; else cur.push([s, two]); w += full; } out.push(cur); }
    return out;
}

/** Paint a block. ss is how many real pixels to one of the film's. */
export function paint(l, G, ss) {
    const S = l.size, g = ruler; ss = Math.min(ss, 4096 / Math.max(S * 1.6, 1)); g.font = fontOf(l, S); g.letterSpacing = `${l.letters || 0}px`; const wide = (s) => g.measureText(s).width; const src = l.upper ? l.text.toUpperCase() : l.text;
    const lines = wrap(spans(src), l.width, wide), lh = S * (l.gap ?? 0.98), cap = g.measureText('H').actualBoundingBoxAscent || S * 0.7, up = S * 1.06, down = S * 0.36, edge = l.line || 0, pad = Math.ceil(S * 0.10 + edge + 2), n = lines.length; const units = [], rows = []; let W = 0;
    lines.forEach((row, i) => { const text = row.map((r) => r[0]).join(''), w = Math.max(0, wide(text) - (text ? l.letters || 0 : 0)); W = Math.max(W, w); rows.push({ text, w, row, base: (i - (n - 1) / 2) * lh + cap / 2 }); });
    const x0 = (w) => (l.align === 'left' ? 0 : l.align === 'right' ? -w : -w / 2); let nw = 0, nc = 0;
    rows.forEach((r, i) => {
        r.x = x0(r.w); units.push({ kind: 'line', line: i, text: r.row, x: r.x, w: r.w, base: r.base }); let q = '', word = null; const all = [...seg.segment(r.text)].map((s) => s.segment); let col = r.row.flatMap(([s, two]) => [...seg.segment(s)].map(() => two));
        all.forEach((ch, j) => { const a = wide(q); q += ch; const b = wide(q); if (/\s/.test(ch)) { word = null; return; } const cw = wide(ch), x = r.x + b - cw; if (!word) { word = { kind: 'word', line: i, word: nw++, text: [], x, w: 0, base: r.base }; units.push(word); } const last = word.text.at(-1); if (last && last[1] === col[j]) last[0] += ch; else word.text.push([ch, col[j]]); word.w = r.x + b - word.x; units.push({ kind: 'letter', line: i, word: nw - 1, letter: nc++, text: [[ch, col[j]]], x, w: b - a, base: r.base }); });
    });
    /* pack them on one sheet */
    const H = Math.ceil((up + down + pad * 2) * ss), most = 4096; let x = 0, y = 0, wideTop = 0; for (const u of units) { u.pw = Math.ceil((u.w + pad * 2) * ss); if (u.pw > most) { u.shrink = most / u.pw; u.pw = most; } if (x + u.pw > most) { x = 0; y += H + 2; } u.sx = x; u.sy = y; x += u.pw + 2; wideTop = Math.max(wideTop, x); }
    const cw = Math.max(1, Math.min(most, wideTop)), ch = Math.max(1, y + H), cv = document.createElement('canvas'); if (ch > 8192) return ss > 0.2 ? paint(l, G, ss * Math.min(0.7, Math.sqrt(8192 / ch))) : null; cv.width = cw; cv.height = ch; const c = cv.getContext('2d');
    const put = (c, u, mode) => {
        const k = ss * (u.shrink || 1); c.save(); c.translate(u.sx + pad * k, u.sy + (pad + up) * ss); c.scale(k, ss); c.font = fontOf(l, S); c.letterSpacing = `${l.letters || 0}px`; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; let q = 0;
        for (const [s, two] of u.text) { let fill = two ? l.color2 : l.color; if (l.fade2 && !two) { const gr = c.createLinearGradient(0, -cap, 0, S * 0.06); gr.addColorStop(0, fill); gr.addColorStop(1, l.fade2); fill = gr; } if (mode === 'shade') { c.fillStyle = '#000'; c.fillText(s, q, 0); if (edge) { c.lineWidth = edge * 2; c.strokeText(s, q, 0); } } else { if (edge) { c.lineWidth = edge * 2; c.strokeStyle = l.hollow ? fill : l.lineColor; if (l.hollow) { c.lineWidth = edge; } c.strokeText(s, q, 0); } if (!(l.hollow && edge)) { c.fillStyle = fill; c.fillText(s, q, 0); } } q += c.measureText(s).width; }
        c.restore();
    };
    for (const u of units) put(c, u); const tex = G.tex(cv); let shade = null;
    if (l.shade > 0) { const k = 0.25, s2 = document.createElement('canvas'); s2.width = Math.ceil(cw * k); s2.height = Math.ceil(ch * k); const c2 = s2.getContext('2d'); c2.filter = `blur(${S * 0.045 * ss * k}px)`; c2.scale(k, k); const s1 = document.createElement('canvas'); s1.width = cw; s1.height = ch; const c1 = s1.getContext('2d'); for (const u of units) put(c1, u, 'shade'); c2.drawImage(s1, 0, 0); c2.drawImage(s1, 0, 0); shade = G.tex(s2); }
    for (const u of units) { u.uv = [u.sx / cw, u.sy / ch, u.pw / cw, H / ch]; u.box = [u.x - pad, u.base - up - pad, u.w + pad * 2, H / ss]; u.cx = u.x + u.w / 2; u.cy = u.base - cap / 2; u.home = [0, u.base - cap - S * 0.12, 0, u.base + S * 0.24]; }
    const top = rows[0].base - cap, bot = rows.at(-1).base; return { tex, shade, units, S, lh, cap, n, letters: nc, words: nw, box: [x0(W), top, W, bot - top], ss, free: () => { G.drop(tex); if (shade) G.drop(shade); } };
}

/** The signs a number is made of, each on its own. */
export function digits(l, G, ss, extra) {
    const S = l.size, g = ruler; ss = Math.min(ss, 4096 / (S * 1.6)); g.font = fontOf(l, S); g.letterSpacing = '0px'; const set = [...new Set([...'0123456789', ...extra])], cap = g.measureText('0').actualBoundingBoxAscent || S * 0.7, up = S * 1.0, down = S * 0.32, pad = Math.ceil(S * 0.08 + 2); let tab = 0; const G0 = {}; for (const c of set) { const w = g.measureText(c).width; G0[c] = { w, ink: w }; if (/\d/.test(c)) tab = Math.max(tab, w); } for (const c of '0123456789') G0[c].w = tab;
    const H = Math.ceil((up + down + pad * 2) * ss), most = 4096; let x = 0, y = 0, W = 0; for (const c of set) { const q = G0[c]; q.pw = Math.ceil((q.w + pad * 2) * ss); if (x + q.pw > most) { x = 0; y += H + 2; } q.sx = x; q.sy = y; x += q.pw + 2; W = Math.max(W, x); }
    const draw = (sh) => { const cv = document.createElement('canvas'); cv.width = W; cv.height = y + H; const c = cv.getContext('2d'); for (const ch of set) { const q = G0[ch]; c.save(); c.translate(q.sx + pad * ss, q.sy + (pad + up) * ss); c.scale(ss, ss); c.font = fontOf(l, S); c.fillStyle = sh ? '#000' : l.color; if (sh) c.filter = `blur(${S * 0.045 * ss}px)`; c.fillText(ch, (q.w - q.ink) / 2, 0); if (sh) c.fillText(ch, (q.w - q.ink) / 2, 0); c.restore(); } return G.tex(cv); };
    const tex = draw(false), shade = l.shade > 0 ? draw(true) : null; for (const c of set) { const q = G0[c]; q.uv = [q.sx / W, q.sy / (y + H), q.pw / W, H / (y + H)]; } return { tex, shade, G: G0, S, cap, up, pad, tab, h: H / ss, ss, free: () => { G.drop(tex); if (shade) G.drop(shade); } };
}
