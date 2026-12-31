import { Kamal } from "./kamal";
import { Sadhak, type Look } from "./sadhak";
import type { WorkspaceView } from "./workspace-access";

type DayPart = "day" | "night";
export const dayPart = (hour: number): DayPart => hour < 5 || hour >= 19 ? "night" : "day";

const star = "l1.800 5.200 5.200 1.800-5.200 1.800-1.800 5.200-1.800-5.200-5.200-1.800 5.200-1.800Z";

// Each section header has its own small animated scene. "look" is the person's own avatar, once they have chosen one.
export function HeroScene({ view, part, look }: { view: Exclude<WorkspaceView, "profile" | "guide">; part: DayPart; look: Look | null }) {
  if (view === "help") return <Kamal mood="happy" />;
  if (view === "family") {
    return (
      <div className="scene-family">
        <Sadhak look={{ person: "man" }} pose="vandan" />
        <Sadhak look={{ person: "woman" }} pose="vandan" />
        <Sadhak look={{ person: "girl" }} pose="vandan" className="sadhak-front" />
        <svg className="scene-heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21S3 15.500 3 9.200A5 5 0 0 1 12 6.300 5 5 0 0 1 21 9.200C21 15.500 12 21 12 21Z" /></svg>
      </div>
    );
  }
  if (view === "home") {
    return (
      <div className="scene-home">
        <svg className="scene" viewBox="0 0 180 170" aria-hidden="true" focusable="false">
          {part === "day" ? <circle className="scene-sun" cx="62" cy="58" r="34" /> : (
            <>
              <path className="scene-moon" d="M66 22a33 33 0 1 0 28 50 27 27 0 0 1-28-50Z" />
              <path className="scene-star" d={`M24 26${star}`} />
              <path className="scene-star" d={`M108 8${star}`} />
            </>
          )}
          <path className="scene-cloud" d="M14 84a10 10 0 0 1 3-19 14 14 0 0 1 27-3 11 11 0 0 1 8 22Z" />
        </svg>
        {look ? <Sadhak look={look} pose="vandan" /> : <><Sadhak look={{ person: "man" }} pose="vandan" /><Sadhak look={{ person: "woman" }} pose="vandan" /></>}
      </div>
    );
  }
  if (view === "shivir") return <PandalScene />;
  return <svg className="scene" data-scene={view} viewBox="0 0 180 150" aria-hidden="true" focusable="false">{scenes[view]}</svg>;
}

// A class under a pandal: one teacher and two students, each with an open book, and a board with the first letter.
const canopy = ["#a44df0", "#ff5fa8", "#ffd166", "#ff5fa8", "#a44df0"];
const pennants = [[27, 54.5, "#ffd166"], [45, 58.3, "#ffffff"], [63, 60.5, "#ff8fc8"], [81, 61.5, "#ffd166"], [99, 61.5, "#ffffff"], [117, 60.5, "#ff8fc8"], [135, 58.3, "#ffd166"], [153, 54.5, "#ffffff"]] as const;
const books = [[39, 111, 1.15], [95, 130, 1], [147, 130, 1]] as const;

function PandalScene() {
  return (
    <div className="scene-shivir">
      <svg className="scene" viewBox="0 0 180 150" aria-hidden="true" focusable="false">
        <ellipse cx="90" cy="141" rx="88" ry="9" fill="#063f38" opacity="0.4" />
        <path d="M14 44v92M166 44v92" stroke="#ffe9f5" strokeWidth="5" strokeLinecap="round" />
        <rect x="82" y="66" width="72" height="50" rx="7" fill="#ffffff" stroke="#8b35e0" strokeWidth="4" />
        <path fill="none" stroke="#d9b8f7" strokeWidth="3.5" strokeLinecap="round" d="M126 78h18M126 87h13" />
        <text className="scene-letter" x="105" y="95" textAnchor="middle" fill="#c2278a">अ</text>
        <path fill="none" stroke="#ffffff" strokeWidth="1.5" d="M14 50c44 15 108 15 152 0" />
        {pennants.map(([x, y, fill], index) => <path className="scene-pennant" key={x} style={{ animationDelay: `${index * -0.45}s` }} fill={fill} d={`M${x - 5.5} ${y - 0.5}h11l-5.5 10Z`} />)}
        {canopy.map((fill, index) => <path key={index} fill={fill} d={`M90 5 ${4 + index * 34.4} 39a17.2 11 0 0 0 34.4 0Z`} />)}
        <path fill="#ffffff" opacity="0.28" d="M90 5 4 39h34.4L90 5Zm0 0-17.2 34h17.2Z" />
        <path fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.85" d="M5 39h170" />
      </svg>
      <Sadhak look={{ person: "uncle", glasses: true }} pose="vandan" />
      <Sadhak look={{ person: "boy" }} pose="vandan" />
      <Sadhak look={{ person: "girl" }} pose="vandan" />
      <svg className="scene" viewBox="0 0 180 150" aria-hidden="true" focusable="false">
        {books.map(([x, y, size]) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
            <path fill="#8b35e0" d="M0-3.5c-4-2.5-8-3-12.5-2.2v11C-8 4.5-4 5 0 7.5c4-2.5 8-3 12.5-2.2v-11C8-6.5 4-6 0-3.5Z" />
            <path fill="#ffd166" d="M0-3.5c-3.5-2-6.5-2.5-10.5-2v2.2C-6.5-3.8-3.5-3.3 0-1.3c3.5-2 6.5-2.5 10.5-2v-2.2c-4-.5-7 0-10.5 2Z" />
          </g>
        ))}
      </svg>
    </div>
  );
}

