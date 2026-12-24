// What happens when the window and Claude change the same film at once.
import { merge } from '../engine/merge.js'; import assert from 'node:assert/strict';
const base = { name: 'a', duration: 10, layers: [{ id: '1', text: 'x', x: 0 }, { id: '2', text: 'y' }, { id: '3', edits: { a: { text: 'q' } } }] };
const mine = { ...base, layers: [{ id: '1', text: 'x', x: 50 }, { id: '2', text: 'y' }, { id: '3', edits: { a: { text: 'q' }, b: { hide: true } } }, { id: '4', text: 'mine' }] }, theirs = { ...base, duration: 12, layers: [{ id: '1', text: 'claude', x: 0 }, { id: '3', edits: { a: { text: 'claude' } } }, { id: '5', text: 'theirs' }] };
assert.deepEqual(merge(base, mine, theirs), { name: 'a', duration: 12, layers: [{ id: '1', text: 'claude', x: 50 }, { id: '3', edits: { a: { text: 'claude' }, b: { hide: true } } }, { id: '5', text: 'theirs' }, { id: '4', text: 'mine' }] });
assert.deepEqual(merge(base, { ...base, name: 'm' }, { ...base, name: 't' }).name, 'm'); assert.equal(merge(base, base, theirs), theirs); assert.deepEqual(merge(base, { ...base, layers: [] }, base).layers, []);
const gone = merge(base, { ...base, layers: base.layers.slice(1) }, { ...base, layers: [{ ...base.layers[0], text: 'still wanted' }, ...base.layers.slice(1)] }); assert.equal(gone.layers[0].text, 'still wanted'); console.log('merge: fine');
