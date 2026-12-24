// Two people changed the same film: the window and Claude. Whatever only one of them touched is kept; where both did, mine wins.
const plain = (v) => v && typeof v === 'object' && !Array.isArray(v), same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b), ided = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => plain(x) && x.id);
export function merge(base, mine, theirs) {
    if (same(mine, base)) return theirs; if (same(theirs, base) || same(mine, theirs)) return mine;
    if (plain(mine) && plain(theirs)) { const b = plain(base) ? base : {}, o = {}; for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const v = merge(b[k], mine[k], theirs[k]); if (v !== undefined) o[k] = v; } return o; }
    if ((ided(mine) || !mine?.length) && (ided(theirs) || !theirs?.length) && (ided(mine) || ided(theirs))) { const by = (l) => new Map((l || []).map((x) => [x.id, x])), B = by(base), M = by(mine), T = by(theirs), out = []; for (const x of theirs) { const m = M.get(x.id); if (m) out.push(merge(B.get(x.id), m, x)); else if (!B.has(x.id) || !same(B.get(x.id), x)) out.push(x); } for (const x of mine) if (!T.has(x.id) && (!B.has(x.id) || !same(B.get(x.id), x))) out.push(x); return out; }
    return mine;
}
