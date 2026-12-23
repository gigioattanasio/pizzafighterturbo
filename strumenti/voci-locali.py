#!/usr/bin/env python3
"""Genera le voci del gioco con VoxCPM2 sul proprio computer (gratis, nessuna persona vera clonata).
Ogni lottatore ha un campione inventato da una descrizione, voce-campione-<id>.wav, che tiene ferma la sua voce.
  node strumenti/suoni.mjs coda > coda.json
  VOXCPM_PESI=<cartella dei pesi> python strumenti/voci-locali.py coda.json <cartella dei suoni> [operaio operai [seme]]
Salta i file già presenti; per rifare una voce basta cancellare il suo .wav e cambiare il seme."""
import json, os, sys, time, zlib
import soundfile as sf, torch
from voxcpm import VoxCPM
coda, dove = json.load(open(sys.argv[1])), sys.argv[2]
k, n = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, 1)
seme = int(sys.argv[5]) if len(sys.argv) > 5 else 0
m = VoxCPM.from_pretrained(os.environ["VOXCPM_PESI"], load_denoiser=False, local_files_only=True); sr = m.tts_model.sample_rate
fatti, t0 = 0, time.time()
for v in coda[k::n]:
    f = os.path.join(dove, v["file"] + ".wav")
    if os.path.exists(f): continue
    torch.manual_seed(zlib.crc32(v["file"].encode()) % 100000 + seme)
    try: w = m.generate(text=f"({v['modo']})" + v["testo"], reference_wav_path=os.path.join(dove, f"voce-campione-{v['id']}.wav"), cfg_value=2.0, inference_timesteps=10)
    except Exception as e: print("ERRORE", v["file"], e, flush=True); continue
    sf.write(f + ".tmp.wav", w, sr); os.replace(f + ".tmp.wav", f); fatti += 1
    print("fatta", v["file"], round(len(w) / sr, 1), "s, dopo", round(time.time() - t0), flush=True)
print("FINE operaio", k, fatti, flush=True)
