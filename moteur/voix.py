"""Voix de synthèse française locale (Piper). Usage : python moteur/voix.py <projet> [--voix fr_FR-siwis-medium]
Lit projets/<projet>/script.txt, écrit voix.wav puis mots.json."""
import subprocess, sys
from pathlib import Path
from modules import besoin
besoin("piper", "piper-tts", "faster-whisper")
R = Path(__file__).resolve().parent.parent; dos = R/"projets"/sys.argv[1]
nom = sys.argv[sys.argv.index("--voix")+1] if "--voix" in sys.argv else "fr_FR-siwis-medium"
v = R/"modeles-ia"/"piper"; v.mkdir(parents=True, exist_ok=True)
if not (v/f"{nom}.onnx").exists(): subprocess.run([sys.executable, "-m", "piper.download_voices", "--data-dir", str(v), nom], check=True)
subprocess.run([sys.executable, "-m", "piper", "--data-dir", str(v), "-m", nom, "--sentence-silence", "0.25", "-f", str(dos/"voix.wav"), "-i", str(dos/"script.txt")], check=True)
subprocess.run([sys.executable, str(R/"moteur"/"transcrire.py"), str(dos/"voix.wav"), str(dos/"mots.json")], check=True)
