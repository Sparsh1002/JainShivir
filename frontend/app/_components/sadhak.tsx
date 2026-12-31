import type { ReactNode } from "react";

export const faces = {
  shravak: ["man", "teen", "beard", "boy", "tot", "curly", "uncle", "elder"],
  shravika: ["woman", "braid", "bun", "girl", "bob", "young", "aunt", "granny"],
} as const;
export type Kind = keyof typeof faces;
export const people = [...faces.shravak, ...faces.shravika] as const;
export const skins = ["1", "2", "3", "4"] as const;
export type Person = typeof people[number];
export const kindOf = (person: Person): Kind => faces.shravak.some((value) => value === person) ? "shravak" : "shravika";
export type Look = { person: Person; skin?: typeof skins[number]; glasses?: boolean };
// "face" is the head and shoulders for a round avatar. The others sit cross-legged.
type Pose = "face" | "vandan" | "samayik" | "mala";

// The two types a person picks from, each with the face it starts with. Every age is among the faces of its type.
export const types = { shravak: "man", shravika: "woman" } as const;

const small = (person: Person) => person === "boy" || person === "tot" || person === "girl" || person === "bob";

// Everyday clothes by age: simple and decent. Colours live in sadhak.css.
type Top = "polo" | "shirt" | "tee" | "hoodie" | "kurta" | "kurti" | "top" | "dungaree" | "suit" | "saree";
type Bottom = "jeans" | "trousers" | "shorts" | "skirt" | "saree";
const wardrobe: Record<Person, [Top, Bottom]> = {
  man: ["polo", "jeans"], teen: ["tee", "jeans"], beard: ["shirt", "trousers"], uncle: ["shirt", "trousers"],
  boy: ["tee", "shorts"], tot: ["tee", "shorts"], curly: ["hoodie", "trousers"], elder: ["kurta", "trousers"],
  woman: ["kurti", "trousers"], braid: ["kurti", "jeans"], bun: ["top", "skirt"], young: ["hoodie", "jeans"],
  girl: ["tee", "trousers"], bob: ["dungaree", "jeans"], aunt: ["suit", "trousers"], granny: ["saree", "saree"],
};
const shortSleeves = (top: Top) => top === "polo" || top === "tee" || top === "dungaree";

// Only Dadiji keeps the head covered.
const veil = (
  <path className="sadhak-veil" d="M100 27c28 0 44 21 43 50-.5 17 3 29 11 40-11 7-25 4-32-5H78c-7 9-21 12-32 5 8-11 11.5-23 11-40-1-29 15-50 43-50Z" />
);
// The edge of the veil frames the face and ends at the shoulders.
const veilEdge = <path className="sadhak-border" d="M67 108c-6-12-8-24-7-38 2-25 17-38 40-38s38 13 40 38c1 14-1 26-7 38" />;

const backs: Partial<Record<Person, ReactNode>> = {
  woman: <path className="sadhak-hair" d="M65 58c-9 16-11 40-6 58 11 7 24 5 31-3h20c7 8 20 10 31 3 5-18 3-42-6-58Z" />,
  aunt: <g className="sadhak-hair"><path d="M63 62c-5 14-5 28-1 40h76c4-12 4-26-1-40Z" /><circle cx="134" cy="99" r="13" /><circle className="sadhak-ribbon" cx="141" cy="90" r="4" /></g>,
  bob: <path className="sadhak-hair" d="M61 62c-7 18-8 34-3 46 8 3 16 2 22-3h40c6 5 14 6 22 3 5-12 4-28-3-46Z" />,
  bun: <g className="sadhak-hair"><circle cx="100" cy="27" r="15" /><path d="M63 62c-4 13-4 25 0 34h74c4-9 4-21 0-34Z" /><path className="sadhak-shine" d="M92 20c4-4 11-4 15-1" /><circle className="sadhak-ribbon" cx="113" cy="35" r="4" /></g>,
  braid: <path className="sadhak-hair" d="M63 60c-5 14-5 28-1 40h76c4-12 4-26-1-40Z" />,
  young: <path className="sadhak-hair" d="M64 62c-6 20-8 38-2 50 10 4 20 2 26-4h24c6 6 16 8 26 4 6-12 4-30-2-50Z" />,
  girl: <path className="sadhak-hair" d="M64 58c-5 14-6 28-2 40h76c4-12 3-26-2-40Z" />,
};

