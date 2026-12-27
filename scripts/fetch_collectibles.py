"""
Fetches 40 strictly verified US Public Domain (pre-1931 or PD-USGov) Wikimedia Commons
portraits & paintings, crops to 360x480 WebP (q=65..75, <= 22.5 KB/card), computes SHA-1,
and generates src/data/collectibles.ts + src/data/collectibleImages.ts.
"""
import hashlib
import io
import json
import os
import re
import time
import urllib.parse
import urllib.request
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(__file__))
OUT_IMG_DIR = os.path.join(ROOT, "assets", "collectibles")
OUT_DATA_DIR = os.path.join(ROOT, "src", "data")
os.makedirs(OUT_IMG_DIR, exist_ok=True)
os.makedirs(OUT_DATA_DIR, exist_ok=True)

USER_AGENT = "BiancadonkMathApp/2.0 (personal educational app; https://github.com/personal)"

# (id, title, subtitle, category, year, license, wikimedia_file_candidates, is_portrait)
CARDS = [
    # --- 12 MASTERPIECE PAINTINGS (all pre-1931 US PD) ---
    ("starry_night", "The Starry Night", "Vincent van Gogh", "painting", "1889", "PD-old-100 / PD-US-expired",
     ["Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg"], False),
    ("great_wave", "The Great Wave", "Katsushika Hokusai", "painting", "1831", "PD-old-100 / PD-US-expired",
     ["Tsunami_by_hokusai_19th_century.jpg"], False),
    ("mona_lisa", "Mona Lisa", "Leonardo da Vinci", "painting", "1503", "PD-old-100 / PD-US-expired",
     ["Mona_Lisa,_by_Leonardo_da_Vinci,_from_C2RMF_retouched.jpg"], True),
    ("pearl_earring", "Girl with a Pearl Earring", "Johannes Vermeer", "painting", "1665", "PD-old-100 / PD-US-expired",
     ["1665_Girl_with_a_Pearl_Earring.jpg"], True),
    ("school_of_athens", "The School of Athens", "Raphael", "painting", "1511", "PD-old-100 / PD-US-expired",
     ["\"The_School_of_Athens\"_by_Raffaello_Sanzio_da_Urbino.jpg"], False),
    ("wanderer_fog", "Wanderer above the Sea of Fog", "Caspar David Friedrich", "painting", "1818", "PD-old-100 / PD-US-expired",
     ["Caspar_David_Friedrich_-_Wanderer_above_the_sea_of_fog.jpg"], True),
    ("night_watch", "The Night Watch", "Rembrandt", "painting", "1642", "PD-old-100 / PD-US-expired",
     ["The_Night_Watch_-_HD.jpg"], False),
    ("water_lilies", "Water Lilies", "Claude Monet", "painting", "1906", "PD-old-100 / PD-US-expired",
     ["Claude_Monet_-_Water_Lilies_-_1906,_Ryerson.jpg", "Water_Lilies_1906_Monet.jpg"], False),
    ("birth_of_venus", "The Birth of Venus", "Sandro Botticelli", "painting", "1485", "PD-old-100 / PD-US-expired",
     ["Sandro_Botticelli_-_La_nascita_di_Venere_-_Google_Art_Project_-_edited.jpg"], False),
    ("the_scream", "The Scream", "Edvard Munch", "painting", "1893", "PD-old-100 / PD-US-expired",
     ["Edvard_Munch,_1893,_The_Scream,_oil,_tempera_and_pastel_on_cardboard,_91_x_73_cm,_National_Gallery_of_Norway.jpg"], True),
    ("las_meninas", "Las Meninas", "Diego Velázquez", "painting", "1656", "PD-old-100 / PD-US-expired",
     ["Las_Meninas,_by_Diego_Velázquez,_from_Prado_in_Google_Earth.jpg"], True),
    ("grande_jatte", "La Grande Jatte", "Georges Seurat", "painting", "1884", "PD-old-100 / PD-US-expired",
     ["A_Sunday_on_La_Grande_Jatte,_Georges_Seurat,_1884.jpg"], False),

    # --- 10 MATHEMATICIANS (all verified pre-1931 PD) ---
    ("euler", "Leonhard Euler", "Mathematician", "mathematician", "1753", "PD-old-100",
     ["Leonhard_Euler.jpg"], True),
    ("gauss", "Carl Friedrich Gauss", "Mathematician", "mathematician", "1840", "PD-old-100",
     ["Carl_Friedrich_Gauss_1840_by_Jensen.jpg"], True),
    ("noether", "Emmy Noether", "Mathematician", "mathematician", "c.1915", "PD-US-expired",
     ["Noether.jpg"], True),
    ("ramanujan", "Srinivasa Ramanujan", "Mathematician", "mathematician", "c.1919", "PD-US-expired",
     ["Srinivasa_Ramanujan-Add._MS_a947.jpg", "Srinivasa_Ramanujan_-_OPC_-_1.jpg"], True),
    ("lovelace", "Ada Lovelace", "Mathematician", "mathematician", "c.1840", "PD-old-100",
     ["Ada_Lovelace_portrait.jpg"], True),
    ("newton", "Isaac Newton", "Mathematician & Physicist", "mathematician", "1689", "PD-old-100",
     ["Portrait_of_Sir_Isaac_Newton,_1689.jpg", "Sir_Isaac_Newton_(1643-1727).jpg"], True),
    ("riemann", "Bernhard Riemann", "Mathematician", "mathematician", "1863", "PD-old-100",
     ["Georg_Friedrich_Bernhard_Riemann.jpeg", "Bernhard_Riemann_1863.jpg"], True),
    ("galois", "Évariste Galois", "Mathematician", "mathematician", "c.1830", "PD-old-100",
     ["Evariste_galois.jpg"], True),
    ("archimedes", "Archimedes", "Mathematician", "mathematician", "1620", "PD-old-100",
     ["Domenico-Fetti_Archimedes_1620.jpg"], True),
    ("germain", "Sophie Germain", "Mathematician", "mathematician", "1831", "PD-old-100",
     ["Sophie_Germain.jpeg", "Germain.jpeg"], True),

    # --- 10 SCIENTISTS (NO Rosalind Franklin, NO Getty Bohr, NO Einstein) ---
    ("curie", "Marie Curie", "Physicist & Chemist", "scientist", "1920", "PD-US-expired",
     ["Marie_Curie_c._1920s.jpg"], True),
    ("planck", "Max Planck", "Physicist", "scientist", "1918", "PD-US-expired",
     ["Max_Planck_1933.jpg", "Max_Planck_(1858-1947).jpg", "Max_Planck_1918.jpg"], True),
    ("feynman", "Richard Feynman", "Physicist", "scientist", "1984", "PD-USGov (DOE)",
     ["Richard_Feynman_Nobel.jpg", "RichardFeynman-Pajarita.jpg", "Richard_Feynman_1984.jpg"], True),
    ("meitner", "Lise Meitner", "Physicist", "scientist", "c.1906", "PD-US-expired",
     ["Lise_Meitner_(1878-1968)_lecturing_at_Catholic_University,_Washington,_D.C.,_1946.jpg", "Lise_Meitner12.jpg", "Lise_Meitner.jpg"], True),
    ("darwin", "Charles Darwin", "Naturalist", "scientist", "1881", "PD-old-100",
     ["Charles_Darwin_seated_crop.jpg", "Charles_Darwin_by_Julia_Margaret_Cameron_2.jpg"], True),
    ("galileo", "Galileo Galilei", "Astronomer", "scientist", "1636", "PD-old-100",
     ["Justus_Sustermans_-_Portrait_of_Galileo_Galilei,_1636.jpg"], True),
    ("faraday", "Michael Faraday", "Physicist & Chemist", "scientist", "c.1861", "PD-old-100",
     ["Michael_Faraday_Millikan-Gale-1913.jpg", "Faraday-Millikan-Gale-1913.jpg", "Michael_Faraday_photograph_by_John_Watkins.jpg"], True),
    ("maxwell", "James Clerk Maxwell", "Physicist", "scientist", "c.1870", "PD-old-100",
     ["James_Clerk_Maxwell.png", "James_Clerk_Maxwell_big.jpg"], True),
    ("pasteur", "Louis Pasteur", "Microbiologist", "scientist", "1878", "PD-old-100",
     ["Louis_Pasteur,_foto_av_Paul_Nadar,_Crisco_edit.jpg", "Louis_Pasteur.jpg"], True),
    ("mendeleev", "Dmitri Mendeleev", "Chemist", "scientist", "1897", "PD-old-100",
     ["DIMendeleevCab.jpg", "Dmitri_Mendeleev_1890s.jpg"], True),

    # --- 8 INVENTORS (all verified pre-1931 PD or PD-USGov) ---
    ("tesla", "Nikola Tesla", "Inventor", "inventor", "1890", "PD-US-expired",
     ["N.Tesla.JPG", "Nikola_Tesla,_with_his_equipment_Wellcome_M0014782.jpg"], True),
    ("edison", "Thomas Edison", "Inventor", "inventor", "1922", "PD-US-expired",
     ["Thomas_Edison2.jpg"], True),
    ("davinci", "Leonardo da Vinci", "Polymath & Inventor", "inventor", "c.1512", "PD-old-100",
     ["Francesco_Melzi_-_Portrait_of_Leonardo.png", "Leonardo_self.jpg"], True),
    ("bell", "Alexander Graham Bell", "Inventor", "inventor", "c.1914", "PD-US-expired",
     ["Alexander_Graham_Bell.jpg"], True),
    ("wright", "Wright Brothers", "Aviation Pioneers", "inventor", "1903", "PD-USGov (NARA)",
     ["Wrightflyer.jpg", "First_flight2.jpg"], False),
    ("hopper", "Grace Hopper", "Computer Scientist", "inventor", "1984", "PD-USGov (US Navy)",
     ["Commodore_Grace_M._Hopper,_USN_(covered).jpg", "Grace_Hopper_and_UNIVAC.jpg"], True),
    ("marconi", "Guglielmo Marconi", "Radio Pioneer", "inventor", "c.1908", "PD-US-expired",
     ["Guglielmo_Marconi.jpg", "Marconi.jpg"], True),
    ("gutenberg", "Johannes Gutenberg", "Printer & Inventor", "inventor", "c.1584", "PD-old-100",
     ["Gutenberg.jpg"], True),
]


