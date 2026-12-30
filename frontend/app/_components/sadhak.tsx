import type { ReactNode } from "react";

export const faces = {
  shravak: ["man", "teen", "beard", "boy", "tot", "curly", "uncle", "elder"],
  shravika: ["woman", "braid", "bun", "girl", "bob", "young", "aunt", "granny"],
} as const;
export type Kind = keyof typeof faces;
export const people = [...faces.shravak, ...faces.shravika] as const;
export const skins = ["1", "2", "3", "4"] as const;
export const muhpattis = ["white", "edge", "swastik", "none"] as const;
export type Person = typeof people[number];
export const kindOf = (person: Person): Kind => faces.shravak.some((value) => value === person) ? "shravak" : "shravika";
export type Look = { person: Person; skin?: typeof skins[number]; muhpatti?: typeof muhpattis[number]; glasses?: boolean };
// "face" is the head and shoulders for a round avatar. The others sit cross-legged on an asan.
type Pose = "face" | "vandan" | "samayik" | "mala";

const covered = (person: Person) => person === "woman" || person === "young" || person === "aunt" || person === "granny";
const small = (person: Person) => person === "boy" || person === "girl" || person === "tot" || person === "bob";

// The end of the sari over the head.
const veil = <path className="sadhak-cloth" d="M100 23c36 0 49 27 47 58-1 21 5 35 15 47H38c10-12 16-26 15-47-2-31 11-58 47-58Z" />;
const backs: Partial<Record<Person, ReactNode>> = {
  woman: veil, aunt: veil, granny: veil,
  // One long braid over the shoulder.
  braid: (
    <g className="sadhak-hair">
      <path d="M63 60c-5 14-5 28-1 40h76c4-12 4-26-1-40Z" />
      <path d="M132 88c9 2 13 10 11 18s-9 9-13 5ZM143 104c7 5 8 13 4 20s-10 6-13 1ZM145 121c5 6 5 13 1 18s-9 3-10-2Z" />
      <path className="sadhak-ribbon" d="M135 138h12l3 9-8-3-7 4Z" />
    </g>
  ),
  // A short cut down to the chin.
  bob: <path className="sadhak-hair" d="M61 62c-7 18-8 34-3 46 8 3 16 2 22-3h40c6 5 14 6 22 3 5-12 4-28-3-46Z" />,
  // The sari sits further back on the head.
  young: <path className="sadhak-cloth" d="M100 20c34 0 48 25 47 57-1 22 6 38 17 51H36c11-13 18-29 17-51-1-32 13-57 47-57Z" />,
  bun: <g className="sadhak-hair"><circle cx="100" cy="27" r="15" /><path d="M63 62c-4 13-4 25 0 34h74c4-9 4-21 0-34Z" /><path className="sadhak-shine" d="M92 20c4-4 11-4 15-1" /><circle className="sadhak-ribbon" cx="113" cy="35" r="4" /></g>,
  girl: (
    <g className="sadhak-hair">
      <path d="M64 58c-5 14-6 28-2 40h76c4-12 3-26-2-40Z" />
      <ellipse cx="61" cy="103" rx="8" ry="9" /><ellipse cx="59" cy="117" rx="7.500" ry="8.500" /><ellipse cx="58" cy="130" rx="6.500" ry="8" />
      <ellipse cx="139" cy="103" rx="8" ry="9" /><ellipse cx="141" cy="117" rx="7.500" ry="8.500" /><ellipse cx="142" cy="130" rx="6.500" ry="8" />
      <path className="sadhak-ribbon" d="M50 136h16l-3 8-5-4-5 4ZM134 136h16l-3 8-5-4-5 4Z" />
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
      <path className="sadhak-border" d="M65 128c-6-14-5-28-4-44 2-30 17-49 39-49s37 19 39 49c1 16 2 30-4 44" />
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
      <path className="sadhak-border" d="M65 128c-6-14-5-28-4-44 2-30 17-49 39-49s37 19 39 49c1 16 2 30-4 44" />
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
    <>
      <path className="sadhak-hair" d="M65 84c-5-32 9-50 35-50s40 18 35 50c-2-16-9-27-22-35-7 8-27 9-37 16-6 4-9 10-11 19Z" />
      <path className="sadhak-border" d="M63 128c-7-15-7-29-6-45 1-34 18-54 43-54s42 20 43 54c1 16 1 30-6 45" />
    </>
  ),
  elder: (
    <g className="sadhak-hair">
      <path d="M68 80c-9-3-11-13-7-21 2-8 7-13 13-14-2 8-3 14-2 21 0 5-1 10-4 14ZM132 80c9-3 11-13 7-21-2-8-7-13-13-14 2 8 3 14 2 21 0 5 1 10 4 14Z" />
    </g>
  ),
  granny: (
    <>
      <path className="sadhak-hair" d="M66 80c-2-28 12-42 34-42s36 14 34 42c-3-16-15-27-34-34-19 7-31 18-34 34Z" />
      <path className="sadhak-border" d="M65 128c-6-14-5-28-4-44 2-30 17-49 39-49s37 19 39 49c1 16 2 30-4 44" />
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

// The right-facing swastik, a sign of the four states of life. The four dots stand between its arms.
const swastik = "M100 101v-6h6M100 101h6v6M100 101v6h-6M100 101h-6v-6";

// Tied over the mouth with a thread around the ears, as in the Sthanakvasi tradition.
function Muhpatti({ design, thread }: { design: typeof muhpattis[number]; thread: string }) {
  return (
    <g className="sadhak-muhpatti">
      <path className="sadhak-thread" d={thread} />
      <path className="sadhak-cloth" d="M82 88.500h36l1 23.500H81Z" />
      <path className="sadhak-fold" d={design === "swastik" ? "M82 91.500h36" : "M82 93h36M112.500 93l.8 19"} />
      {design === "edge" && <path className="sadhak-trim" d="M82.500 109.500h35" />}
      {design === "swastik" && <><path className="sadhak-swastik" d={swastik} />{[[-3, -3], [3, -3], [3, 3], [-3, 3]].map(([x, y]) => <circle className="sadhak-dot" key={`${x} ${y}`} cx={100 + x} cy={101 + y} r="0.900" />)}</>}
    </g>
  );
}

function Head({ person, muhpatti = "white", glasses, resting }: Look & { resting: boolean }) {
  return (
    <g className="sadhak-head">
      <path className="sadhak-skin" d="M100 38c22 0 34 15 33 36-1 21-16 33-33 33S68 95 67 74c-1-21 11-36 33-36Z" />
      {!covered(person) && <><ellipse className="sadhak-skin" cx="66" cy="78" rx="6" ry="8" /><ellipse className="sadhak-skin" cx="134" cy="78" rx="6" ry="8" />
        <path className="sadhak-crease" d="M64 75c3 1 3 5 1 7M136 75c-3 1-3 5-1 7" /></>}
      <ellipse className="sadhak-cheek" cx="78" cy="86" rx="6.500" ry="4" /><ellipse className="sadhak-cheek" cx="122" cy="86" rx="6.500" ry="4" />
      {hair[person]}
      <path className="sadhak-brow" d={brows[person] ?? "M79 65c4-3 9-3 13-1M108 64c4-2 9-2 13 1"} />
      {resting ? <path className="sadhak-lids" d="M80 75c3 4 9 4 12 0M108 75c3 4 9 4 12 0" /> : (
        <Eyes child={small(person)} lashes={kindOf(person) === "shravika"} />
      )}
      <path className="sadhak-crease" d="M100 78c3 3 3 5-1 6" />
      {muhpatti === "none" ? <path className="sadhak-mouth" d="M89 92c5 7 17 7 22 0" /> : (
        <Muhpatti design={muhpatti} thread={covered(person) ? "M83 90 65 80M117 90l18-10" : "M83 90 61 74M117 90l22-16"} />
      )}
      {glasses && <path className="sadhak-glasses" d="M76 76a10 9 0 1 0 20 0 10 9 0 1 0-20 0ZM104 76a10 9 0 1 0 20 0 10 9 0 1 0-20 0ZM96 75c2-2 6-2 8 0M76 74l-9-2M124 74l9-2" />}
    </g>
  );
}

const beads = Array.from({ length: 15 }, (_, index) => {
  const turn = (index / 15) * Math.PI * 2;
  return [100 + Math.sin(turn) * 9.500, 193 - Math.cos(turn) * 15] as const;
});

function Body({ person, pose }: { person: Person; pose: Exclude<Pose, "face"> }) {
  const joined = pose === "vandan";
  return (
    <>
      <path className="sadhak-cloth" d="M100 150c-40 2-76 16-83 35-5 13 10 20 34 19 20-1 36-4 49-9 13 5 29 8 49 9 24 1 39-6 34-19-7-19-43-33-83-35Z" />
      <path className="sadhak-shade" d="M38 201c24-14 50-14 73-6l-11 4c-16 4-40 6-62 2Z" />
      <path className="sadhak-fold" d="M31 184c25-10 54-6 80 11M169 184c-20-8-42-7-62 3M58 163c-9 4-16 8-20 13M142 163c9 4 16 8 20 13" />
      <path className="sadhak-skin" d="M58 203c-1-6 6-9 15-8 7 1 12 4 11 8-6 3-20 3-26 0ZM142 203c1-6-6-9-15-8-7 1-12 4-11 8 6 3 20 3 26 0Z" />
      <g className="sadhak-breath">
        <path className="sadhak-cloth" d="M72 117c-12 5-15 20-14 38l3 21c22 8 56 8 78 0l3-21c1-18-2-33-14-38-16-6-40-6-56 0Z" />
        <path className="sadhak-skin" d="M90 98h20v14c0 5-4 10-10 11-6-1-10-6-10-11Z" />
        <path className="sadhak-skin-shade" d="M90 104c6 5 14 5 20 0v6c-6 4-14 4-20 0Z" />
        {/* The dupatta, or the sari, crosses the chest and covers it. */}
        <path className="sadhak-cloth" d="M76 115c-12 4-17 14-17 30 26 2 52 13 70 31l10-2c3-10 4-24 3-34-14-14-42-24-66-25Z" />
        <path className="sadhak-fold" d="M68 126c26 4 50 15 71 33M63 137c27 3 51 14 70 33M80 118c22 3 43 11 61 24" />
        {covered(person) && <path className="sadhak-border" d="M59 147c26 2 52 13 69 30" />}
        <path className="sadhak-arm" d={joined ? "M64 133c-13 14-14 29-3 30 10 1 23-9 33-20" : "M64 133c-14 14-19 30-9 38 9 6 24 7 38 6"} />
        <path className="sadhak-arm" d={joined ? "M136 133c13 14 14 29 3 30-10 1-23-9-33-20" : "M136 133c14 14 19 30 9 38-9 6-24 7-38 6"} />
        <path className="sadhak-sleeve-line" d={joined ? "M64 131c-9 10-13 19-12 26" : "M64 131c-10 10-15 21-14 30"} />
        <path className="sadhak-sleeve-line" d={joined ? "M136 131c9 10 13 19 12 26" : "M136 131c10 10 15 21 14 30"} />
        <path className="sadhak-sleeve" d={joined ? "M64 131c-9 10-13 19-12 26" : "M64 131c-10 10-15 21-14 30"} />
        <path className="sadhak-sleeve" d={joined ? "M136 131c9 10 13 19 12 26" : "M136 131c10 10 15 21 14 30"} />
        {joined ? (
          <g className="sadhak-hands"><path className="sadhak-skin" d="M100 116c7 7 10 17 9 30-5 5-13 5-18 0-1-13 2-23 9-30Z" /><path className="sadhak-crease" d="M100 118v30" /></g>
        ) : (
          <g className="sadhak-hands"><path className="sadhak-skin" d="M82 176c5-5 31-5 36 0 2 7-6 11-18 11s-20-4-18-11Z" /><path className="sadhak-crease" d="M86 180c9 3 19 3 28 0" /></g>
        )}
      </g>
      {pose === "mala" && <g className="sadhak-mala">{beads.map(([x, y], index) => <circle key={index} cx={x} cy={y} r={index === 0 ? 3 : 2.300} />)}<path d="M100 208v5m-2-5-1 5m4-5 1 5" /></g>}
    </>
  );
}

// An original drawing of a lay person in white samayik clothes. With "kit", a poonjni and a scripture lie beside the asan.
export function Sadhak({ look, pose = "face", kit = false, className = "" }: { look: Look; pose?: Pose; kit?: boolean; className?: string }) {
  const { person, skin = "2" } = look;
  const shared = { "data-person": person, "data-skin": skin, "data-pose": pose, "aria-hidden": true, focusable: false } as const;
  if (pose === "face") {
    return (
      <svg className={`sadhak ${className}`} viewBox="38 16 124 124" {...shared}>
        {backs[person]}
        <path className="sadhak-cloth" d="M100 112c-34 0-56 10-62 34h124c-6-24-28-34-62-34Z" />
        <path className="sadhak-skin" d="M88 98h24v14c-2 8-6 12-12 13-6-1-10-5-12-13Z" /><path className="sadhak-skin-shade" d="M88 105c7 5 17 5 24 0v5c-7 5-17 5-24 0Z" />
        <path className="sadhak-cloth" d="M84 113c22 6 44 18 56 33H38c5-19 20-30 46-33Z" /><path className="sadhak-fold" d="M70 118c25 5 44 14 57 28M57 126c22 3 39 10 52 20" />
        <Head {...look} resting={false} />
      </svg>
    );
  }
  return (
    <svg className={`sadhak ${className}`} viewBox={kit ? "-44 20 288 202" : "0 20 200 202"} {...shared}>
      <path className="sadhak-asan" d="M22 193h156c9 0 15 7 17 14l2 7c0 3-2 4-5 4H8c-3 0-5-1-5-4l2-7c2-7 8-14 17-14Z" />
      <path className="sadhak-asan-trim" d="M10 211h180" />
      {kit && (
        <>
          <path className="sadhak-book" d="M-40 206l7-11h27l5 11v9h-39Z" /><path className="sadhak-pages" d="M-38 208h35v4.500h-35Z" />
          <g className="sadhak-poonjni" transform="translate(17 0)"><path d="M194 214 214 176" /><path className="sadhak-cloth" d="M190 205c5-2 10 0 13 4-1 6-8 11-20 11 0-7 2-12 7-15Z" /><path className="sadhak-fold" d="m192 208-5 10m9-9-3 9" /></g>
        </>
      )}
      <g className={small(person) ? "sadhak-small" : undefined}>
        <g className="sadhak-lift">{backs[person]}</g>
        <Body person={person} pose={pose} />
        <Head {...look} resting={pose !== "vandan"} />
      </g>
    </svg>
  );
}