// Braids that rest in front of the shoulders.
const fronts: Partial<Record<Person, ReactNode>> = {
  braid: (
    <g className="sadhak-hair">
      <path d="M129 86c10 4 14 14 12 24l-9 5c-4-8-6-17-7-26Z" />
      <ellipse cx="136" cy="118" rx="8" ry="9" /><ellipse cx="135" cy="132" rx="7" ry="8.5" /><ellipse cx="133" cy="145" rx="6" ry="7.5" />
      <path className="sadhak-ribbon" d="M126 152h13l3 10-8-4-8 4Z" />
    </g>
  ),
  girl: (
    <g className="sadhak-hair">
      <ellipse cx="65" cy="103" rx="8" ry="9" /><ellipse cx="63" cy="117" rx="7.5" ry="8.5" /><ellipse cx="62" cy="130" rx="6.5" ry="8" />
      <ellipse cx="135" cy="103" rx="8" ry="9" /><ellipse cx="137" cy="117" rx="7.5" ry="8.5" /><ellipse cx="138" cy="130" rx="6.5" ry="8" />
      <path className="sadhak-ribbon" d="M54 136h16l-3 8-5-4-5 4ZM130 136h16l-3 8-5-4-5 4Z" />
    </g>
  ),
};

const hair: Record<Person, ReactNode> = {
  teen: (
    <g className="sadhak-hair">
      <path d="M65 76c-4-12-3-24 3-32 1-10 14-20 31-19 20-3 36 9 36 28 2 8 1 16 0 23-2-9-4-15-8-19-3-1-5-4-6-8-10 7-26 9-41 6-7 4-12 11-15 21Z" />
      <path className="sadhak-shine" d="M78 37c9-7 24-9 36-4M84 45c8-3 16-4 24-3" />
    </g>
  ),
  beard: (
    <g className="sadhak-hair">
      <path d="M65 74c-5-27 9-46 35-46 25 0 40 18 35 46-2-9-5-15-9-19-17 1-32-4-42-13-2 9-12 18-19 32Z" />
      <path d="M66 74c2 6 4 11 8 14 6-3 12 1 26 1s20-4 26-1c4-3 6-8 8-14 1 25-13 40-34 40S65 99 66 74Z" />
      <path className="sadhak-shine" d="M90 38c9-3 20-2 29 5" />
    </g>
  ),
  tot: (
    <g className="sadhak-hair">
      <path d="M67 68c-3-20 10-36 33-36s36 16 33 36c-3-7-8-12-15-14 0 4-3 6-6 6 0-4-3-7-7-7 0 4-4 7-8 6 0-4-2-6-6-6-9 2-19 7-24 15Z" />
      <path d="M97 33c-3-7 1-12 7-13-2 4 0 5 3 5-1 4-3 7-6 9Z" />
      <path className="sadhak-shine" d="M79 45c7-6 15-8 24-7" />
    </g>
  ),
  braid: (
    <g className="sadhak-hair">
      <path d="M65 80c-6-30 8-50 35-50s41 20 35 50c-3-17-13-31-29-40-6 12-32 17-41 40Z" />
      <path className="sadhak-shine" d="M78 43c6-5 13-7 21-7" />
    </g>
  ),
  bob: (
    <g className="sadhak-hair">
      <path d="M64 84c-6-34 9-54 36-54s42 20 36 54c-2-10-4-17-7-22-19 3-40 3-58 0-3 5-5 12-7 22Z" />
      <path className="sadhak-band" d="M68 49c17-12 47-12 64 0" />
      <path className="sadhak-ribbon" d="m122 36 12-5-2 11 5 9-12-5Z" />
    </g>
  ),
  aunt: (
    <>
      <path className="sadhak-hair" d="M66 82c-3-28 12-44 34-44s37 16 34 44c-3-15-12-27-30-36-20 7-34 19-38 36Z" />
      <path className="sadhak-shine" d="M104 47c10 4 18 11 23 20M98 48c-9 4-17 10-23 18" />
      <circle className="sadhak-bindi" cx="100" cy="61" r="3" />
    </>
  ),
  man: (
    <g className="sadhak-hair">
      <path d="M65 74c-6-28 9-45 35-45s42 16 35 45c-1-9-5-16-11-21-14 5-32 4-43-3-7 5-14 14-16 24Z" />
      <path className="sadhak-shine" d="M78 41c8-6 20-8 31-6" />
    </g>
  ),
  boy: (
    <g className="sadhak-hair">
      <path d="M65 75c-7-25 6-43 28-45 2-6 8-9 13-7-3 2-4 4-4 7 25 0 40 17 33 45-1-8-3-13-7-18l-7 5-6-9-9 9-8-9-9 9-6-8c-10 5-16 12-18 21Z" />
      <path className="sadhak-shine" d="M76 44c6-6 14-8 22-8" />
    </g>
  ),
  girl: (
    <g className="sadhak-hair">
      <path d="M65 78c-7-30 8-48 35-48s42 18 35 48c-1-13-7-23-17-28-5 5-11 7-18 7s-13-2-18-7c-10 5-16 15-17 28Z" />
      <path className="sadhak-shine" d="M77 42c7-6 16-8 26-7" />
    </g>
  ),
  woman: (
    <>
      <path className="sadhak-hair" d="M66 80c-2-28 12-42 34-42s36 14 34 42c-3-16-15-27-34-34-19 7-31 18-34 34Z" />
      <circle className="sadhak-bindi" cx="100" cy="61" r="2.600" />
    </>
  ),
  curly: (
    <g className="sadhak-hair">
      <path d="M65 76c-5-26 10-42 35-42s40 16 35 42c-2-9-6-15-12-19-15 4-31 4-46 0-6 4-10 10-12 19Z" />
      <circle cx="68" cy="57" r="9" /><circle cx="74" cy="44" r="10" /><circle cx="87" cy="35" r="10.500" /><circle cx="102" cy="32" r="10.500" /><circle cx="117" cy="37" r="10" /><circle cx="128" cy="47" r="9.500" /><circle cx="133" cy="60" r="8" />
      <circle cx="84" cy="51" r="7.500" /><circle cx="98" cy="50" r="8" /><circle cx="112" cy="52" r="7.500" />
      <path className="sadhak-shine" d="M82 35c3-3 7-4 10-3M108 32c3 0 6 2 8 4" />
    </g>
  ),
  uncle: (
    <g className="sadhak-hair">
      <path d="M65 78c-6-27 8-47 34-48 27-1 42 18 36 48-1-10-3-17-8-22-3-8-8-12-15-13-13 1-26 1-34 9-7 6-12 14-13 26Z" />
      <path className="sadhak-shine" d="M66 70c0-6 2-11 5-15M134 70c0-6-2-11-5-15M84 38c8-4 18-5 27-2" />
    </g>
  ),
  bun: (
    <>
      <path className="sadhak-hair" d="M65 80c-5-29 9-46 35-46s40 17 35 46c-2-17-13-29-35-36-22 7-33 19-35 36Z" />
      <circle className="sadhak-bindi" cx="100" cy="61" r="2.600" />
    </>
  ),
  young: (
    <g className="sadhak-hair">
      <path d="M65 84c-5-32 9-50 35-50s40 18 35 50c-2-16-9-27-22-35-7 8-27 9-37 16-6 4-9 10-11 19Z" />
      <path className="sadhak-shine" d="M78 42c8-5 18-7 28-5" />
    </g>
  ),
  elder: (
    <g className="sadhak-hair">
      <path d="M68 80c-9-3-11-13-7-21 2-8 7-13 13-14-2 8-3 14-2 21 0 5-1 10-4 14ZM132 80c9-3 11-13 7-21-2-8-7-13-13-14 2 8 3 14 2 21 0 5 1 10 4 14Z" />
    </g>
  ),
  granny: (
    <>
      <path className="sadhak-hair" d="M66 80c-2-28 12-42 34-42s36 14 34 42c-3-16-15-27-34-34-19 7-31 18-34 34Z" />
    </>
  ),
};

