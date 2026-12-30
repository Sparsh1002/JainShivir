// Writes Hindi in Latin letters by rule, so it works without AI. A person still checks the result.
const consonants: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n", ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n",
  त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", व: "v", श: "sh", ष: "sh", स: "s", ह: "h",
  "क़": "q", "ख़": "kh", "ग़": "g", "ज़": "z", "ड़": "d", "ढ़": "dh", "फ़": "f",
};
const vowels: Record<string, string> = { अ: "a", आ: "aa", इ: "i", ई: "i", उ: "u", ऊ: "u", ऋ: "ri", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऑ: "o", ऍ: "e" };
const signs: Record<string, string> = { "ा": "aa", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e" };
const digits = "०१२३४५६७८९";

type Sound = { consonant: string; vowel: string; implied: boolean; nasal: boolean };

function readWord(word: string) {
  const letters = Array.from(word.normalize("NFC").replace(/([कखगजडढफ])़/g, (_, letter: string) => ({ क: "क़", ख: "ख़", ग: "ग़", ज: "ज़", ड: "ड़", ढ: "ढ़", फ: "फ़" })[letter] ?? letter)
    .matchAll(/[कखगजडढफ]़|./gsu), ([letter]) => letter);
  const sounds: Sound[] = [];
  for (const letter of letters) {
    const last = sounds.at(-1);
    if (consonants[letter]) sounds.push({ consonant: consonants[letter], vowel: "a", implied: true, nasal: false });
    else if (vowels[letter]) sounds.push({ consonant: "", vowel: vowels[letter], implied: false, nasal: false });
    else if (last && signs[letter]) Object.assign(last, { vowel: signs[letter], implied: false });
    else if (last && letter === "्") Object.assign(last, { vowel: "", implied: false });
    else if (last && (letter === "ं" || letter === "ँ")) last.nasal = true;
    else if (letter === "ः") sounds.push({ consonant: "h", vowel: "", implied: false, nasal: false });
    // Anything else is kept as it is, so no text is lost.
    else if (letter !== "़") sounds.push({ consonant: letter, vowel: "", implied: false, nasal: false });
  }
  return sounds;
}

// Words the rules cannot get right.
const known: Record<string, string> = { अपरिग्रह: "aparigrah", महावीर: "Mahavir", मिनट: "minute", जैन: "Jain", नवकार: "Navkar", णमोकार: "Namokar", "ॐ": "Om", "ह्रीं": "hreem", "श्रीं": "shreem" };

function writeWord(word: string) {
  if (known[word]) return known[word];
  const sounds = readWord(word);
  // Hindi drops the unwritten "a" at the end of a word, and in the middle when both neighbours can carry it.
  const last = sounds.length - 1;
  if (last > 0 && sounds[last].implied && !(sounds[last - 1].vowel === "" && /^[yr]$/.test(sounds[last].consonant)) && !sounds[last].nasal) sounds[last].vowel = "";
  for (let index = last - 1; index > 0; index--) {
    const { implied, nasal } = sounds[index];
    if (implied && !nasal && sounds[index - 1].vowel && sounds[index + 1].vowel && sounds[index + 1].consonant) sounds[index].vowel = "";
  }
  const oneBeat = sounds.filter(({ vowel }) => vowel).length === 1 && (sounds[last]?.vowel === "" || sounds[last]?.nasal);
  return sounds.map(({ consonant, vowel, nasal }, index) => {
    const next = sounds[index + 1]?.consonant ?? "";
    return consonant + (vowel === "aa" && !oneBeat ? "a" : vowel) + (nasal ? /^[pbm]/.test(next) ? "m" : "n" : "");
  }).join("").replace(/jn/g, "gy").replace(/ie/g, "iye");
}

export function toHinglish(text: string) {
  const written = text.replace(/[\u200c\u200d]/g, "").replace(/[\u0900-\u0963\u0970-\u097f]+/g, writeWord).replace(/[०-९]/g, (digit) => String(digits.indexOf(digit))).replace(/\s*[।॥]/g, ".");
  return written.replace(/(^|[.?!]\s+)([a-z])/g, (_, before: string, letter: string) => before + letter.toUpperCase());
}
