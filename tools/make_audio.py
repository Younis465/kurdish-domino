# Synthesises the game's music and sounds (numpy + ffmpeg). Everything is original:
# a plucked long-neck lute (tembur style) over a frame-drum (daf) and a soft drone.
import numpy as np, subprocess, sys, os
from scipy.signal import lfilter, fftconvolve
SR = 44100; rng = np.random.default_rng(7)
out = sys.argv[1]; os.makedirs(out, exist_ok=True)

def pluck(f, dur, bright=.5, vel=1.):
    n = int(SR*dur); res = np.zeros(n)
    for det, amp in ((1., .6), (1.0025, .45)):           # doubled strings
        P = SR/(f*det); N = int(P); frac = P-N
        ex = rng.uniform(-1, 1, N); ex = lfilter([bright], [1, -(1-bright)], ex)
        pos = max(1, int(N*.14)); ex = ex - np.roll(ex, pos)*.9
        x = np.zeros(n); x[:N] = ex
        rho = .5**(1/(f*(1.1 if f < 300 else .7)))        # decay
        a = np.zeros(N+3); a[0] = 1
        g = rho*.5; a[N] -= g*(1-frac); a[N+1] -= g*(1-frac)+g*frac; a[N+2] -= g*frac
        res += amp*lfilter([1], a, x)
    att = int(.002*SR); res[:att] *= np.linspace(0, 1, att)
    k = int(.02*SR); res[-k:] *= np.linspace(1, 0, k)
    res = res + .35*lfilter(*body, res)
    return vel*res/ (np.abs(res).max()+1e-9)
w0 = 2*np.pi*240/SR; r = .985
body = ([1-r], [1, -2*r*np.cos(w0), r*r])

def daf(kind, vel=1.):
    n = int(SR*.7); t = np.arange(n)/SR; noise = rng.normal(size=n)
    hp = lfilter([1, -1], [1, -.75], noise)
    if kind == 'D': s = np.sin(2*np.pi*(72*t+9*(1-np.exp(-t*30))/3))*np.exp(-t*8)*1.1 + .06*hp*np.exp(-t*14)
    elif kind == 't': s = np.sin(2*np.pi*265*t)*np.exp(-t*42)*.35 + .16*hp*np.exp(-t*34)
    else: s = .10*hp*np.exp(-t*22)*(1+.6*np.sin(2*np.pi*31*t))   # rings
    return vel*s

# Maqam Bayati on D (second degree about a quarter-tone flat) and Kurd on D
D = 146.83
def scale(c): return [D*2**(x/1200) for x in c]
BAY = [0, 150, 300, 500, 700, 800, 1000]; KRD = [0, 100, 300, 500, 700, 800, 1000]
def hz(sc, d): o, i = divmod(d, 7); return D*2**(o+sc[i]/1200)

BPM = 92; beat = 60/BPM; e8 = beat/2               # 6/8 + 4/8 = a 10/8 cycle (jurjuna feel, 3+2+2+3)
# (degree, length in eighths); None = rest. Each line is one or two 10/8 bars
A = [(4,3),(3,2),(4,2),(5,3), (4,3),(3,2),(2,2),(1,1),(0,2)]
B = [(3,2),(4,1),(5,2),(4,2),(3,1),(2,2), (1,2),(2,1),(1,2),(0,5)]
C = [(7,3),(6,2),(5,2),(6,1),(5,2), (4,3),(5,2),(4,2),(3,3)]
E_ = [(5,1),(4,1),(3,1),(4,2),(3,1),(2,1),(1,2),(2,1), (1,3),(0,2),(-1,2),(0,3)]
F = [(7,2),(8,1),(7,2),(6,2),(5,3), (6,1),(5,1),(4,1),(5,2),(4,2),(3,1),(4,2)]
form = [(A,BAY),(A,BAY),(B,BAY),(E_,BAY),(C,KRD),(C,KRD),(F,KRD),(E_,KRD),(A,BAY),(B,BAY),(F,BAY),(E_,BAY),(C,BAY),(B,BAY),(A,BAY),(E_,BAY)]
bars = len(form)*2+2; total = int(SR*(bars*10*e8)); tail = SR*4
L = np.zeros(total+tail); R = np.zeros(total+tail)
def put(s, t, pan=0., g=1.):
    i = int(t*SR); s = s[:len(L)-i]
    L[i:i+len(s)] += s*g*np.cos((pan+1)*np.pi/4); R[i:i+len(s)] += s*g*np.sin((pan+1)*np.pi/4)