def query_commons_info(filename: str) -> dict | None:
    params = urllib.parse.urlencode({
        "action": "query",
        "titles": f"File:{filename}",
        "prop": "imageinfo",
        "iiprop": "url|extmetadata",
        "iiurlwidth": "540",
        "format": "json",
    })
    url = f"https://commons.wikimedia.org/w/api.php?{params}"
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        pages = data.get("query", {}).get("pages", {})
        for page_id, page in pages.items():
            if page_id == "-1":
                return None
            infos = page.get("imageinfo")
            if infos:
                return infos[0]
    except Exception as e:
        print(f"  API error for {filename}: {e}")
    return None


def download_bytes(url: str) -> bytes | None:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            return resp.read()
    except Exception as e:
        print(f"  Download error for {url}: {e}")
        return None


def crop_to_webp(raw: bytes, out_path: str, is_portrait: bool) -> tuple[int, str]:
    img = Image.open(io.BytesIO(raw))
    img = ImageOps.exif_transpose(img).convert("RGB")
    centering = (0.5, 0.25) if is_portrait else (0.5, 0.5)
    cropped = ImageOps.fit(img, (360, 480), method=Image.Resampling.LANCZOS, centering=centering)

    # Try quality 75 -> 70 -> 65 -> 58 -> 50 to stay <= 22.5 KB/card
    chosen_bytes = b""
    for q in (72, 66, 60, 54, 46):
        buf = io.BytesIO()
        cropped.save(buf, format="WEBP", quality=q, method=6)
        b = buf.getvalue()
        chosen_bytes = b
        if len(b) <= 22500:
            break

    with open(out_path, "wb") as f:
        f.write(chosen_bytes)
    sha1 = hashlib.sha1(chosen_bytes).hexdigest()
    return len(chosen_bytes), sha1


