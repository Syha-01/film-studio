"""Do they land where the list says, and start and stop without a click?"""
import json, os, subprocess, numpy as np
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sounds')
for s in json.load(open(D + '/list.json')):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{D}/{s["file"]}', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').reshape(-1, 2); e = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(960) / 960, 'same')); print(f"{s['name']:24} {len(x)/48000:5.2f} s  peak {np.abs(x).max():.2f}  loudest {e.argmax()/48000:5.2f}  hit {s['hit']:5.2f}  first {abs(x[0]).max():.3f} last {abs(x[-1]).max():.3f}  middle {abs(x.mean()):.4f}")
