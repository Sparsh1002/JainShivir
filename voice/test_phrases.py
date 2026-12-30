# python voice/test_phrases.py
import unittest

from phrases import settle


class Phrases(unittest.TestCase):
    def test_alone_they_are_hindi(self):
        for heard, written in {
            "Jai Jinendra.": "जय जिनेन्द्र।", "Jay Janindra": "जय जिनेन्द्र", "Jaijinendra": "जय जिनेन्द्र", "Jai Jinendra, Sadhu ji": "जय जिनेन्द्र, साधु जी",
            "Micchami Dukkadam": "मिच्छामि दुक्कडं", "Michhami Dukkadam!": "मिच्छामि दुक्कडं!", "Khamat Khamana": "खमत खामणा", "Jai Mahaveer": "जय महावीर",
            "Namo Ayyad-Yarnam.": "णमो आयरियाणं।", "Namo Ayed Yarnam.": "णमो आयरियाणं।", "Namo Uvadhyana": "णमो उवज्झायाणं", "Namo Lui Savv Sahunan": "णमो लोए सव्व साहूणं",
            "Namo Arihantanam": "णमो अरिहंताणं", "Namo Loe Savva Sahunam": "णमो लोए सव्व साहूणं",
        }.items():
            self.assertEqual(settle(heard, "en"), (written, "hi"), heard)

    def test_in_an_english_sentence_they_stay(self):
        for heard in ("What does Jai Jinendra mean?", "Why do we say Micchami Dukkadam?", "Explain Namo Arihantanam.", "Who was Mahavir?", "Jain dharma", "Namo Buddhaya", "Namo means respect", "Is Namo Arihantanam a prayer?", "Namaste, Sadhu ji", "Why?"):
            self.assertEqual(settle(heard, "en"), (heard, "en"))

    def test_in_a_hindi_sentence_they_get_their_own_spelling(self):
        self.assertEqual(settle("नमो अरिहंतानं का अर्थ क्या है?", "hi"), ("णमो अरिहंताणं का अर्थ क्या है?", "hi"))
        self.assertEqual(settle("Jai Jinendra का मतलब बताइए।", "hi"), ("जय जिनेन्द्र का मतलब बताइए।", "hi"))

    def test_misheard_lines_of_the_navkar(self):
        for heard, written in {"रमो आरियानम।": "णमो आयरियाणं।", "नमो लोई सव्व साहूडं": "णमो लोए सव्व साहूणं", "मिच्छामी दुकरन।": "मिच्छामि दुक्कडं।"}.items():
            self.assertEqual(settle(heard, "hi"), (written, "hi"), heard)

    def test_other_hindi_is_not_touched(self):
        for heard in ("महावीर कौन थे?", "भगवान महावीर कौन थे?", "हे महावीर", "जैन लोग रात को खाना क्यों नहीं खाते?", "मंगल क्या है?", "जय हो", "नमो नमः", "सिद्ध कौन हैं?", "क्यों?"):
            self.assertEqual(settle(heard, "hi"), (heard, "hi"))


if __name__ == "__main__":
    unittest.main()
