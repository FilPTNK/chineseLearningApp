"""Makes the recorded Chinese voice. See README.md. Usage: python make.py <model folder> <ffmpeg>

Reads list.json, writes public/sounds/*.m4a and src/data/chinese-voice.json. Files that exist are kept: delete one to
make it again. A syllable is said between two pauses, in up to four carrier sentences, and the reading whose pitch fits
its tone best is kept; anything that never passes is named at the end, to listen to.
"""
import collections, json, os, re, subprocess, sys, tempfile, unicodedata, wave
import numpy as np, onnxruntime as ort
from flatten import flatten
from pitch import track

MODEL, FFMPEG = sys.argv[1:3]
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
SPEAKER = 32          # the voice the user chose ("E")
HIGH = 7.5            # its level of the first tone, in semitones above 200 Hz
RATE, H = 24000, 120  # samples per second, and per 5 ms

options = ort.SessionOptions()
options.intra_op_num_threads = 5
session = ort.InferenceSession(os.path.join(MODEL, 'model.onnx'), options, providers=['CPUExecutionProvider'])
inputs = [i.name for i in session.get_inputs()]
styles = np.fromfile(os.path.join(MODEL, 'voices.bin'), np.float32).reshape(103, 510, 256)[SPEAKER]
tokens = {}
for line in open(os.path.join(MODEL, 'tokens.txt'), encoding='utf-8'):
    symbol, number = line.rstrip('\n').rsplit(' ', 1)
    tokens[symbol or ' '] = int(number)

def say(text, speed):
    """The sound, and where each token starts, in samples."""
    ids = np.array([[0, *[tokens[c] for c in text], 0]], np.int64)
    x, d = session.run(None, {inputs[0]: ids, inputs[1]: styles[len(text)][None], inputs[2]: np.array([speed], np.float32)})
    return x.ravel().astype(float), np.cumsum(np.r_[0, np.ravel(d)]) * 600

# --- Phonemes ---
data = json.load(open(os.path.join(HERE, 'list.json'), encoding='utf-8'))
lexicon = {}
for line in open(os.path.join(MODEL, 'lexicon-zh.txt'), encoding='utf-8'):
    word, *sounds = line.split()
    lexicon.setdefault(word, sounds)

def numbered(syllable):
    """hǎo -> hao3, de -> de5, lǜ -> lv4"""
    tone, letters = 5, ''
    for c in unicodedata.normalize('NFD', syllable.lower()):
        mark = '\u0304\u0301\u030c\u0300'.find(c)
        if mark >= 0: tone = mark + 1
        else: letters += c
    return unicodedata.normalize('NFC', letters).replace('ü', 'v') + str(tone)

votes = collections.defaultdict(collections.Counter)
for char, readings in data['readings'].items():
    if lexicon.get(char, ' ')[-1] in tuple('12345'):
        for name in map(numbered, readings):
            if name[-1] == lexicon[char][-1]: votes[name[:-1]][''.join(lexicon[char][:-1])] += 1
spelled = {name: v.most_common(1)[0][0] for name, v in votes.items()} | {'er': 'ㄦ'}

def phonemes(text, names):
    """The names of a word's syllables as phonemes, with the tones that change next to each other."""
    out = ''
    for i, name in enumerate(names):
        r = re.fullmatch(r'(.+)r(\d)', name)
        base, tone = (r[1], r[2]) if r else (name[:-1], name[-1])
        after = names[i + 1][-1] if i + 1 < len(names) else ''
        if tone == '3' and after == '3': tone = '2'
        if text[i:i + 1] == '不' and after == '4': tone = '2'
        if text.startswith('一') and i == 0 and after: tone = '2' if after == '4' else '4'
        out += ('ㄓㄦ' if name[:-1] == 'zher' else spelled[base] + ('R' if r else '')) + tone
    return out

syllables, words, index = set(data['sounds']), {}, {}
for text, pinyin in data['texts']:
    names = [numbered(p) for p in pinyin.split()]
    index[text] = ''.join(names)
    if len(names) == 1 and not re.search(r'.r\d$', names[0]): syllables.add(names[0])
    else: words[index[text]] = phonemes(text, names)

# --- Sound ---
IS4, RIGHT = 'ㄕ十4', 'ㄉ为4'
HEAD = 'ㄓ十4/ㄍㄜ4/ㄗ十4/' + IS4
# The word after must not be a third tone: it would turn a third tone before it into a second.
CARRIERS = [(IS4 + '… ', '… ' + RIGHT + '.'), (HEAD + '… ', ', ' + RIGHT + '/ㄇㄚ5?'), (IS4 + ': ', '. ' + RIGHT + '.'), (HEAD + '. ', '. ' + RIGHT + '/ㄉㄜ5.')]
ENOUGH = {'1': 5, '2': 7, '3': 8, '4': 8, '5': 6}

def level(x):
    n = len(x) // H
    e = (x[:n * H].reshape(n, H) ** 2).mean(1)
    return 10 * np.log10(np.convolve(e, np.ones(3) / 3, 'same') + 1e-12)

