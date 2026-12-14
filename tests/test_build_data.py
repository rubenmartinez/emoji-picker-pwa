import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

from build_data import build_rows, normalize, parse_annotations, parse_emoji_test  # noqa: E402

EMOJI_TEST = """\
# group: Smileys & Emotion
# subgroup: face-smiling
1F600                                                  ; fully-qualified     # 😀 E1.0 grinning face
# subgroup: heart
2764 FE0F                                              ; fully-qualified     # ❤️ E0.6 red heart
2764                                                   ; unqualified         # ❤ E0.6 red heart
# group: People & Body
# subgroup: hand-fingers-open
1F44B                                                  ; fully-qualified     # 👋 E0.6 waving hand
1F44B 1F3FB                                            ; fully-qualified     # 👋🏻 E1.0 waving hand: light skin tone
# group: Component
# subgroup: skin-tone
1F3FB                                                  ; component           # 🏻 E1.0 light skin tone
# group: Flags
# subgroup: country-flag
1F1EA 1F1F8                                            ; fully-qualified     # 🇪🇸 E2.0 flag: Spain
"""


def annotations(root, entries):
    return {root: {"identity": {}, "annotations": entries}}


class ParseEmojiTestTest(unittest.TestCase):
    def test_keeps_fully_qualified_with_group_and_name(self):
        rows = parse_emoji_test(EMOJI_TEST)
        self.assertEqual(
            rows,
            [
                ("😀", "Smileys & Emotion", "grinning face"),
                ("❤️", "Smileys & Emotion", "red heart"),
                ("👋", "People & Body", "waving hand"),
                ("🇪🇸", "Flags", "flag: Spain"),
            ],
        )


class ParseAnnotationsTest(unittest.TestCase):
    def test_merges_files_and_strips_variation_selector_from_keys(self):
        base = annotations("annotations", {"❤": {"default": ["amor", "corazón"], "tts": ["corazón rojo"]}})
        derived = annotations("annotationsDerived", {"🇪🇸": {"default": ["bandera"], "tts": ["bandera: España"]}})
        result = parse_annotations(base, derived)
        self.assertEqual(result["❤"], ("corazón rojo", ["amor", "corazón"]))
        self.assertEqual(result["🇪🇸"], ("bandera: España", ["bandera"]))


class BuildRowsTest(unittest.TestCase):
    def test_builds_rows_with_both_languages_normalized(self):
        emojis = [("❤️", "Smileys & Emotion", "red heart"), ("🆕", "Symbols", "NEW button")]
        en = {"❤": ("red heart", ["heart", "love"])}
        es = {"❤": ("corazón rojo", ["amor", "corazón"])}
        groups, rows = build_rows(emojis, en, es)
        self.assertEqual(groups, [["Smileys & Emotion", "Caras y emociones"], ["Symbols", "Símbolos"]])
        self.assertEqual(rows[0], ["❤️", 0, "red heart", "corazón rojo", "|red heart|heart|love|corazon rojo|amor|corazon|"])

    def test_falls_back_to_emoji_test_name_when_not_annotated(self):
        _, rows = build_rows([("🆕", "Symbols", "NEW button")], {}, {})
        self.assertEqual(rows[0], ["🆕", 0, "NEW button", "NEW button", "|new button|"])

    def test_normalize(self):
        self.assertEqual(normalize("Sartén"), "sarten")


if __name__ == "__main__":
    unittest.main()
