"""Mixe musique (générée ou fichier), bruitages et voix selon projet.json > son. Usage : son.py <dossier> <durée> <ffmpeg>"""
import json, subprocess, sys, wave
from pathlib import Path
import numpy as np
SR = 48000
EXTRAITS = sys.argv[1] == "extraits"  # son.py extraits <dossier> : un .wav par bruitage, pour l'écoute
OUTIL = sys.argv[3] if EXTRAITS and len(sys.argv) > 3 else 'ffmpeg'
dos, duree, ff = (Path(sys.argv[2]), 4., "") if EXTRAITS else (Path(sys.argv[1]), float(sys.argv[2]), sys.argv[3])
P = {"scenes": []} if EXTRAITS else json.loads((dos / "projet.json").read_text("utf8")); cfg = P.get("son") or {}
bruits, _d = list(cfg.get("bruitages", [])), 0
for _s in P["scenes"]:  # t des bruitages d'une scène : relatif au début de la scène
    _v, _o = _s.get("vitesse") or 1, _s.get("decalage") or 0
    bruits += [dict(b, t=(b["t"]-_o)/_v+_d) for b in _s.get("bruitages", []) if -1e-6 <= (b["t"]-_o)/_v < _s["duree"]]; _d += _s["duree"]
N = int(duree * SR); rng = np.random.default_rng(7)
T = lambda d: np.arange(int(d * SR)) / SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def passe_bas(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))
def souffle(d, lo, hi):
    b = rng.standard_normal(int(d * SR)); return passe_bas(b, hi) - passe_bas(b, lo)
def marimba(m, d=.9):
    t = T(d); f = hz(m); return (np.sin(2*np.pi*f*t)*np.exp(-6*t) + .35*np.sin(2*np.pi*3.93*f*t)*np.exp(-22*t) + .12*np.sin(2*np.pi*9.2*f*t)*np.exp(-50*t)) * np.minimum(1, t/.002)
def basse(m, d=.42):
    t = T(d); f = hz(m); return np.tanh(1.6*(np.sin(2*np.pi*f*t)+.3*np.sin(4*np.pi*f*t))) * np.minimum(1, t/.006) * np.minimum(1, (d-t)/.05) * np.exp(-2.2*t)
def nappe(ms, d):
    t = T(d); x = sum(np.sin(2*np.pi*hz(m)*t*(1+e)+m) for m in ms for e in (-.002, .002)); return x/len(ms)*np.minimum(1, t/.25)*np.minimum(1, (d-t)/.3)
def grosse_caisse():
    t = T(.35); return np.sin(2*np.pi*(48*t + 5.5*(1-np.exp(-28*t))))*np.exp(-10*t)
def claquement():
    t = T(.2); return souffle(.2, 900, 5000)*np.exp(-26*t)*.5
def shaker():
    t = T(.07); return souffle(.07, 6000, 14000)*np.exp(-55*t)*.5

def synthe(m, d=.28):
    t = T(d); f = hz(m); return sum(np.sin(2*np.pi*f*k*t)/k*np.exp(-(7+5*k)*t) for k in range(1, 9))*np.minimum(1, t/.003)
def corde(m, d=1.2):  # corde pincée (Karplus-Strong)
    f = hz(m); p = int(SR/f); x = passe_bas(rng.uniform(-1, 1, p), 5200); blocs = [x]
    for _ in range(int(d*SR/p)): x = .5*(x+np.roll(x, 1))*.997; blocs.append(x)
    y = np.concatenate(blocs)[:int(d*SR)]; return y*1.6*np.minimum(1, (len(y)-np.arange(len(y)))/(.1*SR))
def piano(m, d=2.6):
    t = T(d); f = hz(m); return sum(np.sin(2*np.pi*f*k*(1+.0004*k*k)*t)/k**1.5*np.exp(-(1.1+.55*k)*t) for k in range(1, 9))*np.minimum(1, t/.004)*np.minimum(1, (d-t)/.2)
def cordes(ms, d):
    t = T(d); x = 0
    for n in ms:
        for e in (-.004, 0, .0035): f = hz(n)*(1+e); x = x+sum(np.sin(2*np.pi*f*k*t+n*k+e*900+.12*np.sin(2*np.pi*5.1*t+n))/k**1.35 for k in range(1, 8))
    return passe_bas(x/len(ms)/3, 2600)*np.sin(np.pi*np.minimum(1, t/d*1.0))**.55
