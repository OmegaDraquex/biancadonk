import hashlib
import io
import json
import urllib.parse
import urllib.request
from PIL import Image, ImageOps

ua = "BiancadonkMathApp/2.0 (personal educational app)"

su = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
    "action": "query",
    "list": "search",
    "srnamespace": "6",
    "srsearch": "Johannes Kepler 1610 portrait jpg",
    "srlimit": "5",
    "format": "json",
})
with urllib.request.urlopen(urllib.request.Request(su, headers={"User-Agent": ua}), timeout=20) as r:
    hits = json.loads(r.read().decode("utf-8"))["query"]["search"]
print("HITS:", [h["title"] for h in hits])
chosen = hits[0]["title"].replace("File:", "")

u = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
    "action": "query",
    "titles": f"File:{chosen}",
    "prop": "imageinfo",
    "iiprop": "url|extmetadata",
    "iiurlwidth": "540",
    "format": "json",
})
with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": ua}), timeout=20) as r:
    d = json.loads(r.read().decode("utf-8"))
info = next(v["imageinfo"][0] for v in d["query"]["pages"].values() if "imageinfo" in v)

raw = urllib.request.urlopen(
    urllib.request.Request(info.get("thumburl") or info["url"], headers={"User-Agent": ua}),
    timeout=25,
).read()
img = ImageOps.fit(
    ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB"),
    (360, 480),
    method=Image.Resampling.LANCZOS,
    centering=(0.5, 0.25),
)
buf = io.BytesIO()
img.save(buf, format="WEBP", quality=68, method=6)
b = buf.getvalue()
open(r"C:\Users\MonsterPC\mathapp\assets\collectibles\kepler.webp", "wb").write(b)

sha1 = hashlib.sha1(b).hexdigest()
lic = info.get("extmetadata", {}).get("LicenseShortName", {}).get("value", "PD-old-100")

cp = r"C:\Users\MonsterPC\mathapp\src\data\collectibles.ts"
txt = open(cp, encoding="utf-8").read()
m = txt.index("[\n")
e = txt.index("\n];")
arr = json.loads(txt[m : e + 2])
arr = [x for x in arr if x["id"] != "kepler"]
arr.append({
    "id": "kepler",
    "title": "Johannes Kepler",
    "subtitle": "Astronomer & Mathematician",
    "category": "scientist",
    "year": "1610",
    "license": lic,
    "commonsFile": chosen,
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(chosen),
    "sha1": sha1,
})
open(cp, "w", encoding="utf-8").write(txt[:m] + json.dumps(arr, indent=2, ensure_ascii=False) + txt[e + 2 :])

ip = r"C:\Users\MonsterPC\mathapp\src\data\collectibleImages.ts"
itxt = open(ip, encoding="utf-8").read()
if "'kepler':" not in itxt:
    open(ip, "w", encoding="utf-8").write(
        itxt.replace("};", "  'kepler': require('../../assets/collectibles/kepler.webp'),\n};")
    )

print(f"OK kepler.webp ({len(b)/1024:.1f} KB) [{lic}] total={len(arr)}")
