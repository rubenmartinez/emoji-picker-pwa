#!/usr/bin/env python3
"""Generate data/emojis.json from pinned Unicode sources. Standard library only.

Usage: python3 scripts/build_data.py
"""
import json
import re
import unicodedata
import urllib.request
from pathlib import Path

EMOJI_VERSION = "16.0"
CLDR_VERSION = "46.0.0"
LANGS = ("en", "es")

EMOJI_TEST_URL = f"https://unicode.org/Public/emoji/{EMOJI_VERSION}/emoji-test.txt"
CLDR_BASE = f"https://raw.githubusercontent.com/unicode-org/cldr-json/{CLDR_VERSION}/cldr-json"
ANNOTATIONS_URL = CLDR_BASE + "/cldr-annotations-full/annotations/{lang}/annotations.json"
DERIVED_URL = CLDR_BASE + "/cldr-annotations-derived-full/annotationsDerived/{lang}/annotations.json"

OUTPUT = Path(__file__).resolve().parent.parent / "data" / "emojis.json"

GROUP_ES = {
    "Smileys & Emotion": "Caras y emociones",
    "People & Body": "Personas y cuerpo",
    "Animals & Nature": "Animales y naturaleza",
    "Food & Drink": "Comida y bebida",
    "Travel & Places": "Viajes y lugares",
    "Activities": "Actividades",
    "Objects": "Objetos",
    "Symbols": "Símbolos",
    "Flags": "Banderas",
}

SKIN_TONES = re.compile("[\U0001F3FB-\U0001F3FF]")
LINE = re.compile(r"^[0-9A-F ]+;\s*fully-qualified\s*#\s*(\S+)\s+E\d+\.\d+\s+(.+)$")


def normalize(s):
    decomposed = unicodedata.normalize("NFD", s)
    return "".join(c for c in decomposed if not unicodedata.combining(c)).lower().strip()


def parse_emoji_test(text):
    """Return [(emoji, group, english_name)] for fully-qualified, non-skin-tone emojis."""
    rows, group = [], None
    for line in text.splitlines():
        if line.startswith("# group:"):
            group = line.split(":", 1)[1].strip()
            continue
        m = LINE.match(line)
        if not m or group == "Component":
            continue
        emoji, name = m.groups()
        if SKIN_TONES.search(emoji):
            continue
        rows.append((emoji, group, name))
    return rows


def parse_annotations(base, derived):
    """Merge CLDR annotation files into {emoji_without_fe0f: (tts, keywords)}."""
    result = {}
    for doc in (base, derived):
        root = next(iter(doc.values()))
        for key, value in root["annotations"].items():
            tts = value.get("tts", [None])[0]
            result[key.replace("️", "")] = (tts, value.get("default", []))
    return result


def build_rows(emojis, en, es):
    groups, group_index, rows = [], {}, []
    for emoji, group, fallback_name in emojis:
        if group not in group_index:
            group_index[group] = len(groups)
            groups.append([group, GROUP_ES.get(group, group)])
        key = emoji.replace("️", "")
        en_name, en_kw = en.get(key, (None, []))
        es_name, es_kw = es.get(key, (None, []))
        en_name = en_name or fallback_name
        es_name = es_name or en_name
        terms = []
        for term in (en_name, *en_kw, es_name, *es_kw):
            t = normalize(term)
            if t and t not in terms:
                terms.append(t)
        rows.append([emoji, group_index[group], en_name, es_name, "|" + "|".join(terms) + "|"])
    return groups, rows


def fetch(url):
    print(f"Downloading {url}")
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read().decode("utf-8")


def main():
    emojis = parse_emoji_test(fetch(EMOJI_TEST_URL))
    ann = {
        lang: parse_annotations(
            json.loads(fetch(ANNOTATIONS_URL.format(lang=lang))),
            json.loads(fetch(DERIVED_URL.format(lang=lang))),
        )
        for lang in LANGS
    }
    groups, rows = build_rows(emojis, ann["en"], ann["es"])
    # One row per line keeps diffs readable when sources are bumped.
    body = ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows)
    meta = json.dumps({"emoji": EMOJI_VERSION, "cldr": CLDR_VERSION})
    groups_json = json.dumps(groups, ensure_ascii=False)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(f'{{"version":{meta},\n"groups":{groups_json},\n"emojis":[\n{body}\n]}}\n', encoding="utf-8")
    print(f"Wrote {len(rows)} emojis to {OUTPUT}")


if __name__ == "__main__":
    main()