// Different brows give each face its own expression.
const brows: Partial<Record<Person, string>> = {
  curly: "M78 66c3-4 9-5 14-3M108 63c5-2 11-1 14 3", uncle: "M78 66c4-4 10-4 15-1M107 65c5-3 11-3 15 1", boy: "M80 65c4-2 8-2 11 0M109 65c3-2 7-2 11 0",
  teen: "M78 63c5-3 10-2 14 1M108 64c4-3 9-4 14-1", beard: "M77 65c4-4 11-4 16-1M107 64c5-3 12-3 16 1", tot: "M81 63c3-2 7-2 9 0M110 63c2-2 6-2 9 0",
  braid: "M79 65c3-4 9-5 13-2M108 63c4-3 10-2 13 2", bob: "M81 66c3-3 7-3 10-1M109 65c3-2 7-2 10 1", aunt: "M79 64c4-3 9-3 13-1M108 63c4-2 9-2 13 1",
  bun: "M79 66c3-5 9-6 14-4M107 62c5-2 11-1 14 4", young: "M79 64c5-3 10-2 13 1M108 65c3-3 8-4 13-1", granny: "M80 66c4-4 9-4 12-3M108 63c3-1 8-1 12 3",
};

function Eyes({ child = false, lashes = false }: { child?: boolean; lashes?: boolean }) {
  const [rx, ry] = child ? [5.2, 6] : [4.3, 5];
  return (
    <g className="sadhak-glance">
      <g className="sadhak-eyes">
        <ellipse cx="86" cy="76" rx={rx} ry={ry} /><ellipse cx="114" cy="76" rx={rx} ry={ry} />
        <circle className="sadhak-glint" cx="87.600" cy="73.800" r={child ? 2 : 1.5} /><circle className="sadhak-glint" cx="115.600" cy="73.800" r={child ? 2 : 1.5} />
        {lashes && <path className="sadhak-lash" d="M82 72.500l-3.500-2.500M118 72.500l3.500-2.500" />}
      </g>
    </g>
  );
}