def archet(m, d=.26):
    t = T(d); f = hz(m); return passe_bas(sum(np.sin(2*np.pi*f*k*t)/k for k in range(1, 10)), 3000)*np.minimum(1, t/.018)*np.exp(-9*t)
def taiko(h=1.):
    t = T(.9); return np.sin(2*np.pi*(62*h*t+4.2*(1-np.exp(-22*t))))*np.exp(-6.5*t)+souffle(.9, 80, 900)*np.exp(-30*t)*.5
def montee(d=2.6):
    t = T(d); b = rng.standard_normal(len(t)); return sum(passe_bas(b, fc)*np.exp(-((t/d-c)/.22)**2) for fc, c in ((400, .3), (1400, .6), (5000, .95)))*(t/d)**2*np.minimum(1, (d-t)/.03)*.7
def braam():
    t = T(2.8); return np.tanh(2.2*sum(np.sin(2*np.pi*hz(n)*k*t*(1+.002*n%.003))/k for n in (26, 38, 45) for k in range(1, 7))*.3)*np.minimum(1, t/.04)*np.exp(-1.5*t)
def mer(d=6.):
    t = T(d); return souffle(d, 120, 900)*(.5+.5*np.sin(2*np.pi*.23*t-1))*np.minimum(1, t/1.2)*np.minimum(1, (d-t)/1.8)