pos = 20*e8                                              # two bars of drum and drone first
for k, (phrase, sc) in enumerate(form):
    for d, l in phrase:
        f = hz(sc, d)*1; t0 = pos+rng.normal(0, .006); v = .8+rng.uniform(-.1, .12)
        if l >= 3:                                       # tremolo-like strokes and a small ornament
            put(pluck(hz(sc, d+1), .16, .55), t0, -.12, .16)
            put(pluck(f, l*e8+.5, .5, v), t0+.055, -.12, .42)
            for q in range(1, l): put(pluck(f, e8+.35, .42, v*.6), t0+q*e8, -.12, .24)
        else: put(pluck(f, l*e8+.45, .48, v), t0, -.12, .42)
        if k >= 8 and l >= 2: put(pluck(f*2, l*e8+.3, .35, v), t0+.012, .35, .13)   # second player an octave up
        pos += l*e8
for b in range(bars):
    t0 = b*10*e8
    for st in (0, 3, 5, 7): put(pluck(D/2 if st in (0, 5) else hz(BAY, -3), 1.4, .3), t0+st*e8, .18, .22 if st else .3)
    pat = [(0,'D',1),(2,'t',.5),(3,'t',.9),(5,'D',.8),(7,'t',.9),(8,'t',.45),(9,'t',.6)]
    if b % 4 == 3: pat += [(6,'t',.5),(9.5,'t',.45)]
    for p, kd, v in pat: put(daf(kd, v), t0+p*e8+rng.normal(0, .004), .1, .5)
    for p in range(10): put(daf('r', .5+.3*(p in (0, 5))), t0+p*e8, .3, .5)
def room(x, seed):
    n = int(SR*1.5); g = np.random.default_rng(seed); ir = g.normal(size=n)*np.exp(-np.arange(n)/SR*4.2); ir = lfilter([.35], [1, -.65], ir); ir /= np.sqrt((ir**2).sum())
    return x+.16*fftconvolve(x, ir)[:len(x)]
L, R = room(L, 1), room(R, 2)
for ch in (L, R): ch[:tail] += ch[total:total+tail]      # wrap the ring-out so it loops without a gap
mix = np.stack([L[:total], R[:total]], 1); mix = np.tanh(mix/np.abs(mix).max()*1.5)*.8

def save(name, x, rate='64k', ch=None):
    x = np.asarray(x); x = x if x.ndim == 2 else x[:, None]
    p = subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac',str(x.shape[1]),'-i','-','-b:a',rate,f'{out}/{name}.mp3'], input=(np.clip(x,-1,1)*32767).astype('<i2').tobytes(), check=True)
    print(name, round(len(x)/SR, 1), 's', os.path.getsize(f'{out}/{name}.mp3')//1024, 'KB')
save('music', mix, '96k')

def clack(v=1., lo=1.):                                   # bone tile put down on a wooden table
    n = int(SR*.22); t = np.arange(n)/SR; s = np.zeros(n)
    for f, d, a in ((2350,90,.5),(3480,120,.35),(5200,170,.22),(1240,60,.4)): s += a*np.sin(2*np.pi*f*lo*t+rng.uniform(0,6))*np.exp(-t*d)
    s += .9*np.sin(2*np.pi*165*t)*np.exp(-t*38)+.25*rng.normal(size=n)*np.exp(-t*260)
    return v*s*.55
save('place', clack())
sh = np.zeros(int(SR*1.3))
for i in range(15):
    c = clack(rng.uniform(.25,.6), rng.uniform(.85,1.15)); j = int(SR*(i*.066+rng.uniform(0,.03))); sh[j:j+len(c)] += c[:len(sh)-j]
save('shuffle', sh*.8)
def tune(notes, g=.5):
    x = np.zeros(int(SR*(max(t for _, t in notes)+1.6)))
    for d, t in notes: s = pluck(hz(BAY, d), 1.4, .55); i = int(t*SR); x[i:i+len(s)] += g*s
    return np.tanh(x)
win = tune([(0,0),(2,.13),(4,.26),(7,.39),(4,.6),(7,.73),(9,.86),(11,1.05),(7,1.05)])
for t in (0,.26,.39,.73,1.05): s = daf('D' if t in (0,1.05) else 't'); i=int(t*SR); win[i:i+len(s)] += s*.5
save('win', win*.8); save('lose', tune([(4,0),(3,.28),(1,.56),(0,.9)])*.7); save('notify', tune([(7,0),(11,.12)], .35)*.8); save('turn', tune([(4,0),(7,.09)], .28)*.8)
