#!/usr/bin/env python3
"""Ascolta le frasi generate con Whisper e segnala quelle in cui si capisce altro.
  python strumenti/controlla-voci.py coda.json <cartella dei suoni> [operaio operai]"""
import difflib, json, os, re, sys, unicodedata
import whisper
coda, dove = json.load(open(sys.argv[1])), sys.argv[2]
k, n = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, 1)
NUMERI = {"38": "trentotto", "40": "quaranta", "90": "novanta", "70": "settanta", "71": "settantuno", "1938": "millenovecentotrentotto", "1000": "mille", "24": "ventiquattro", "15": "quindici", "10": "dieci", "20": "venti", "41": "quarantuno", "gps": "gipiesse", "like": "laik", "follower": "follouer", "%": " per cento"}
def liscia(t):
    t = t.lower().replace("gi-pi-esse", "gipiesse")
    for a, b in NUMERI.items(): t = re.sub(r"(?<!\d)" + re.escape(a) + r"(?!\d)", b, t)
    t = "".join(c for c in unicodedata.normalize("NFD", t) if not unicodedata.combining(c))
    return re.sub(r"[^a-z]", "", t)
m = whisper.load_model("large-v3-turbo", device="cpu")
for v in [v for v in coda if v["frase"]][k::n]:
    f = os.path.join(dove, v["file"] + ".wav")
    if not os.path.exists(f): continue
    t = m.transcribe(f, language="it", fp16=False, temperature=0, condition_on_previous_text=False)["text"].strip()
    print(json.dumps({"file": v["file"], "simile": round(difflib.SequenceMatcher(None, liscia(v["testo"]), liscia(t)).ratio(), 3), "scritto": v["testo"], "sentito": t}, ensure_ascii=False), flush=True)
