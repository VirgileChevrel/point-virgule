"""Installe un module Python manquant à la première utilisation (voix, transcription)."""
import importlib, os, subprocess, sys
def besoin(nom, *paquets):
    try: return importlib.import_module(nom)
    except ModuleNotFoundError: pass
    print("Installe le module voix, une seule fois (quelques minutes)", flush=True)
    cible = os.environ.get("PV_MODULES"); cmd = [sys.executable, "-m", "pip", "install", "--quiet", "--disable-pip-version-check"]
    if cible: cmd += ["--upgrade", "--target", cible]
    r = subprocess.run(cmd + list(paquets), stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    if r.returncode: sys.exit("Le module voix n'a pas pu être installé : vérifie ta connexion Internet. " + r.stderr[-300:])
    if cible and cible not in sys.path: sys.path.insert(0, cible)
    importlib.invalidate_caches(); return importlib.import_module(nom)
