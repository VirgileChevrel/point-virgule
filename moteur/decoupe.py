"""Coupe blancs et hésitations d'un rush. Usage : python moteur/decoupe.py <projet> <rush.mp4> [--blanc 0.35] [--marge 0.08]
Écrit rush_coupe.mp4, voix.wav et mots.json (temps recalés) dans le projet. Pour retirer une prise ratée : --sauf 12.4-18.9,30-33"""
import json, re, shutil, subprocess, sys
from pathlib import Path
R = Path(__file__).resolve().parent.parent; dos = R/"projets"/sys.argv[1]; src = sys.argv[2]
opt = lambda k, d: type(d)(sys.argv[sys.argv.index(k)+1]) if k in sys.argv else d
blanc, marge = opt("--blanc", .35), opt("--marge", .08); sauf = [tuple(map(float, x.split("-"))) for x in opt("--sauf", "").split(",") if x]
brut = dos/"mots_brut.json"
if not brut.exists() or "--retranscrire" in sys.argv: subprocess.run([sys.executable, str(R/"moteur"/"transcrire.py"), src, str(brut)], check=True)
mots = [m for m in json.loads(brut.read_text("utf8")) if not re.fullmatch(r"(euh+|heu+|hum+|hmm+|ben)[\W]*", m["mot"], re.I) and not any(a <= (m["debut"]+m["fin"])/2 <= b for a, b in sauf)]
if not mots: sys.exit("Aucun mot détecté")
blocs = []
for m in mots:
    a, b = max(0, m["debut"]-marge), m["fin"]+marge
    if blocs and m["debut"]-blocs[-1][2] <= blanc and not any(blocs[-1][2] <= x < m["debut"] for x, _ in sauf): blocs[-1][1] = b; blocs[-1][2] = m["fin"]
    else: blocs.append([max(a, blocs[-1][1] if blocs else 0), b, m["fin"]])
fps = 30; blocs = [(round(a*fps)/fps, round(b*fps)/fps) for a, b, _ in blocs]
out, t = [], 0
for a, b in blocs:
    out += [dict(m, debut=round(max(0, m["debut"]-a)+t, 3), fin=round(min(b, m["fin"])-a+t, 3)) for m in mots if a <= (m["debut"]+m["fin"])/2 < b]; t += b-a
ff = shutil.which("ffmpeg") or str(R/"node_modules"/"ffmpeg-static"/("ffmpeg.exe" if sys.platform == "win32" else "ffmpeg"))
g = "[0:v]fps=30,setpts=PTS-STARTPTS,split=%d%s;" % (len(blocs), "".join(f"[s{i}]" for i in range(len(blocs)))) + "[0:a]asplit=%d%s;" % (len(blocs), "".join(f"[t{i}]" for i in range(len(blocs))))
g += "".join(f"[s{i}]trim={a}:{b},setpts=PTS-STARTPTS[v{i}];[t{i}]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st={b-a-.01}:d=0.01[a{i}];" for i, (a, b) in enumerate(blocs))
g += "".join(f"[v{i}][a{i}]" for i in range(len(blocs))) + f"concat=n={len(blocs)}:v=1:a=1[v][a]"
(dos/"filtre.txt").write_text(g)
subprocess.run([ff, "-y", "-loglevel", "error", "-i", src, "-filter_complex_script", str(dos/"filtre.txt"), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-crf", "17", "-preset", "veryfast", "-c:a", "aac", "-b:a", "256k", str(dos/"rush_coupe.mp4")], check=True)
(dos/"filtre.txt").unlink(); subprocess.run([ff, "-y", "-loglevel", "error", "-i", str(dos/"rush_coupe.mp4"), "-vn", str(dos/"voix.wav")], check=True)
(dos/"mots.json").write_text(json.dumps(out, ensure_ascii=False, indent=0), "utf8"); print(f"{len(blocs)} blocs gardés, durée {t:.2f} s")