def guitare(m, d=.18):  # corde grave étouffée, saturée
    f = hz(m); p = int(SR/f); x = passe_bas(rng.uniform(-1, 1, p), 3800); blocs = [x]
    for _ in range(int(d*SR/p)+1): x = (.5*(x+np.roll(x, 1)))*(.985 if d < .2 else .994); blocs.append(x)
    y = np.concatenate(blocs)[:int(d*SR)]; k = np.arange(len(y))/SR; y = y*np.exp(-k*(16 if d < .2 else 6)); y = y+.7*np.concatenate([np.zeros(p//2), y[:-(p//2)]]); y = np.tanh(y*7)*.6; return (passe_bas(y, 3300)-passe_bas(y, 85))*np.minimum(1, (len(y)-np.arange(len(y)))/(.012*SR))
def kick_rap():
    t = T(.42); return np.tanh(2*np.sin(2*np.pi*(46*t+6.5*(1-np.exp(-34*t))))*np.exp(-7.5*t))*.8+souffle(.42, 1500, 6000)*np.exp(-160*t)*.4
def snare():
    t = T(.34); return np.tanh((np.sin(2*np.pi*(186*t+2.5*(1-np.exp(-40*t))))*np.exp(-19*t)*.8+souffle(.34, 700, 9000)*np.exp(-15*t)*1.1)*1.5)*.7
def hat(d=.05):
    t = T(max(.06, d*1.3)); return souffle(len(t)/SR, 7000, 16000)*np.exp(-t*(70 if d < .1 else 11))*.7
def sub(m, d):
    t = T(d); return np.tanh(1.5*np.sin(2*np.pi*hz(m)*t))*np.minimum(1, t/.008)*np.minimum(1, (d-t)/.06)*.7
def pluie(d=12.):
    t = T(d); x = souffle(d, 900, 7500)*.5+souffle(d, 200, 1200)*.35
    return x*(.85+.15*np.sin(2*np.pi*.17*t))*np.minimum(1, t/.8)*np.minimum(1, (d-t)/1.6)
def orage():
    t = T(5.); e = np.exp(-1.1*t)*(.55+.45*np.abs(np.interp(t, np.linspace(0, 5, 34), rng.uniform(0, 1, 34)))); return np.tanh((souffle(5., 25, 210)*e*3.4)+souffle(5., 600, 5000)*np.exp(-13*t)*.8)*np.minimum(1, t/.008)*np.minimum(1, (5-t)/.8)
def sirene(d=4.):
    t = T(d); f = 610+190*np.sin(2*np.pi*.42*t); return passe_bas(np.sin(2*np.pi*np.cumsum(f)/SR), 1100)*np.sin(np.pi*t/d)**2*.35
def vibreur(d=.3):  # téléphone posé sur une table
    t = T(d); m_ = np.sin(2*np.pi*172*t)+.5*np.sin(2*np.pi*344*t+.4)+.35*np.sin(2*np.pi*86*t); bois_ = souffle(d, 300, 1800)*(.5+.5*np.sign(np.sin(2*np.pi*43*t)))
    return np.tanh(m_*.8+bois_*.5)*np.minimum(1, t/.012)*np.minimum(1, (d-t)/.03)*.5
def surligneur(d=.5):
    t = T(d); return souffle(d, 1800, 7000)*(.6+.4*np.sin(2*np.pi*31*t))*np.sin(np.pi*np.minimum(1, t/d*1.1)).clip(0)**.6*.5
def souffleur(d=.7):  # passage rapide de caméra
    n = int(d*SR); x = rng.uniform(-1, 1, n); k = np.linspace(0, 1, n); g = np.exp(-((k-.55)/.2)**2); a = passe_bas(x, 700); b = passe_bas(x, 3800)-a; return (a*1.6*g+b*g**2*1.1)*.7
def pop():
    t = T(.13); return np.sin(2*np.pi*np.cumsum(380+900*np.exp(-t*38)*0+1100*t/.13)/SR)*np.exp(-26*t)*np.minimum(1, t/.003)*.7
def etincelle():
    t = T(1.1); return sum(np.sin(2*np.pi*f*t)*np.exp(-(5+i)*np.maximum(0, t-i*.055))*(t > i*.055)*.16 for i, f in enumerate([1319, 1568, 1976, 2637, 3136]))
def nuit(d=7.):
    t = T(d); g = (np.sin(2*np.pi*4300*t)*(np.sin(2*np.pi*17*t) > .1)*(np.sin(2*np.pi*.9*t) > .35))*.035; return (passe_bas(souffle(d, 40, 900), 500)*.35+g)*np.minimum(1, t/.5)*np.minimum(1, (d-t)/.7)
def fond_piece(d=7.):  # l'air d'une pièce la nuit : presque rien, mais son absence s'entend
    n = int(d*SR); X = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1/SR); x = np.fft.irfft(X/np.maximum(f, 40)**.85/(1+(f/2600)**2), n); x /= np.abs(x).max(); t = T(d)[:n]; return x*np.minimum(1, t/.6)*np.minimum(1, (d-t)/.4)*.5
def goutte():
    t = T(.25); return np.sin(2*np.pi*(520*t+1500*t*t))*np.exp(-20*t)*np.minimum(1, t/.004)
def tic():
    t = T(.05); return np.sin(2*np.pi*1900*t)*np.exp(-120*t)+souffle(.05, 2000, 8000)*np.exp(-160*t)*.6
def coupe():
    t = T(.28); return souffle(.28, 1800, 9000)*np.exp(-16*t)*np.minimum(1, t/.015)
def cloche():
    t = T(1.1); return sum(a*np.sin(2*np.pi*620*r*t)*np.exp(-k*t) for a, r, k in ((.6, 1, 5), (.4, 1.48, 7), (.3, 2.31, 10), (.2, 3.4, 16)))

def rebond():  # « boing »
    t = T(.5); return np.sin(2*np.pi*(180*t + 26*np.sin(2*np.pi*9*t)*np.exp(-6*t)/9*2 + 60*t*t))*np.exp(-7*t)
def plouf():
    t = T(.9); x = souffle(.9, 300, 2600)*np.exp(-6*t)*np.minimum(1, t/.02)
    for i in range(7):
        a = int((.08+.09*i*rng.uniform(.7, 1.2))*SR); u = T(.09); b = np.sin(2*np.pi*(380+90*i)*u*(1+4*u))*np.exp(-30*u)*.6; n = min(len(b), len(x)-a); x[a:a+n] += b[:n]
    return x
def vent():
    d = .6; t = T(d); return souffle(d, 400, 3500)*np.sin(np.pi*t/d)**3
def poc():
    t = T(.12); return np.sin(2*np.pi*(260*t+14*(1-np.exp(-60*t))))*np.exp(-32*t)
def cascade():  # pluie de petits tocs
    x = np.zeros(int(1.3*SR))
    for i in range(46):
        a = int(1.1*(i/46)**.8*SR); b = marimba([72,74,76,79,81,84,86,88][rng.integers(8)], .12)*rng.uniform(.15, .4); x[a:a+len(b)] += b
    return x
def impact():
    t = T(1.0); return np.sin(2*np.pi*(38*t+7*(1-np.exp(-18*t))))*np.exp(-4*t) + souffle(1, 100, 1800)*np.exp(-16*t)*.4
def lettre(i=0): return marimba([60, 62, 64, 67, 69, 72][i % 6], .8) + np.pad(poc(), (0, int(.8*SR)-len(poc())))*.7
SONS = dict(rebond=rebond, plouf=plouf, vent=vent, poc=poc, cascade=cascade, impact=impact, lettre=lettre, goutte=goutte, tic=tic, coupe=coupe, cloche=cloche, montee=montee, braam=braam, mer=mer, pluie=pluie, orage=orage, sirene=sirene, vibreur=vibreur, surligneur=surligneur, souffleur=souffleur, pop=pop, etincelle=etincelle, nuit=nuit, fond_piece=fond_piece)

# --- vrais bruitages enregistrés (moteur/sons.zip, CC0). Un nom du zip est calé sur son point fort : pour un passage d'air ou une montée, « t » est le moment du pic
import zipfile
try: ZS = zipfile.ZipFile(Path(__file__).with_name("sons.zip")); LISTE = json.loads(ZS.read("liste.json"))
except Exception: ZS, LISTE = None, {}
ALIAS = dict(tic='click-tap-soft', poc='pop-small-in', pop='pop-medium-in', coupe='click-snap-medium', plouf='props-splash', goutte='props-drip', vent='whoosh-medium-soft', souffleur='whoosh-medium-medium', impact='impact-deep-firm', montee='riser-1s-strong', rebond='move-bounce', cloche='tone-ding-high', orage='cinematic-thunder-big', vibreur='phone-vibrate-table', surligneur='writing-highlighter', etincelle='shimmer-short-bright')
MEM = {}
def vrai(n):  # mono ou stéréo, ramené à un volume perçu constant
    if n not in MEM:
        q = subprocess.run([ff or OUTIL, "-v", "error", "-i", "-", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], input=ZS.read(n+".ogg"), capture_output=True, check=True).stdout; x = np.frombuffer(q, "<f4").reshape(-1, 2).astype(float)
        k = int(.06*SR); e = np.sqrt(np.convolve((x**2).mean(1), np.ones(k)/k, "same").max()); MEM[n] = x*min(.24/max(e, 1e-4), .95/max(1e-4, np.abs(x).max()))
    return MEM[n]
def vrai_fichier(n):
    if n not in MEM: x = charger(dos / n); k = int(.06*SR); e = np.sqrt(np.convolve((x**2).mean(1), np.ones(k)/k, "same").max()); MEM[n] = x*min(.24/max(e, 1e-4), .95/max(1e-4, np.abs(x).max()))
    return MEM[n]
def ecrire(f, x):
    with wave.open(str(f), "wb") as w: w.setnchannels(x.shape[1]); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1)*32000).astype("<i2").tobytes())