def take(before, text, after):
    """The text alone. The model's timings run about 150 ms late, so the cut follows the loudness."""
    x, at = say(before + text + after, .75)
    s, t = int(at[1 + len(before)]) // H, int(at[1 + len(before) + len(text)]) // H
    L = level(x)
    m = s + int(np.argmax(L[s:max(s + 10, t - 30)]))
    top, a, b = L[m], m, m
    while a > s - 56 and L[a - 1] > top - 34: a -= 1
    if a <= s - 56: a = s - 56 + int(np.argmin(L[s - 56:s - 6]))  # no silence: the quietest moment before it
    while b < len(L) - 1 and L[b + 1] > top - 30: b += 1
    for i in range(a + 30, b - 8):                                 # stop at the first silence, before the next word
        if L[i:i + 8].max() < top - 28:
            b = i
            break
    return x[max(0, a - 3) * H:(b + 1) * H], min(top - L[max(0, a - 12):a + 1].min(), top - L[b:b + 12].min())

def trim(x):
    """A word without the breath before it, which would make the button seem slow."""
    L = level(x)
    loud = np.flatnonzero(L > L.max() - 24)
    a, b = loud[0], loud[-1]
    while a > 0 and L[a - 1] > L.max() - 33: a -= 1
    while b < len(L) - 1 and L[b + 1] > L.max() - 34: b += 1
    return x[max(0, a - 3) * H:(b + 3) * H]

def onset(x):
    """ms of humming (m, n) and of hissing (sh, x, z...) before the vowel."""
    hum = hiss = 0
    for i in range(0, min(len(x) - 480, int(.3 * RATE)), H):
        power = abs(np.fft.rfft(x[i:i + 480] * np.hanning(480))) ** 2
        f, total = np.fft.rfftfreq(480, 1 / RATE), power.sum() + 1e-12
        if power[f > 3000].sum() / total > .35: hiss += 5
        elif power[(f > 600) & (f < 3000)].sum() / total < .08 and hiss < 30: hum += 5
        elif hum + hiss > 25: break
    return hum, hiss

def fit(p, tone):
    """How well a pitch path, in semitones, fits a tone."""
    p = p[2:-3]
    k = len(p)
    if k < 10: return -99
    low, q = int(np.argmin(p)), max(1, k // 5)
    a, b, start = p[:q].mean(), p[-q:].mean(), p[:k // 2].max()
    if tone == '1': return 12 - 3 * max(0, np.ptp(p) - 1) - abs(p.mean() - HIGH)
    if tone == '2': return min(b - p.min(), 7) * 1.5 + min(0, (.45 - low / k) * 15) - max(0, a - p.min() - 1.5) * 2 - max(0, HIGH - 3 - b)
    if tone == '3': return min(HIGH - p.mean(), 8) * 1.5 - max(0, b - p.min() - 4) * 1.5 - max(0, .3 - low / k) * 20 - max(0, a - (HIGH - 2)) * 2
    return min(start - b, 10) * 1.2 - max(0, HIGH - 1 - start) * 2 - max(0, b - p.min() - 1) * 3 - int(np.argmax(p)) / k * 6

def judge(name, x, gap):
    path = track(np.r_[np.zeros(200), x, np.zeros(1300)], RATE)
    hum, hiss = onset(x)
    score = 6. if name[-1] == '5' else -99 if path is None else fit(12 * np.log2(path[0] / 200), name[-1])
    if name[0] in 'mn' and hum < 30 or name[0] in 'scxzjq' and hiss < 20: score -= 50
    if gap < 22: score -= 10
    if not .18 < len(x) / RATE < .65: score -= 30
    return score

def save(name, x):
    x = x * (.89 / abs(x).max())
    n, m = int(.006 * RATE), int(.03 * RATE)
    x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= np.linspace(1, 0, m)
    x = np.r_[np.zeros(m), x, np.zeros(int(.08 * RATE))]
    with tempfile.TemporaryDirectory() as folder:
        with wave.open(os.path.join(folder, 'x.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
            w.writeframes((x * 32767).astype(np.int16).tobytes())
        subprocess.run([FFMPEG, '-v', 'error', '-y', '-i', os.path.join(folder, 'x.wav'), '-c:a', 'aac', '-b:a', '48k', '-movflags', '+faststart', path(name)], check=True)

path = lambda name: os.path.join(ROOT, 'public', 'sounds', name + '.m4a')
doubtful = []
for name in sorted(syllables):
    if os.path.exists(path(name)): continue
    best = None
    for before, after in CARRIERS:
        x, gap = take(before, spelled[name[:-1]] + name[-1], after)
        score = judge(name, x, gap)
        if best is None or score > best[0]: best = score, x
        if score >= ENOUGH[name[-1]]: break
    save(name, flatten(best[1]) if name[-1] == '1' else best[1])
    if best[0] < 0: doubtful.append(name)
    print(name, round(best[0]), flush=True)
for name, text in sorted(words.items()):
    if os.path.exists(path(name)): continue
    x, _ = say(text + '.', .85)
    save(name, trim(x))
    print(name, flush=True)
with open(os.path.join(ROOT, 'src', 'data', 'chinese-voice.json'), 'w', encoding='utf-8', newline='\n') as f:
    json.dump(dict(sorted(index.items(), key=lambda e: e[1])), f, ensure_ascii=False, indent=0)
    f.write('\n')
print('Listen to:', *doubtful or ['nothing'])