function Head({ person, glasses, resting }: Look & { resting: boolean }) {
  const veiled = person === "granny";
  return (
    <g className="sadhak-head">
      <path className="sadhak-skin" d="M100 38c22 0 34 15 33 36-1 21-16 33-33 33S68 95 67 74c-1-21 11-36 33-36Z" />
      {!veiled && <><ellipse className="sadhak-skin" cx="66" cy="78" rx="6" ry="8" /><ellipse className="sadhak-skin" cx="134" cy="78" rx="6" ry="8" />
        <path className="sadhak-crease" d="M64 75c3 1 3 5 1 7M136 75c-3 1-3 5-1 7" /></>}
      {!veiled && !small(person) && kindOf(person) === "shravika" && <><circle className="sadhak-ribbon" cx="65" cy="87" r="2.600" /><circle className="sadhak-ribbon" cx="135" cy="87" r="2.600" /></>}
      <ellipse className="sadhak-cheek" cx="78" cy="86" rx="6.500" ry="4" /><ellipse className="sadhak-cheek" cx="122" cy="86" rx="6.500" ry="4" />
      {hair[person]}
      {veiled && veilEdge}
      <path className="sadhak-brow" d={brows[person] ?? "M79 65c4-3 9-3 13-1M108 64c4-2 9-2 13 1"} />
      {resting ? <path className="sadhak-lids" d="M80 75c3 4 9 4 12 0M108 75c3 4 9 4 12 0" /> : (
        <Eyes child={small(person)} lashes={kindOf(person) === "shravika"} />
      )}
      <path className="sadhak-crease" d="M100 78c3 3 3 5-1 6" />
      <path className="sadhak-mouth" d="M89 92c5 7 17 7 22 0" />
      {glasses && <path className="sadhak-glasses" d="M76 76a10 9 0 1 0 20 0 10 9 0 1 0-20 0ZM104 76a10 9 0 1 0 20 0 10 9 0 1 0-20 0ZM96 75c2-2 6-2 8 0M76 74l-9-2M124 74l9-2" />}
    </g>
  );
}