if EXTRAITS:
    dos.mkdir(parents=True, exist_ok=True)
    SEUL = sys.argv[4] if len(sys.argv) > 4 else None  # un seul bruitage : réponse immédiate dans l'appli
    if SEUL and ZS and (SEUL in LISTE or SEUL in ALIAS): ecrire(dos/f"{SEUL}.wav", vrai(ALIAS.get(SEUL, SEUL))*1.6); sys.exit(0)
    for n_, f_ in SONS.items():
        if SEUL and n_ != SEUL: continue
        x = f_(); ecrire(dos/f"{n_}.wav", (x/max(1e-6, np.abs(x).max())*.7)[:, None])
    if ZS and not SEUL:
        for n_ in LISTE:
            try: ecrire(dos/f"{n_}.wav", vrai(n_)*1.6)
            except Exception: break
        for a_, n_ in ALIAS.items():
            if n_ in MEM: ecrire(dos/f"{a_}.wav", vrai(n_)*1.6)
    sys.exit(0)
mix = np.zeros((N, 2)); mus = np.zeros((N, 2))
def poser(b, x, t, g=1, pan=0):
    a = int(t*SR)
    if a >= N: return
    n = min(len(x), N-a); b[a:a+n, 0] += x[:n]*g*np.sqrt((1-pan)/2)*1.2; b[a:a+n, 1] += x[:n]*g*np.sqrt((1+pan)/2)*1.2
