"""Transcription locale mot à mot. Usage : python moteur/transcrire.py <audio ou vidéo> <mots.json> [modèle=small]"""
import json, shutil, subprocess, sys
from pathlib import Path
from modules import besoin
WhisperModel = besoin("faster_whisper", "faster-whisper", "piper-tts").WhisperModel
import numpy as np
ff = shutil.which("ffmpeg") or str(Path(__file__).resolve().parent.parent/"node_modules"/"ffmpeg-static"/("ffmpeg.exe" if sys.platform == "win32" else "ffmpeg"))
son = np.frombuffer(subprocess.run([ff, "-loglevel", "error", "-i", sys.argv[1], "-vn", "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout, "<f4")
m = WhisperModel(sys.argv[3] if len(sys.argv) > 3 else "small", device="cpu", compute_type="int8")
seg, _ = m.transcribe(son, language="fr", word_timestamps=True, vad_filter=True)
mots = [dict(mot=w.word.strip(), debut=round(w.start, 3), fin=round(w.end, 3)) for s in seg for w in s.words]
net = []
for m in mots:  # Whisper sépare parfois « sous » et « -titres »
    if net and m["mot"][0] in "-'’%": net[-1]["mot"] += m["mot"]; net[-1]["fin"] = m["fin"]
    else: net.append(m)
mots = net
open(sys.argv[2], "w", encoding="utf8").write(json.dumps(mots, ensure_ascii=False, indent=0)); print(len(mots), "mots :", " ".join(w["mot"] for w in mots))