const mirror = "matrix(-1 0 0 1 200 0)";

// A small mat to sit on.
function Mat() {
  return (
    <g>
      <path className="sadhak-mat" d="M36 198h128l18 17c3 3 1 6-3 6H21c-4 0-6-3-3-6Z" />
      <path className="sadhak-mat-stripe" d="M29 215.500h142" />
    </g>
  );
}

const lap = "M72 164c-12 7-30 13-40 23-11 11-6 23 10 24 19 1 40-1 58-4 18 3 39 5 58 4 16-1 21-13 10-24-10-10-28-16-40-23-18-4-38-4-56 0Z";

// Seated cross-legged: knees out to the sides, one shin resting over the other.
function Legs({ person }: { person: Person }) {
  const bottom = wardrobe[person][1];
  return (
    <g>
      <path className={bottom === "shorts" ? "sadhak-skin sadhak-hand" : "sadhak-lower"} d={lap} />
      {bottom === "shorts" && <path className="sadhak-lower" d="M72 164c-12 7-27 12-38 22-6 7-2 13 8 12l26-7c10 5 22 6 32 2 10 4 22 3 32-2l26 7c10 1 14-5 8-12-11-10-26-15-38-22-18-4-38-4-56 0Z" />}
      {bottom === "skirt" || bottom === "saree"
        ? <path className="sadhak-lower-fold" d="M78 176c-10 9-20 18-28 30M122 176c10 9 20 18 28 30M90 186c-3 8-6 14-10 20M110 186c3 8 6 14 10 20" />
        : <path className="sadhak-lower-fold" d="M38 205c22-4 44-13 80-17M162 205c-14-4-26-6-40-5M60 180c-7 5-12 10-13 16M140 180c7 5 12 10 13 16" />}
      {bottom === "jeans" && <path className="sadhak-stitch" d="M40 202c22-5 44-13 76-17M160 202c-13-4-24-5-37-5" />}
      {bottom === "saree" && <path className="sadhak-border" d="M36 208c20 3 44 0 64-2 20 2 44 5 64 2" />}
      {bottom !== "skirt" && bottom !== "saree" && <>
        <path className="sadhak-skin sadhak-hand" d="M78 207c1-6 9-9 18-8 7 1 11 4 9 7-3 4-13 5-20 4-4-.5-7-1.500-7-3Z" />
        <path className="sadhak-crease" d="M98 203.500l4 1M97 206.500l5 .5" />
      </>}
    </g>
  );
}

function Neck() {
  return (
    <>
      <path className="sadhak-skin" d="M91 96h18v13c0 5-4 9-9 9s-9-4-9-9Z" />
      <path className="sadhak-skin-shade" d="M91 102c5 5 13 5 18 0v5c-5 4-13 4-18 0Z" />
    </>
  );
}

const collar = "M90 105l10 11-8 7-9-14ZM110 105l-10 11 8 7 9-14Z";
// A round neck, a collar, or a hood: the part that also shows in the small round picture.
function Neckline({ top }: { top: Top }) {
  if (top === "polo" || top === "shirt") return <><path className="sadhak-collar" d={collar} /><circle className="sadhak-button" cx="100" cy="124" r="1.700" /></>;
  if (top === "hoodie") return <><path className="sadhak-hood" d="M88 106c-9 2-14 8-13 13 7 7 16 9 25 3 9 6 18 4 25-3 1-5-4-11-13-13 0 8-5 12-12 12s-12-4-12-12Z" /><path className="sadhak-string" d="M93 122v17M107 122v17" /></>;
  if (top === "kurta" || top === "kurti") return <><path className="sadhak-neckline" d="M89 107c2 8 6 11 11 11s9-3 11-11" /><path className="sadhak-neckline" d="M100 119v17" /></>;
  return <path className="sadhak-neckline" d="M89 108c2 6 6 9 11 9s9-3 11-9" />;
}

const torso = "M89 107c-13 1-24 5-27 16-2 10 4 20 8 28l-3 27c17 8 49 8 66 0l-3-27c4-8 10-18 8-28-3-11-14-15-27-16-4 6-18 6-22 0Z";

