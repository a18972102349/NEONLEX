"""Offline integrity and amplitude audit of each audio clip in the web build.
Run after build.cjs with Python 3, numpy and soundfile (libsndfile with MP3).
An optional --report file contains debugging information for short or quiet clips.
"""
import argparse
import collections
import hashlib
import io
import json
import re
from pathlib import Path

import numpy as np
import soundfile as sf

home = Path(__file__).resolve().parents[1]
args = argparse.ArgumentParser()
args.add_argument('--report', type=Path)
args.add_argument('--partial', action='store_true')
opts = args.parse_args()
packs = json.loads((home/'src/voice-index.json').read_text('utf8'))
seen = set()
stats = []
hzcounts = collections.Counter()
# These fixtures caught short pre-vocalizations and missing releases in a
# previous revision. Check the corrected recordings for regressions. These
# acoustic measurements do not grade or infer the user's pronunciation.
onsets = {'fish', 'furnace', 'fish and chips', 'physics', 'student', 'six', 'sheep', 'think'}
releases = {'change', 'a major change', 'page', 'village', 'challenge', 'coach', 'research', 'poach'}
acoustic = set()


def consonant_checks(key, audio, rate):
    # Ten-millisecond windows distinguish frication from low-frequency voicing.
    size = round(rate / 100)
    blocks = audio[:len(audio)//size*size].reshape(-1, size)
    rms = np.sqrt(np.mean(blocks*blocks, axis=1))
    power = np.abs(np.fft.rfft(blocks, axis=1)) ** 2
    noise = np.sqrt((power[:, 24:].sum(1)+1e-12) / (power.sum(1)+1e-12))
    active = np.flatnonzero(rms > .002)
    assert len(active) > 10, key
    if key in onsets:
        assert np.median(noise[active[0]:active[0]+5]) > .5, key
    if key in releases:
        span = slice(int(active[-1])-13, int(active[-1])+1)
        assert ((noise[span] > .55) & (rms[span] > .006)).sum() >= 3, key
    acoustic.add(key)



for i, p in enumerate(packs):
    src = (home/'dist/voice'/p['file']).read_bytes()
    assert len(src) == p['size'] and hashlib.sha256(src).hexdigest() == p['sha']
    pos = 0
    for key, n in zip(p['keys'], p['lengths']):
        assert key not in seen, key
        seen.add(key)
        audio, rate = sf.read(io.BytesIO(src[pos:pos+n]), dtype='float32')
        pos += n
        assert audio.ndim == 1 and len(audio) > 0 and np.isfinite(audio).all(), key
        hzcounts[rate] += 1
        if not opts.partial and (key in onsets or key in releases):
            consonant_checks(key, audio, rate)
        peak = float(np.max(np.abs(audio)))
        rms = float(np.sqrt(np.mean(audio**2)))
        dur = len(audio)/rate
        assert peak > 0.005 and rms > 0.001 and dur > 0.09 and dur < 45, (key, peak, rms, dur)
        nz = np.where(np.abs(audio) > max(rms*.20, .004))[0]
        t1, t2 = nz[0]/rate, (len(audio)-nz[-1])/rate
        length = len(re.sub('[^a-z]', '', key.split('|')[0]))
        spoken = dur - t1 - t2
        stats.append([key,round(dur,3), round(peak,4), round(rms,5), round(t1,3), round(t2,3),
                      round(spoken,3),round(length/spoken,3),int(np.sum(np.abs(audio) >= .997))])
    assert pos == len(src)
    if i % 75 == 0:
        print('PASS', i, 'files,', len(stats), 'distinct clips', flush=True)
if not opts.partial:
    assert len(stats) == 39542, len(stats)
    assert acoustic == onsets | releases
    print('PASS', len(acoustic), 'onset and release regression checks')
print('PASS', len(stats), 'MP3 clips decoded. Sample rates', hzcounts)
for i,name in enumerate(['seconds', 'peak', 'rms', 'leading', 'trailing', 'spoken', 'lettersPerSecond', 'clippedFrames'],1):
    print(name, np.quantile([s[i] for s in stats], [0,.01,.5,.99,1]).round(4))
print('Total duration (s)', round(sum(s[1] for s in stats)))
if opts.report:
    opts.report.write_text(json.dumps(stats, ensure_ascii=False),encoding='utf8')