def charger(f):
    r = subprocess.run([ff, "-loglevel", "error", "-i", str(f), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, "<f4").reshape(-1, 2).astype(float)

m = cfg.get("musique"); VB, VV = cfg.get("volumeBruitages", 1), cfg.get("volumeVoix", 1)
if m and m.get("actif") is False: m = None
if m and m.get("fichier"):
    # vitesse : 1.04 = 4 % plus rapide sans changer la note. montage : [[moment dans la vidéo, moment dans le morceau d'origine, durée], ...], raccords de 12 ms
    # etouffe : [début, fin] musique entendue comme derrière un mur, puis ouverture nette. queue : secondes de résonance après le dernier morceau
    vit = float(m.get("vitesse", 1)); g_ = m.get("volume", .5)
    if vit != 1:
        q = subprocess.run([ff, "-v", "error", "-i", str(dos / m["fichier"]), "-af", f"atempo={vit}", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout; x = np.frombuffer(q, "<f4").reshape(-1, 2).astype(float)
    else: x = charger(dos / m["fichier"])
    if m.get("montage"):
        k = int(.012*SR)
        for a_, b_, d_ in m["montage"]:
            i, j, n = int(a_*SR), int(b_/vit*SR), int(d_*SR)+k; i0 = max(0, i-k); j0 = max(0, j-(i-i0)); y = x[j0:j0+n+(i-i0)].copy(); y = y[:max(0, N-i0)]
            if len(y) < 2*k: continue
            y[:k] *= np.sqrt(np.linspace(0, 1, k))[:, None]; y[-k:] *= np.sqrt(np.linspace(1, 0, k))[:, None]; mus[i0:i0+len(y)] += y
        fin_ = max(a_+d_ for a_, _, d_ in m["montage"])
    else: x = x[:N]; mus[:len(x)] += x; fin_ = duree
    if m.get("etouffe"):
        a_, b_ = m["etouffe"]; i, j, k = int(a_*SR), int(b_*SR), int(.02*SR); y = np.stack([passe_bas(mus[:j+k, c_], 1250) for c_ in (0, 1)], 1); t_ = np.arange(j+k)/SR; ouv = np.clip((t_-a_)/max(.01, b_-a_), 0, 1)
        y = y*(1-ouv[:, None]**4)+np.stack([passe_bas(mus[:j+k, c_], 4500) for c_ in (0, 1)], 1)*ouv[:, None]**4; e = np.clip((t_-a_)/.9, 0, 1)*(1.0+.5*ouv)*m.get('etouffeVolume', 1); y = y*e[:, None]*1.5; w = np.ones(j+k); w[j-k:] = np.linspace(1, 0, 2*k); mus[:j+k] = y*w[:, None]+mus[:j+k]*(1-w)[:, None]; mus[:i] = 0
    if m.get("queue"):
        n = int(m["queue"]*SR); f0 = int(fin_*SR); k = int(.3*SR); src = mus.copy(); src[:max(0, f0-int(.75*SR))] = 0; ir = rng.standard_normal((n, 2))*np.exp(-np.arange(n)/SR*2.1)[:, None]; F = N+n
        w = np.ones(N); w[max(0, f0-k):f0] = np.linspace(1, 0, k)[:max(0, min(k, f0))]; w[f0:] = 0; mus *= w[:, None]
        for c_ in (0, 1): q = passe_bas(ir[:, c_], 5200); q /= np.sqrt((q**2).sum()); mus[:, c_] += .5*np.fft.irfft(np.fft.rfft(src[:, c_], F)*np.fft.rfft(q, F), F)[:N]
    mus *= g_
elif m:
    debut_ = float(m.get("debut", 0)); duree -= debut_  # « debut » : la musique commence plus tard, ses temps se comptent depuis là
    tps = 60/m.get("bpm", 120); fin = max(0, min(m.get("fin") or 1e9, duree-1.2)); rythme = m.get("rythme", 0)
    ACC = [(48, [60, 64, 67, 71]), (45, [57, 60, 64, 67]), (41, [57, 60, 65, 69]), (43, [59, 62, 65, 69])]
    MEL = [0, None, 2, 3, None, 1, None, 2]
    style = m.get("style", "douce")
    if style == "electro":
        ACC = [(45, [57, 60, 64, 69]), (41, [57, 60, 65, 69]), (48, [55, 60, 64, 67]), (43, [55, 59, 62, 67])]
        for b in range(int(fin/tps)):
            t = b*tps; bas, ac = ACC[(b//4) % 4]
            if b % 4 == 0: poser(mus, nappe(ac, min(4*tps, duree-t)), t, .13)
            for q in range(4):
                poser(mus, synthe(ac[(b*4+q*3) % 4]+12), t+q*tps/4, .10+.05*(q == 0), (-.45, .2, .45, -.2)[q])
                if t >= rythme and q: poser(mus, basse(bas-12, .17), t+q*tps/4, .30)
            if t >= rythme:
                poser(mus, grosse_caisse(), t, .8); poser(mus, shaker(), t+tps/2, .3, .3)
                if b % 2: poser(mus, claquement(), t, .3)
        FIN = [45, 57, 64, 69, 76]
    elif style == "cinema":  # nappes, piano, ostinato puis percussions ; "rythme" = entrée des percussions, "calme" = moment où elles s'arrêtent
        ACC = [(38, [62, 65, 69, 74]), (34, [58, 65, 70, 74]), (41, [60, 65, 69, 72]), (36, [60, 64, 67, 72])]; calme = m.get("calme", fin)
        for b in range(int(round(fin/tps))):
            t = b*tps; bas, ac = ACC[(b//4) % 4]; k = min(1, t/max(rythme, 1)); fort = rythme <= t < calme-.01
            if b % 4 == 0: poser(mus, cordes([bas, bas+12]+ac, min(4*tps*1.12, duree-t)), t, .2+.2*k)
            if b % 2 == 0 or k > .5: poser(mus, piano(ac[(b*3) % 4]+12*(b % 4 == 2)), t, .24, .15)
            if .3*rythme <= t < calme: [poser(mus, archet(ac[(q+b) % 3]), t+q*tps/2, .10+.10*k, -.25) for q in range(2)]
            if fort:
                poser(mus, taiko(), t, .8 if b % 4 == 0 else .42)
                if b % 4 == 3: [poser(mus, taiko(1.3), t+q*tps/4, .22+.08*q, .3) for q in (1, 2, 3)]
                [poser(mus, archet(ac[(q*2+b) % 4]+12), t+q*tps/4, .09, .35) for q in range(4)]
        FIN = [38, 50, 62, 69, 74]
    elif style == "rap":  # guitare étouffée, piano, batterie. « rythme » = arrivée de la batterie, « pause » = [début, fin] sans batterie
        ACC = [(40, [64, 67, 71]), (36, [64, 67, 72]), (45, [64, 69, 72]), (35, [63, 66, 71])]; PZ = m.get("pause") or [1e9, 1e9]
        CHUG = [0, 0, None, 0, 3, 0, None, 5, 0, 0, 7, None, 0, 3, 2, None]; HAUT_ = [11, None, None, 12, None, None, 11, None, 7, None, None, 11, None, 9, None, None]
        for me in range(int(np.ceil(fin/tps/4))):
            t0 = me*4*tps; bas, ac = ACC[me % 4]; bat = rythme-.01 <= t0 and not (PZ[0]-.01 <= t0 < PZ[1]-.01); vide = PZ[0]-.01 <= t0 < PZ[1]-.01
            poser(mus, cordes([bas, bas+7]+[x-12 for x in ac], min(4*tps*1.08, duree-t0)), t0, .16+.14*bat)
            for q in range(16):
                t = t0+q*tps/4
                if t >= fin: break
                n = CHUG[q]
                if n is not None: g_ = guitare(bas+12+(n if me % 2 == 0 or n in (0, 7) else 0), .3 if q in (4, 10, 13) else .15); [poser(mus, g_, t+dt_, (.30 if bat else .20)*(1.15 if q % 4 == 0 else .85), p_) for dt_, p_ in ((0, -.55), (.011, .55))]
                h_ = HAUT_[q]
                if h_ is not None: poser(mus, piano(bas+36+h_ if bas+36+h_ < 92 else bas+24+h_, 1.4), t, .20 if not vide else .26, .1)
                if bat:
                    if q in ((0, 3, 10) if me % 2 == 0 else (0, 6, 10, 11)): poser(mus, kick_rap(), t, .95)
                    if q in (4, 12): poser(mus, snare(), t, .62)
                    if q % 2 == 0: poser(mus, hat(.05), t+(.012 if q % 4 else 0), .20+.1*(q % 4 == 0), .25)
                    if q in (7, 15): poser(mus, hat(.05), t, .12, .25)
                    if q == 14: poser(mus, hat(.32), t, .18, .25)
                    if q in (0, 6, 10): poser(mus, sub(bas, tps*(1.4 if q == 0 else .8)), t, .55)
            if bat: poser(mus, piano(bas-12, 2.4), t0, .3)
            if bat and me % 4 == 3: [poser(mus, snare(), t0+(12+k)*tps/4, .22+.12*k) for k in range(1, 4)]
        FIN = [28, 40, 52, 59, 64]
    elif style == "folk":
        ACC = [(43, [55, 59, 62, 67]), (48, [55, 60, 64, 67]), (40, [55, 59, 64, 67]), (50, [57, 62, 66, 69])]
        for b in range(int(fin/tps)):
            t = b*tps; bas, ac = ACC[(b//4) % 4]
            poser(mus, corde(bas if b % 2 == 0 else bas+7, 1.4), t, .34)
            for q, n in ((0, 3 if b % 2 == 0 else 1), (1, 2), (1.5, 1) if b % 4 == 3 else (1, 0)): poser(mus, corde(ac[n]+12*(b % 8 == 6), 1.1), t+q*tps/2, .22, (-.25, .25)[int(q) % 2])
            if t >= rythme:
                if b % 2 == 0: poser(mus, grosse_caisse(), t, .45)
                else: poser(mus, claquement(), t, .28)
                poser(mus, shaker(), t+tps/2, .2, .4)
        FIN = [43, 55, 62, 67, 71]
    else:
        FIN = [48, 60, 64, 67, 72]
        for b in range(int(fin/tps)):
            t = b*tps; bas, ac = ACC[(b//4) % 4]
            if b % 4 == 0: poser(mus, nappe(ac, min(4*tps, duree-t)), t, .10)
            for q in range(2):
                i = MEL[(b % 4)*2+q]; tq = t+q*tps/2+(.03*tps if q else 0)
                if i is not None: poser(mus, marimba(ac[i]+12), tq, .26, (-.3, .3)[q])
                if t >= rythme: poser(mus, shaker(), tq, .16+.1*q, .4)
            if t >= rythme:
                poser(mus, basse(bas-12+(7 if b % 4 == 2 else 0)), t, .34)
                if b % 2 == 0: poser(mus, grosse_caisse(), t, .75)
                else: poser(mus, claquement(), t, .30)
    for i, n in enumerate(FIN): poser(mus, {'folk': corde, 'cinema': piano, 'rap': piano}.get(style, marimba)(n, 3 if style in ('cinema', 'rap') else 1.5), fin+i*.03, .3)
    duree += debut_; q_ = int(debut_*SR); mus = np.concatenate([np.zeros((q_, 2)), mus])[:N] if q_ else mus
    e = int(.19*SR); mus[e:, 0] += .16*mus[:-e, 1]; mus[e:, 1] += .16*mus[:-e, 0]
    if style in ("cinema", "rap"):  # réverbération de grande salle
        n = int(2.6*SR); ir = rng.standard_normal((n, 2))*np.exp(-np.arange(n)/SR*2.6)[:, None]; F = N+n
        for c_ in (0, 1): q = passe_bas(ir[:, c_], 4200); q /= np.sqrt((q**2).sum()); mus[:, c_] += (.34 if style == 'cinema' else .13)*np.fft.irfft(np.fft.rfft(mus[:, c_], F)*np.fft.rfft(q, F), F)[:N]
    mus *= m.get("volume", 1)
env_ = np.zeros((N, 2)); creux = np.ones(N)
for c in bruits:
    nom, t0 = c["son"], c["t"]
    if t0 < 0: continue
    g = c.get("volume", .6)*VB
    sien = nom.startswith("medias/") and ".." not in nom and (dos / nom).is_file()  # un son du projet : "son": "medias/pluie.ogg"
    if sien or ZS and (nom in LISTE or nom in ALIAS) and "i" not in c:
        try: x = vrai_fichier(nom) if sien else vrai(ALIAS.get(nom, nom))
        except Exception as e_: print("bruitage illisible :", nom); continue
        if c.get("depart"): x = x[int(c["depart"]*SR):]
        if c.get("duree"): n = int(c["duree"]*SR); x = x[:n].copy(); k = min(len(x), int(.04*SR)); x[-k:] *= np.linspace(1, 0, k)[:, None]
        if c.get("fondu"): k = min(len(x), int(c["fondu"]*SR)); x = x.copy(); x[:k] *= np.linspace(0, 1, k)[:, None]; x[-k:] *= np.linspace(1, 0, k)[:, None]
        if c.get("hauteur"): x = x[(np.arange(int(len(x)/c["hauteur"]))*c["hauteur"]).astype(int)]
        a = int((t0-(LISTE[nom]["s"]/c.get("hauteur", 1) if nom in LISTE else 0))*SR); x = x[max(0, -a):]; a = max(0, a)
        if a >= N: continue
        pan = c.get("pan", 0); x = x[:N-a]*g*np.array([min(1, 1-pan), min(1, 1+pan)]); mix[a:a+len(x)] += x; env_[a:a+len(x)] += x*c.get("piece", .12)
        if c.get("creux"): n = int(.45*SR); i = int(t0*SR); creux[i:i+n] = np.minimum(creux[i:i+n], (1-c["creux"]*np.linspace(1, 0, n)**1.5)[:len(creux[i:i+n])])
        continue
    f = SONS.get(nom)
    if not f: print("bruitage inconnu :", nom); continue
    poser(mix, f(c["i"]) if "i" in c else f(), t0, g, c.get("pan", 0))
if env_.any():  # une petite pièce autour des bruitages, sinon ils sonnent collés
    n = int(.9*SR); ir = rng.standard_normal((n, 2))*np.exp(-np.arange(n)/SR*8)[:, None]; F = N+n
    for c_ in (0, 1): q = passe_bas(ir[:, c_], 5000); q /= np.sqrt((q**2).sum()); mix[:, c_] += np.fft.irfft(np.fft.rfft(env_[:, c_], F)*np.fft.rfft(q, F), F)[:N]
mus *= creux[:, None]
_d, _fin = 0, None
for _s in P["scenes"]:  # le son d'une vidéo importée suit chaque plan : coupe, ordre, vitesse
    _p, _v, _o = _s.get("piste"), _s.get("vitesse") or 1, _s.get("decalage") or 0; t0 = _d; _d += _s["duree"]
    if not _p or not _p.get("volume", 1): _fin = None; continue
    nom = _p["fichier"]
    if not nom.startswith("medias/") or ".." in nom or not (dos/nom).is_file(): continue
    de = _p.get("depart", 0)+_o; lie = _fin == (nom, round(de, 2), _v); _fin = (nom, round(de+_s["duree"]*_v, 2), _v); q_, at = _v, []
    while q_ < .5: at.append("atempo=0.5"); q_ /= .5
    while q_ > 2: at.append("atempo=2"); q_ /= 2
    r_ = subprocess.run([ff, "-loglevel", "error", "-ss", str(de), "-t", str(_s["duree"]*_v), "-i", str(dos/nom), "-vn", "-af", ",".join(at+[f"atempo={q_}"]) if _v != 1 else "anull", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True)
    x = np.frombuffer(r_.stdout, "<f4").reshape(-1, 2).astype(float)*_p.get("volume", 1); a = round(t0*SR); x = x[:max(0, min(round(_s["duree"]*SR), N-a))]
    if not len(x): continue
    if not lie: k = min(len(x), 240); x[:k] *= np.linspace(0, 1, k)[:, None]
    mix[a:a+len(x)] += x
if cfg.get("voix") and (dos / cfg["voix"]).exists():
    v = charger(dos / cfg["voix"])[:N]*VV; niv = np.zeros(N); niv[:len(v)] = np.abs(v).max(1)
    k = int(.25*SR); env = np.convolve(np.pad(niv[::480] > .02, 25, mode="edge"), np.ones(51)/51, "same")[25:-25]
    duc = 1-.68*np.clip(np.interp(np.arange(N), np.arange(len(env))*480, env)*2.5, 0, 1); mus *= duc[:, None]; mix *= .75; mix[:len(v)] += v*1.1
out = mix+mus; out[-int(.05*SR):] *= np.linspace(1, 0, int(.05*SR))[:, None]
(dos/"sortie").mkdir(exist_ok=True)
# finition : compression légère, volume des plateformes (-14 LUFS), crêtes à -1 dB
brut = (out/max(1e-6, np.abs(out).max())*.9).astype("<f4").tobytes(); ent = ["-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-"]
niv_ = subprocess.run([ff, "-hide_banner", *ent, "-af", "acompressor=threshold=-20dB:ratio=2:attack=25:release=220:makeup=1,ebur128", "-f", "null", "-"], input=brut, capture_output=True).stderr.decode("utf8", "ignore")
import re
v_ = re.findall(r"I:\s+(-?[\d.]+) LUFS", niv_); gain = min(24, max(-24, float(cfg.get("niveau", -14))-float(v_[-1]))) if v_ and float(v_[-1]) > -60 else 0
fin_f = subprocess.run([ff, "-v", "error", *ent, "-af", f"acompressor=threshold=-20dB:ratio=2:attack=25:release=220:makeup=1,volume={gain}dB,alimiter=limit=0.86:attack=4:release=90:level=disabled", "-ar", str(SR), "-c:a", "pcm_s16le", "-y", str(dos/"sortie"/"mix.wav")], input=brut, capture_output=True)
if fin_f.returncode: ecrire(dos/"sortie"/"mix.wav", np.tanh(out*.9))
