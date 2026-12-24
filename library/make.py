#!/usr/bin/env python3
"""Every sound in the library, made from nothing: python3 library/make.py. Each one lands on its `hit`, so it can be put on a beat."""
import json, os, subprocess, tempfile, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sounds'); rnd = np.random.default_rng(7); LIST = []
T = lambda s: np.arange(int(s * SR)) / SR
noise = lambda s: rnd.standard_normal((int(s * SR), 2))
def filt(x, f, kind='low', o=2): return sosfilt(butter(o, np.clip(f, 15, SR * .49), kind, fs=SR, output='sos'), x, axis=0)
def sweep(n, f, q=.6):
    """Noise through a band that moves: f(k) is its middle, k running 0 to 1. A state variable filter, a sample at a time."""
    x = rnd.standard_normal((n, 2)); y = np.zeros((n, 2)); lo = np.zeros(2); bp = np.zeros(2); g = 2 * np.sin(np.pi * np.clip(f(np.linspace(0, 1, n)), 20, SR / 6.5) / SR)
    for i in range(n): lo = lo + g[i] * bp; hi = x[i] - lo - q * bp; bp = bp + g[i] * hi; y[i] = bp
    return y
def fall(f0, f1, d, k, bend=28): t = T(d); return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * bend)) / SR) * np.exp(-t * k)
def st(x, w=0.): return np.stack([x * (1 - w), x * (1 + w)], 1) if x.ndim == 1 else x
def mix(*xs):
    n = max(int(a * SR) + len(x) for a, x in xs); o = np.zeros((n, 2))
    for a, x in xs: i = int(a * SR); o[i:i + len(x)] += st(x)
    return o
def room(x, d=1.6, wet=.25, dark=5200): n = int(d * SR); ir = filt(rnd.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 6.9 / d)[:, None], dark); ir /= np.sqrt((ir ** 2).sum(0)); x = st(x); w = np.stack([fftconvolve(x[:, c], ir[:, c]) for c in (0, 1)], 1); w[:len(x)] = w[:len(x)] * wet + x; w[len(x):] *= wet; return w
def out(file, name, group, x, hit=0., top=.8):
    x = filt(st(x), 22, 'high'); x = x / np.abs(x).max() * top; n = int((.0004 if group in ('Small', 'Hits') else .004) * SR); x[:n] *= np.linspace(0, 1, n)[:, None]; loud = np.abs(x).max(1) > .0012; x = x[:np.max(np.nonzero(loud)) + 1]; n = min(len(x) // 3, int((.012 if group == 'Building up' else .12) * SR)); x[-n:] *= np.linspace(1, 0, n)[:, None] ** 2
    with tempfile.NamedTemporaryFile(suffix='.wav') as f: wavfile.write(f.name, SR, (x * 32767).astype('i2')); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, os.path.join(D, file + '.flac')], check=True)
    LIST.append({'file': file + '.flac', 'name': name, 'group': group, 'hit': round(hit, 3), 'dur': round(len(x) / SR, 2)})
def bell(f, d, k, parts=((1, 1), (2.76, .4), (5.4, .2), (8.9, .08))): t = T(d); return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * k * m ** .7) for m, a in parts)

# passing by: louder towards the middle, across from left to right
def pass_by(d, lo, hi, peak, pan=.7, q=.7):
    n = int(d * SR); k = np.linspace(0, 1, n); e = np.where(k < peak, (k / peak) ** 2.4, np.maximum(0, (1 - k) / (1 - peak)) ** 1.9); x = sweep(n, lambda v: lo * (hi / lo) ** np.where(v < peak, v / peak, 1 - .75 * (v - peak) / (1 - peak)), q); p = (k * 2 - 1) * pan; return x * e[:, None] * np.stack([np.sqrt((1 - p) / 2), np.sqrt((1 + p) / 2)], 1)
out('whoosh-short', 'Short whoosh', 'Moving', pass_by(.5, 350, 3400, .45), .225); out('whoosh', 'Whoosh', 'Moving', pass_by(.95, 220, 2600, .5), .475); out('whoosh-low', 'Low, heavy whoosh', 'Moving', mix((0, pass_by(1.5, 90, 900, .55, .5, .5)), (.35, fall(52, 34, 1.1, 2.4, 3) * .25 * np.sin(np.pi * np.minimum(1, T(1.1) / 1.1)))), .825); out('swish', 'Quick swish', 'Moving', pass_by(.24, 1400, 7000, .4, .3, .9), .096)
def riser(d): n = int(d * SR); k = np.linspace(0, 1, n); t = T(d); tone = sum(np.sin(2 * np.pi * np.cumsum(f * 2 ** (k * 1.0)) / SR + i) for i, f in enumerate((110, 110.7, 165, 220.9))) * k ** 2.4 * .1; x = sweep(n, lambda v: 180 * 26 ** v, .5) * (k ** 2.6)[:, None] * .7 + st(tone); return x
out('rise-2', 'Rise, 2 seconds', 'Building up', riser(2), 2); out('rise-4', 'Rise, 4 seconds', 'Building up', riser(4), 4)
c = mix(*[(0, st(bell(f, 2.6, 1.7), p)) for f, p in ((1244.5, -.3), (1864.7, .3), (2489, 0))]); out('suck-in', 'Backwards into a hit', 'Building up', room(c, 1.2, .3)[:int(1.6 * SR)][::-1], 1.6)