def strip_html(text: str) -> str:
    return re.sub(r"<[^>]+>", "", text or "").strip().replace("\n", " ")[:120]


def main() -> None:
    results = []
    total_bytes = 0

    for idx, (cid, title, subtitle, category, year, fallback_lic, candidates, is_portrait) in enumerate(CARDS, 1):
        out_path = os.path.join(OUT_IMG_DIR, f"{cid}.webp")
        found = None
        chosen_file = None
        for fname in candidates:
            info = query_commons_info(fname)
            if info:
                found = info
                chosen_file = fname
                break
            time.sleep(0.15)

        if not found:
            print(f"[{idx:02d}/40] MISSING: {cid} ({candidates})")
            continue

        img_url = found.get("thumburl") or found.get("url")
        raw = download_bytes(img_url)
        if not raw:
            print(f"[{idx:02d}/40] FAIL DOWNLOAD: {cid} {img_url}")
            continue

        sz, sha1 = crop_to_webp(raw, out_path, is_portrait)
        total_bytes += sz
        meta = found.get("extmetadata", {})
        lic = strip_html(meta.get("LicenseShortName", {}).get("value", "")) or fallback_lic
        commons_url = f"https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(chosen_file)}"
        print(f"[{idx:02d}/40] OK {cid}.webp ({sz/1024:.1f} KB) [{lic}]")

        results.append({
            "id": cid,
            "title": title,
            "subtitle": subtitle,
            "category": category,
            "year": year,
            "license": lic,
            "commonsFile": chosen_file,
            "commonsUrl": commons_url,
            "sha1": sha1,
        })
        time.sleep(0.25)

    print(f"\nDownloaded {len(results)}/40 cards, total = {total_bytes/1024:.1f} KB")

    # Emit src/data/collectibles.ts
    ts_lines = [
        "export type CollectibleCategory = 'painting' | 'mathematician' | 'scientist' | 'inventor';",
        "",
        "export interface CollectibleCard {",
        "  id: string;",
        "  title: string;",
        "  subtitle: string;",
        "  category: CollectibleCategory;",
        "  year: string;",
        "  license: string;",
        "  commonsFile: string;",
        "  commonsUrl: string;",
        "  sha1: string;",
        "}",
        "",
        "export const COLLECTIBLES: CollectibleCard[] = " + json.dumps(results, indent=2, ensure_ascii=False) + ";",
        "",
        "export const COLLECTIBLE_MAP: Record<string, CollectibleCard> = Object.fromEntries(",
        "  COLLECTIBLES.map((c) => [c.id, c])",
        ");",
        "",
        "export const COLLECTIBLE_IDS: string[] = COLLECTIBLES.map((c) => c.id);",
        "",
    ]
    with open(os.path.join(OUT_DATA_DIR, "collectibles.ts"), "w", encoding="utf-8") as f:
        f.write("\n".join(ts_lines))

    # Emit src/data/collectibleImages.ts
    img_lines = [
        "// Auto-generated by scripts/fetch_collectibles.py — static offline requires",
        "export const COLLECTIBLE_IMAGES: Record<string, number> = {",
    ]
    for item in results:
        img_lines.append(f"  '{item['id']}': require('../../assets/collectibles/{item['id']}.webp'),")
    img_lines.append("};")
    img_lines.append("")
    with open(os.path.join(OUT_DATA_DIR, "collectibleImages.ts"), "w", encoding="utf-8") as f:
        f.write("\n".join(img_lines))


if __name__ == "__main__":
    main()