const scenes = {
  quizzes: (
    <>
      <rect className="scene-card-back" x="24" y="38" width="70" height="92" rx="14" fill="#ffb3ea" />
      <rect className="scene-card-side" x="84" y="38" width="70" height="92" rx="14" fill="#ffd166" />
      <g className="scene-flip">
        <rect x="53" y="24" width="76" height="102" rx="15" fill="#ffffff" />
        <g className="scene-ask" fill="none" stroke="#6d35e8" strokeWidth="8" strokeLinecap="round">
          <path d="M79 64a12 12 0 1 1 18 10.500c-4 2.500-6 4.500-6 9.500" /><path d="M91 100v.1" />
        </g>
        <path className="scene-know" fill="none" stroke="#12804a" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" d="m74 76 12 13 23-27" />
      </g>
      <path className="scene-star" d={`M152 10${star}`} />
      <path className="scene-star" d={`M28 14${star}`} />
    </>
  ),
  library: (
    <>
      <path fill="#0b3f7d" opacity="0.5" d="M18 60h144v74H18Z" />
      <path fill="#ffffff" d="M90 60C70 46 44 44 22 52v74c22-8 48-6 68 8Z" />
      <path fill="#e3f3ff" d="M90 60c20-14 46-16 68-8v74c-22-8-48-6-68 8Z" />
      <path fill="none" stroke="#86b9e8" strokeWidth="3.500" strokeLinecap="round" d="M36 68c14-3 28-1 40 5M36 84c14-3 28-1 40 5M36 100c10-2 18-1 26 1M144 68c-14-3-28-1-40 5M144 84c-14-3-28-1-40 5" />
      <path className="scene-leaf" fill="#ffffff" stroke="#b9dcf7" strokeWidth="1.500" d="M90 60c20-14 46-16 68-8v74c-22-8-48-6-68 8Z" />
      <path className="scene-rise" fill="#ffd166" d={`M66 36${star}`} />
      <path className="scene-rise" fill="#ffffff" d={`M92 24${star}`} />
      <path className="scene-rise" fill="#ffb3ea" d={`M118 38${star}`} />
    </>
  ),
  dashboard: (
    <>
      <rect x="22" y="22" width="136" height="108" rx="18" fill="#ffffff" />
      <path fill="none" stroke="#e4d9fb" strokeWidth="4" strokeLinecap="round" d="M38 112h104" />
      {[[42, 70, "#ffb02e"], [68, 54, "#ff5fa8"], [94, 62, "#12b981"], [120, 40, "#7c5cf5"]].map(([x, y, fill]) => <rect key={x} className="scene-bar" x={x} y={y} width="18" height={108 - Number(y)} rx="6" fill={String(fill)} />)}
      <path className="scene-star" d={`M156 4${star}`} />
      <path className="scene-star" d={`M16 8${star}`} />
    </>
  ),
  staff: (
    <>
      <path className="scene-shackle" fill="none" stroke="#ffffff" strokeWidth="11" strokeLinecap="round" d="M52 74V52a24 24 0 0 1 48 0v22" />
      <rect x="36" y="70" width="80" height="64" rx="17" fill="#ffd166" />
      <path fill="#ffffff" opacity="0.45" d="M48 78h56a5 5 0 0 1 0 9H48a5 5 0 0 1 0-9Z" />
      <path fill="#34104f" d="M76 94a8 8 0 0 1 4.500 14.600L83 121H69l2.500-12.400A8 8 0 0 1 76 94Z" />
      <g className="scene-key" fill="none" stroke="#ffffff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="154" cy="104" r="12" /><path d="M142 104h-32m6 0v10m11-10v7" />
      </g>
    </>
  ),
  activity: (
    <>
      <rect x="28" y="22" width="124" height="108" rx="16" fill="#ffffff" />
      <path fill="none" stroke="#c7b6ef" strokeWidth="4" strokeLinecap="round" d="M48 48h84M48 72h68M48 96h76" />
      <circle cx="42" cy="48" r="5" fill="#12b981" />
      <circle cx="42" cy="72" r="5" fill="#7c5cf5" />
      <circle cx="42" cy="96" r="5" fill="#ff5fa8" />
      <path className="scene-star" d={`M150 10${star}`} />
      <path className="scene-star" d={`M20 14${star}`} />
    </>
  ),
  feedback: (
    <>
      <path fill="#ffffff" d="M40 30h100a16 16 0 0 1 16 16v48a16 16 0 0 1-16 16H86l-30 24v-24H40a16 16 0 0 1-16-16V46a16 16 0 0 1 16-16Z" />
      <path fill="none" stroke="#c7b6ef" strokeWidth="4" strokeLinecap="round" d="M48 56h84M48 74h68M48 92h44" />
      <circle cx="142" cy="34" r="10" fill="#ff5fa8" />
      <path className="scene-star" d={`M20 14${star}`} />
    </>
  ),
};