function Dress({ person }: { person: Person }) {
  const top = wardrobe[person][0];
  return (
    <>
      <path className="sadhak-cloth" d={torso} />
      <Neck />
      {/* Longer tops fall over the lap. */}
      {(top === "kurta" || top === "kurti" || top === "suit") && <>
        <path className="sadhak-cloth" d="M69 160c-3 11-7 20-12 28 24 10 62 10 86 0-5-8-9-17-12-28-18 5-44 5-62 0Z" />
        {top !== "kurta" && <path className="sadhak-border" d="M59 185c23 9 59 9 82 0" />}
      </>}
      {top === "saree" && <>
        <path className="sadhak-fold" d="M92 159l-3 24M100 160v24M108 159l3 24" />
        <path className="sadhak-cloth" d="M66 165c22-14 41-35 51-58 10 1 20 6 22 15-10 26-27 47-47 60-11 0-20-6-26-17Z" />
        <path className="sadhak-border" d="M66 165c22-14 41-35 51-58M92 182c20-13 37-34 47-60" />
      </>}
      {top === "dungaree" && <>
        <path className="sadhak-lower" d="M82 136h36l3 17 11 1 1 24c-17 8-49 8-66 0l1-24 11-1Z" />
        <path className="sadhak-strap" d="M84 137l-6-27M116 137l6-27" />
        <circle className="sadhak-button" cx="86" cy="141" r="2.200" /><circle className="sadhak-button" cx="114" cy="141" r="2.200" />
      </>}
      {top === "hoodie" && <path className="sadhak-fold" d="M80 160h40l7 17M80 160l-7 17" />}
      {(top === "polo" || top === "shirt" || top === "tee") && <path className="sadhak-fold" d="M74 172c17 6 35 6 52 0" />}
      {top === "shirt" && <><path className="sadhak-fold" d="M100 126v50" /><circle className="sadhak-button" cx="100" cy="138" r="1.700" /><circle className="sadhak-button" cx="100" cy="152" r="1.700" /><circle className="sadhak-button" cx="100" cy="166" r="1.700" /></>}
      <Neckline top={top} />
      {top === "suit" && <>
        <path className="sadhak-drape" d="M82 109c1 20 7 31 18 34 11-3 17-14 18-34l14 5c-1 26-13 43-32 47-19-4-31-21-32-47Z" />
        <path className="sadhak-drape" d="M118 109c9 1 15 5 17 11-3 20-2 42 1 63l-17 3c2-27 1-52-1-77Z" />
      </>}
    </>
  );
}

const armDown = "M71 113c-10 4-16 20-18 38-2 14 3 23 14 24 8 1 16 2 24 3l2-12c-8-2-15-4-21-7 0-13 3-25 11-35 0-8-5-13-12-11Z";
const armUp = "M71 113c-10 4-16 18-18 33-2 12 3 19 12 18 10-2 21-10 31-18l-6-13c-6 3-11 5-15 6-3 1-4-1-3-3 2-4 5-8 10-12 0-7-4-13-11-11Z";
const shortSleeve = "M72 112c-10 3-16 13-17 29 6 4 13 5 19 4 1-8 3-15 8-22 0-8-3-13-10-11Z";