hit = lambda f0, f1, d, k, click=.5: mix((0, fall(f0, f1, d, k)), (0, filt(noise(.05), 2600, 'low') * np.exp(-T(.05) * 90)[:, None] * click))
out('thud', 'Soft thud', 'Hits', hit(95, 42, .55, 9, .25)); out('hit', 'Hit', 'Hits', room(np.tanh(mix((0, hit(190, 46, .9, 6.5, .9)), (0, filt(noise(.3), [180, 2400], 'band') * np.exp(-T(.3) * 22)[:, None] * .8)) * 1.7), 1.1, .16))
out('boom', 'Deep boom', 'Hits', room(np.tanh(mix((0, fall(120, 31, 2.8, 1.6, 9)), (0, filt(noise(1.1), 420) * np.exp(-T(1.1) * 5)[:, None] * 1.3)) * 1.5), 2.6, .22, 2200)); out('slam', 'Big slam', 'Hits', room(np.tanh(mix((0, hit(230, 38, 1.6, 3.4, 1.4)), (0, filt(noise(.5), [90, 5200], 'band') * np.exp(-T(.5) * 13)[:, None] * 1.1), (.012, filt(noise(.4), 700) * np.exp(-T(.4) * 9)[:, None])) * 2.1), 2.0, .24))
out('drop', 'Bass drop', 'Hits', np.tanh(fall(110, 30, 2.2, 1.3, 2.6) * 1.6))

out('tick', 'Tick', 'Small', (np.sin(2 * np.pi * 2600 * T(.03)) * .6 + rnd.standard_normal(int(.03 * SR)) * .5) * np.exp(-T(.03) * 190), top=.5); out('click', 'Mouse click', 'Small', mix((0, filt(noise(.012), [1800, 7000], 'band') * np.exp(-T(.012) * 420)[:, None]), (.075, filt(noise(.012), [2400, 8000], 'band') * np.exp(-T(.012) * 480)[:, None] * .6)), top=.5)
t = T(.11); out('pop', 'Pop', 'Small', np.sin(2 * np.pi * np.cumsum(300 + 700 * (1 - np.exp(-t * 60))) / SR) * np.exp(-t * 42), top=.6); out('key', 'Typewriter key', 'Small', mix((0, filt(noise(.03), [900, 6000], 'band') * np.exp(-T(.03) * 170)[:, None]), (0, fall(320, 180, .06, 60) * .6), (.052, filt(noise(.02), [2000, 9000], 'band') * np.exp(-T(.02) * 260)[:, None] * .3)), top=.55)
out('shutter', 'Camera shutter', 'Small', mix(*[(a, filt(noise(.04), [f, f * 5], 'band') * np.exp(-T(.04) * 130)[:, None] * g) for a, f, g in ((0, 900, 1), (.045, 1500, .7), (.11, 700, .9))]), top=.6)
out('bell', 'Bell', 'Bright', room(bell(880, 2.4, 1.9), 1.8, .2), top=.55); out('chime', 'Two-note chime', 'Bright', room(mix((0, bell(1174.7, 1.6, 3)), (.13, bell(1760, 2, 2.4))), 1.6, .22), .13, top=.55)
S = [2093, 2637, 3136, 3951, 4186, 5274, 6272]; out('sparkle', 'Sparkle', 'Bright', room(mix(*[(i * .055 + rnd.uniform(0, .03), st(bell(S[i % 7] * rnd.choice([.5, 1]), .8, 6, ((1, 1), (2.7, .2))) * rnd.uniform(.3, 1), rnd.uniform(-.7, .7))) for i in range(13)]), 2.0, .4, 9000), top=.45)
# long ones, to lie under things
n = int(12 * SR); k = T(12); e = np.minimum(1, np.minimum(k / 2, (12 - k) / 2.5)); wave = .55 + .3 * np.sin(2 * np.pi * k / 6.1 - 1.2) + .15 * np.sin(2 * np.pi * k / 3.7); out('sea', 'Sea', 'To lie underneath', (filt(noise(12), 700) * 1.4 + filt(noise(12), [900, 4200], 'band') * (wave ** 2)[:, None] * .5) * (wave * e)[:, None], top=.45)
g = .6 + .25 * np.sin(2 * np.pi * k / 7.3) + .15 * np.sin(2 * np.pi * k / 2.9 + 1); out('wind', 'Wind', 'To lie underneath', sweep(n, lambda v: 260 + 220 * np.interp(v, k / 12, g), .22) * (g ** 1.6 * e)[:, None], top=.4); out('hum', 'Low hum', 'To lie underneath', st(sum(np.sin(2 * np.pi * f * k + i) * a for i, (f, a) in enumerate(((55, 1), (55.4, .8), (110.3, .4), (165, .18), (220.7, .1)))) * e * (1 + .2 * np.sin(2 * np.pi * k / 5))), top=.4)
t = T(5); rec = sum(np.where(np.random.default_rng(3).random(len(t)) > .99985, 1., 0.) * a for a in (1,)); out('vinyl', 'Record crackle', 'To lie underneath', filt(fftconvolve(rec, np.exp(-T(.002) * 2500))[:len(t)], [700, 9000], 'band')[:, None] * np.array([[1, .8]]) * 3 + filt(noise(5), [300, 5000], 'band') * .03, top=.35)
json.dump(LIST, open(os.path.join(D, 'list.json'), 'w'), indent=1); print(len(LIST), 'sounds')
