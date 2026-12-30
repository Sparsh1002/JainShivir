// The pages of the sample book. All teaching text comes word for word from the app's own study notes and verses.
import * as art from "./art.mjs";

export const title = "समता की ओर";
export const subtitle = "जैन जीवन की सरल पाठमाला";

export function makePages({ notes, gathas, navkar, sources, figure }) {
  const note = (id) => notes.find((item) => item.id === id);
  // The app's own screens mean nothing in a book.
  const words = (id) => note(id).text.hi.replace(" मुख्य पृष्ठ पर इसका टाइमर है।", "");
  const verse = (id) => gathas.find((item) => item.id === id);
  const pages = [];
  const chapters = [];
  const page = (kind, inside, tone = "") => pages.push({ kind, inside, tone });
  const section = (id, after = "", heading = note(id).title.hi) => `<section><h2>${heading}</h2><p>${words(id)}</p>${after}</section>`;
  const asked = [];
  const think = (id) => {
    asked.push(id);
    const { prompt, options } = note(id).question;
    return `<aside class="think"><h3>सोचिए</h3><p>${prompt.hi}</p><ol>${options.hi.map((option, at) => `<li><b>${"कखगघ"[at]}</b><span>${option}</span></li>`).join("")}</ol></aside>`;
  };
  const text = (...parts) => page("text", parts.join(""), chapters.at(-1).tone);
  function chapter(tone, name, line, picture) {
    chapters.push({ name, line, tone, page: pages.length + 1 });
    page("opening", `<p class="count">अध्याय ${chapters.length}</p><h1>${name}</h1><p class="line">${line}</p><div class="art">${picture}</div>`, tone);
  }
  function plate(id, tone, picture) {
    const { lines, meaning, source } = verse(id);
    page("plate", `${["a", "b", "c", "d"].map((side) => `<i class="corner ${side}">${art.corner("var(--tone)")}</i>`).join("")}<div class="art">${picture}</div>
      <blockquote>${lines.map((line) => `<p>${line.replace(/, /g, ",<br>")}</p>`).join("")}</blockquote><p class="meaning">${meaning.hi}</p><p class="source">${source.hi}</p>`, tone);
  }
  const seated = (person, pose, x, y, size, kit = false) => figure({ person, pose, x, y, size, kit });

  // --- before the chapters
  page("cover", `<div class="art">${art.malaRing({ beads: 72, r: 112 })}</div><p class="above">जिनालय पाठमाला</p><h1>${title}</h1><p class="line">${subtitle}</p><p class="below">नवकार से क्षमापना तक</p>`);
  page("title", `<div class="mark">${art.small.lotus()}</div><h1>${title}</h1><p class="line">${subtitle}</p><hr><p>अर्थ, गाथाएँ और अभ्यास के प्रश्न</p><p class="house">जिनालय</p><p class="year">नमूना प्रति, 2026</p>`);
  page("about", `<h2>इस पुस्तक के बारे में</h2><p class="notice"><strong>यह एक नमूना पुस्तक है।</strong> इसे जिनालय ऐप का पुस्तकालय दिखाने के लिए बनाया गया है। इसकी सामग्री को परिवारों और शिविरों में उपयोग से पहले किसी जानकार व्यक्ति की स्वीकृति चाहिए।</p>
    <p>इसका पाठ ऐप के अध्ययन नोट्स और गाथाओं से लिया गया है और श्वेतांबर स्थानकवासी परंपरा के अनुसार है। गाथाओं की संख्या अलग-अलग संस्करणों में थोड़ी भिन्न हो सकती है।</p>
    <p>सभी चित्र जिनालय के लिए बनाए गए मूल चित्र हैं। कोई भूल दिखे तो कृपया हमें बताएँ। मिच्छामि दुक्कडम्।</p><p class="small">अक्षर: Tiro Devanagari Hindi, Yatra One और Mukta (SIL Open Font License)</p>`);
  const contentsAt = pages.length;
  page("contents", "");

  // --- the chapters
  chapter("pink", "नवकार मंत्र", "पाँच परमेष्ठियों को नमन", art.malaRing());
  page("mantra", `<h2>णमोकार महामंत्र</h2><div class="nine">${navkar.map((line, at) => `<p${at > 4 ? ' class="fruit"' : ""}>${line}${at === 4 || at === 8 ? "॥" : at === 6 ? "।" : at < 5 ? "।" : ","}</p>${at === 4 ? `<i>${art.small.lotus()}</i>` : ""}`).join("")}</div>`, "pink");
  text(section("navkar", `<ul class="five">${["अरिहंत", "सिद्ध", "आचार्य", "उपाध्याय", "साधु-साध्वी"].map((name, at) => `<li><b>${at + 1}</b>${name}</li>`).join("")}</ul>`), think("navkar"));

  chapter("orange", "तीर्थंकर और संघ", "राह दिखाने वाले, और साथ चलने वाले", art.flames());
  text(section("tirthankar"), section("mahavir"), section("diwali"));
  text(section("sangh", `<div class="petals">${art.fourPetals()}${["साधु", "साध्वी", "श्राविका", "श्रावक"].map((name, at) => `<span class="p${at}">${name}</span>`).join("")}</div>`), think("sangh"));
  text(section("agam", `<ul class="bars">${[["अंग", 11], ["उपांग", 12], ["मूल", 4], ["छेद", 4], ["आवश्यक", 1]].map(([name, count]) => `<li><span>${name}</span><i style="width:${count * 4.1}mm"></i><b>${count}</b></li>`).join("")}</ul>`), think("agam"));
  plate("dhammo", "teal", art.scripture());

  chapter("green", "अहिंसा", "किसी भी जीव को कष्ट न देना", art.meadow());
  text(section("ahimsa"), section("jayana"), think("ahimsa"));
  plate("savve-jiva", "green", art.living());
  text(section("senses", `<ul class="chips">${["स्पर्श", "रस", "गंध", "दृष्टि", "श्रवण"].map((name) => `<li>${name}</li>`).join("")}</ul>`), section("parasparopagraho"));

  chapter("violet", "व्रत", "छोटे संकल्प, बड़ा बल", art.fiveBuds());
  text(section("vows", `<ul class="vows">${["अहिंसा", "सत्य", "अचौर्य", "ब्रह्मचर्य", "अपरिग्रह"].map((name) => `<li><i>${art.small.lotus()}</i>${name}</li>`).join("")}</ul>`), section("barahvrat", `<ul class="groups">${[["अणुव्रत", 5], ["गुणव्रत", 3], ["शिक्षाव्रत", 4]].map(([name, count]) => `<li><span>${name}</span><span class="dots">${"<i></i>".repeat(count)}</span><b>${count}</b></li>`).join("")}</ul>`));

  chapter("blue", "मोक्ष का मार्ग", "रत्नत्रय, कर्म और नव तत्त्व", art.threeGems());
  text(section("jewels", `<ul class="gems">${["दर्शन", "ज्ञान", "चारित्र"].map((name) => `<li><small>सम्यक</small>${name}</li>`).join("")}</ul>`), section("karma"), think("karma"));
  text(section("tattva", `<ol class="nine-grid">${["जीव", "अजीव", "पुण्य", "पाप", "आश्रव", "संवर", "निर्जरा", "बंध", "मोक्ष"].map((name, at) => `<li><small>${at + 1}</small>${name}</li>`).join("")}</ol>`), think("tattva"));
  text(section("swastika", `<div class="gatis">${art.svg("-30 -30 60 60", `<circle r="28" fill="var(--soft)"/>${art.swastik(0, 0, 1.75, "var(--tone)", "#f08c00")}`)}${["देव", "मनुष्य", "तिर्यंच", "नारकी"].map((name, at) => `<span class="g${at}">${name}</span>`).join("")}</div>`), think("swastika"));

  chapter("purple", "अनेकांतवाद", "सत्य के अनेक पक्ष", art.manySides());
  text(section("anekantavada", `<div class="sides">${art.twoSides(figure({ person: "girl", pose: "samayik", x: -6, y: 116, size: 104 }), figure({ person: "boy", pose: "samayik", x: 202, y: 116, size: 104 }))}</div>`), think("anekantavada"));

  chapter("red", "कषाय पर विजय", "क्रोध, मान, माया और लोभ से आगे", art.calmLake());
  text(section("greeting"), section("kashayjay", `<table><tr><th>कषाय</th><th>उपाय</th></tr>${[["क्रोध", "शांति"], ["मान", "मृदुता"], ["माया", "सरलता"], ["लोभ", "संतोष"]].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</table>`));
  plate("uvasamena", "red", art.calmLake(false));
  plate("koho-piim", "purple", art.fiveBuds());

  chapter("night", "सामायिक और आवश्यक", "48 मिनट की समता", art.night(seated("man", "samayik", 62, 76, 176)));
  text(section("samayik"), section("avashyak", `<ol class="six">${["सामायिक", "चतुर्विंशति-स्तव", "वंदना", "प्रतिक्रमण", "कायोत्सर्ग", "प्रत्याख्यान"].map((name, at) => `<li><b>${at + 1}</b>${name}</li>`).join("")}</ol>`), think("samayik"));
  plate("jo-sahassam", "violet", art.rays(seated("elder", "mala", 66, 80, 168), "#f0a83c"));

  chapter("rose", "क्षमा और पर्युषण", "भूल मानना, और सबको क्षमा करना", art.rays(seated("woman", "vandan", 2, 92, 146) + seated("man", "vandan", 152, 92, 146)));
  text(section("pratikraman"), section("paryushan", `<div class="days">${Array.from({ length: 8 }, (_, at) => `<i${at === 7 ? ' class="final"' : ""}>${at + 1}</i>`).join("")}<span>संवत्सरी</span></div>`));
  plate("khamemi", "rose", art.rays(seated("woman", "vandan", 8, 100, 134) + seated("man", "vandan", 158, 100, 134) + seated("girl", "vandan", 102, 146, 96), "#f0a83c"));

  chapter("gold", "समय का मूल्य", "क्षण भर भी प्रमाद मत करो", art.hourglass());
  plate("duma-pattae", "orange", art.branch());
  plate("kusagge", "green", art.dew());
  plate("appa-katta", "purple", art.twoWays());

  // --- after the chapters
  const letter = (id) => "कखगघ"[note(id).question.correct];
  const answersAt = pages.length + 1;
  page("back", `<h2>उत्तर</h2><ol class="answers">${asked.map((id) => `<li><b>${letter(id)}</b><span>${note(id).title.hi}</span><em>${note(id).question.options.hi[note(id).question.correct]}</em></li>`).join("")}</ol>`, "teal");
  const used = [...new Set(notes.map(({ source }) => source))];
  const sourcesAt = pages.length + 1;
  page("back", `<h2>संदर्भ</h2><p>अध्ययन नोट्स इन पुस्तकों और पाठों के आधार पर अपने शब्दों में लिखे गए हैं। गाथाएँ दशवैकालिक, उत्तराध्ययन और आवश्यक सूत्र से हैं।</p><ul class="sources">${used.map((key) => `<li>${sources[key].title}</li>`).join("")}</ul>
    <p class="notice"><strong>याद रखें:</strong> यह नमूना प्रति है। किसी भी महत्वपूर्ण बात के लिए अपने गुरु, साधु-साध्वी या जानकार शिक्षक से पूछें।</p><p class="bye">जय जिनेन्द्र</p>`, "teal");
  pages[contentsAt].inside = `<h2>विषय-सूची</h2><ol>${chapters.map(({ name, line, tone, page: at }, index) => `<li data-tone="${tone}"><a href="#p${at}"><b>${index + 1}</b><span><strong>${name}</strong><small>${line}</small></span><em>${at}</em></a></li>`).join("")}<li data-tone="teal"><a href="#p${answersAt}"><b>उ</b><span><strong>उत्तर और संदर्भ</strong></span><em>${answersAt}</em></a></li></ol>`;
  const outline = [
    { name: "मुखपृष्ठ", page: 1 }, { name: "इस पुस्तक के बारे में", page: contentsAt }, { name: "विषय-सूची", page: contentsAt + 1 },
    ...chapters.map(({ name, page: at }, index) => ({ name: `${index + 1}. ${name}`, page: at })), { name: "उत्तर", page: answersAt }, { name: "संदर्भ", page: sourcesAt },
  ];
  return { pages, outline, plain: new Set(["cover", "title", "opening"]) };
}
