"""Increments Android versionCode and versionName across app.json and android/app/build.gradle."""
import argparse
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP_JSON = os.path.join(ROOT, "app.json")
BUILD_GRADLE = os.path.join(ROOT, "android", "app", "build.gradle")


def next_version_name(current: str) -> str:
    m = re.match(r"^(.*-alpha)\.(\d+)$", current)
    if m:
        return f"{m.group(1)}.{int(m.group(2)) + 1}"
    m2 = re.match(r"^(.*-alpha)$", current)
    if m2:
        return f"{m2.group(1)}.2"
    m3 = re.match(r"^(\d+\.\d+\.)(\d+)$", current)
    if m3:
        return f"{m3.group(1)}{int(m3.group(2)) + 1}"
    return f"{current}.1"


def main() -> None:
    parser = argparse.ArgumentParser(description="Bump Biancadonk Android versionCode and versionName.")
    parser.add_argument("--name", help="Explicit versionName to set instead of auto-incrementing.")
    args = parser.parse_args()

    with open(APP_JSON, "r", encoding="utf-8") as f:
        app_cfg = json.load(f)

    expo = app_cfg["expo"]
    android = expo.setdefault("android", {})
    old_code = int(android.get("versionCode", 1))
    old_name = str(expo.get("version", "2.0.0-alpha"))
    new_code = old_code + 1
    new_name = args.name or next_version_name(old_name)

    android["versionCode"] = new_code
    expo["version"] = new_name

    with open(APP_JSON, "w", encoding="utf-8") as f:
        json.dump(app_cfg, f, indent=2)
        f.write("\n")

    if os.path.exists(BUILD_GRADLE):
        with open(BUILD_GRADLE, "r", encoding="utf-8") as f:
            gradle = f.read()
        gradle, c1 = re.subn(r"(\bversionCode\s+)\d+", rf"\g<1>{new_code}", gradle, count=1)
        gradle, c2 = re.subn(r'(\bversionName\s+")[^"]+(")', rf"\g<1>{new_name}\2", gradle, count=1)
        if c1 != 1 or c2 != 1:
            raise RuntimeError(f"Unexpected build.gradle match counts: versionCode={c1}, versionName={c2}")
        with open(BUILD_GRADLE, "w", encoding="utf-8") as f:
            f.write(gradle)

    print(f"Bumped Biancadonk: v{old_name} (code {old_code}) -> v{new_name} (code {new_code})")


if __name__ == "__main__":
    main()