function Arms({ person, pose }: { person: Person; pose: Exclude<Pose, "face"> }) {
  const short = shortSleeves(wardrobe[person][0]);
  const arm = (raised: boolean) => <>
    <path className={short ? "sadhak-skin sadhak-hand" : "sadhak-sleeve"} d={raised ? armUp : armDown} />
    {short && <path className="sadhak-sleeve" d={shortSleeve} />}
  </>;
  return (
    <>
      {arm(pose === "vandan")}
      <g className="sadhak-fit" transform={mirror}>{arm(pose === "vandan" || pose === "mala")}</g>
      {pose === "vandan" && (
        <g className="sadhak-hands">
          <path className="sadhak-skin sadhak-hand" d="M100 114c4 3 7 11 8 19 1 8 0 13-3 16l-5 3-5-3c-3-3-4-8-3-16 1-8 4-16 8-19Z" />
          <path className="sadhak-crease" d="M100 117v32M94 136c0 6 2 9 6 10 4-1 6-4 6-10" />
        </g>
      )}
      {pose === "samayik" && (
        <g className="sadhak-hands">
          <path className="sadhak-skin sadhak-hand" d="M87 167c6-4 20-4 26 0 4 5-2 13-13 13s-17-8-13-13Z" />
          <path className="sadhak-crease" d="M90 172c6 3 14 3 20 0M93 168c4 2 10 2 14 0" />
        </g>
      )}
      {pose === "mala" && (
        <>
          <g className="sadhak-hands"><path className="sadhak-skin sadhak-hand" d="M85 168c5-4 17-3 20 1 1 5-4 9-11 9s-12-6-9-10Z" /></g>
          <g className="sadhak-mala">
            {beads.map(([x, y], index) => <circle key={index} cx={x} cy={y} r={index === 0 ? 3 : 2.400} />)}
            <path d="M112 178v7m-2-7-2 7m6-7 2 7" />
          </g>
          <path className="sadhak-skin sadhak-hand" d="M104 134c6-4 14-2 15 4 1 7-4 12-11 11-6-1-9-10-4-15Z" />
          <path className="sadhak-crease" d="M108 139c3 1 6 1 9 0M108 143c3 1 5 1 8 0" />
        </>
      )}
    </>
  );
}

const beads = Array.from({ length: 16 }, (_, index) => {
  const turn = (index / 16) * Math.PI * 2;
  return [112 + Math.sin(turn) * 8.500, 160 - Math.cos(turn) * 17] as const;
});

// Head and shoulders for the round avatar.
function Bust({ person }: { person: Person }) {
  const top = wardrobe[person][0];
  return (
    <>
      <path className="sadhak-cloth" d="M88 107c-20 2-40 10-46 33h116c-6-23-26-31-46-33-5 6-19 6-24 0Z" />
      <Neck />
      <Neckline top={top} />
      {top === "saree" && <>
        <path className="sadhak-cloth" d="M58 140c24-6 45-18 58-33 20 3 36 12 42 33Z" />
        <path className="sadhak-border" d="M58 140c24-6 45-18 58-33" />
      </>}
      {top === "suit" && <path className="sadhak-drape" d="M84 108c2 15 7 23 16 26 9-3 14-11 16-26l17 5c-4 17-15 29-33 32-18-3-29-15-33-32Z" />}
      {top === "dungaree" && <>
        <path className="sadhak-lower" d="M80 130h40l4 12H76Z" />
        <path className="sadhak-strap" d="M82 131l-8-21M118 131l8-21" />
      </>}
      {top === "shirt" && <path className="sadhak-fold" d="M100 126v14" />}
    </>
  );
}

// An original drawing of a lay person in everyday clothes.
export function Sadhak({ look, pose = "face", className = "" }: { look: Look; pose?: Pose; className?: string }) {
  const { person, skin = "2" } = look;
  const behind = person === "granny" ? veil : backs[person];
  const shared = { "data-person": person, "data-skin": skin, "data-pose": pose, "aria-hidden": true, focusable: false } as const;
  if (pose === "face") {
    return (
      <svg className={`sadhak ${className}`} viewBox="38 16 124 124" {...shared}>
        {behind}
        <Bust person={person} />
        <Head {...look} resting={false} />
        {fronts[person]}
      </svg>
    );
  }
  // Grown-ups have a smaller head for their height than children do.
  const fit = small(person) ? "translate(8 8.640) scale(0.92)" : "translate(15 16.200) scale(0.85)";
  return (
    <svg className={`sadhak ${className}`} viewBox="0 20 200 202" {...shared}>
      <g className={small(person) ? "sadhak-small" : undefined}>
        <Mat />
        <g className="sadhak-fit" transform={fit}><g className="sadhak-lift">{behind}</g></g>
        <Legs person={person} />
        <g className="sadhak-breath">
          <Dress person={person} />
          <Arms person={person} pose={pose} />
        </g>
        <g className="sadhak-fit" transform={fit}>
          <Head {...look} resting={pose !== "vandan"} />
          <g className="sadhak-lift">{fronts[person]}</g>
        </g>
      </g>
    </svg>
  );
}
