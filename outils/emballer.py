"""Fabrique construit/Point-Virgule.zip et construit/version.json (ce que lit le bouton de mise à jour).
Usage : python outils/emballer.py          Seuls les fichiers suivis par git entrent dans le zip."""
import hashlib, json, re, subprocess, sys, zipfile
from pathlib import Path
R = Path(__file__).resolve().parent.parent; S = R / "construit"
HORS = ("bureau/", "outils/", ".github/", ".git", "CONTRIBUER.md", "README.md", "NOUVEAUTES.md")
version = json.loads((R / "package.json").read_text("utf-8"))["version"]
if not re.fullmatch(r"\d+\.\d+\.\d+", version): sys.exit(f"Version invalide dans package.json : {version}")
sections = re.findall(r"^## (\S+)\n(.*?)(?=^## |\Z)", (R / "NOUVEAUTES.md").read_text("utf-8"), re.M | re.S)
if not sections or sections[0][0] != version: sys.exit(f"NOUVEAUTES.md doit commencer par une section « ## {version} »")
notes = [l[2:].strip() for l in sections[0][1].splitlines() if l.startswith("- ")][:8]
if not notes: sys.exit("Aucune nouveauté écrite pour cette version")
noms = sorted(n for n in subprocess.run(["git", "ls-files", "-z"], cwd=R, capture_output=True, check=True).stdout.decode().split("\0") if n and not n.startswith(HORS))
for vital in ("appli/serveur.mjs", "moteur/cli.mjs", "package.json", "package-lock.json"):
    if vital not in noms: sys.exit(f"Il manque {vital}")
S.mkdir(exist_ok=True); f = S / "Point-Virgule.zip"
with zipfile.ZipFile(f, "w", zipfile.ZIP_DEFLATED) as z:
    for n in noms: z.write(R / n, f"Point-Virgule/{n}")
(S / "version.json").write_text(json.dumps(dict(version=version, sha256=hashlib.sha256(f.read_bytes()).hexdigest(), notes=notes), ensure_ascii=False, indent=1), "utf-8")
(S / "notes.md").write_text("\n".join(f"- {n}" for n in notes) + "\n", "utf-8")
print(f"Point-Virgule {version} : {len(noms)} fichiers, {f.stat().st_size / 1e6:.1f} Mo")
