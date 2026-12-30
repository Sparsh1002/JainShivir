import { useId } from "react";

export type SadhuMood = "calm" | "listen" | "think" | "speak";
export type Teacher = "sadhu" | "sadhvi";

// The open right palm, wrist at 0 0, drawn to the proportions of a real hand: little, ring, middle, and first finger, palm, thumb.
const palm = [
  "M-9.7 -18.4L-10.9 -33.7C-11.1 -38.1 -6.8 -38.5 -6.3 -34.1L-4.8 -18.8Z",
  "M-5.2 -21.3L-5.6 -41.3C-5.5 -46.1 -0.8 -46.2 -0.5 -41.4L0.2 -21.5Z",
  "M-0.3 -21.9L0.3 -44C0.6 -48.9 5.4 -48.8 5.4 -43.9L5.1 -21.7Z",
  "M4.6 -20.8L6.2 -39.7C6.7 -44.5 11.4 -44.2 11.2 -39.4L10 -20.4Z",
  "M-7.2 4C-7.4-1-10.2-5.5-10.7-13c-.3-4.2 0-7.3.6-10.7L10.2-25.5c.2 4 .1 7 .5 10.5 1 5-.8 13-2.9 19Z",
  "M6.5 4c-1-6-.2-12.5 3.2-17.3 1.9-2.7 2.3-6.5 3-10.6.7-4.1 5.5-4.2 6 0 .5 4.7-.2 9.2-1.7 13.2C15.3-6.3 9.5-1.5 7.5 4Z",
];
const forearm = "M-7.2 2C-7.6 12-7 24-4 36L15 33C10.5 23 8 12 7.5 2Z";

// The AI teachers of the "Ask" page: an elderly Sthanakvasi Sadhu ji, and with who="sadhvi" a Sadhvi ji whose white cloth covers her head.
// Both wear plain white, with a plain white muhpatti, and have an ogha. The open right hand gives ashirwad.
// The head and hands never move: the body breathes, and the eyes blink, or close to think. The page always says that it is AI.
// "close" crops the face to the head and shoulders, for small round buttons.
export function SadhuJi({ who = "sadhu", pose = "face", mood = "calm", close = false, className = "" }: { who?: Teacher; pose?: "face" | "sit"; mood?: SadhuMood; close?: boolean; className?: string }) {
  const id = useId();
  const paint = (name: string) => `url(#${id}${name})`;
  const colors = (
    <defs>
      <radialGradient id={`${id}skin`} cx="0.42" cy="0.3" r="0.8"><stop offset="0" stopColor="#f6cfa8" /><stop offset="0.6" stopColor="#e6b083" /><stop offset="1" stopColor="#cf9366" /></radialGradient>
      <linearGradient id={`${id}cloth`} x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="0.6" stopColor="#fbf8ff" /><stop offset="1" stopColor="#e4dbf2" /></linearGradient>
      <linearGradient id={`${id}hair`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="0.55" stopColor="#eeeaf0" /><stop offset="1" stopColor="#d8d1da" /></linearGradient>
      <linearGradient id={`${id}neck`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bd7f52" /><stop offset="1" stopColor="#dfa578" /></linearGradient>
      <linearGradient id={`${id}veil`} x1="0" y1="0" x2="0.15" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="0.5" stopColor="#f6f1fc" /><stop offset="1" stopColor="#d9cdec" /></linearGradient>
      <linearGradient id={`${id}arm`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ecba8e" /><stop offset="1" stopColor="#d69a6c" /></linearGradient>
    </defs>
  );
  const strings = <path className="sadhu-thread" d="M80 89.5 65.5 74.5M120 89.5l14.5-15" />;
  const muhpatti = (
    <g className="sadhu-muhpatti">
      <path fill="#9c6039" opacity="0.32" d="M79.5 89.5h41l.6 27.2H78.9Z" />
      <path fill="#ffffff" d="M79.5 88h41c.7 0 1.2.5 1.2 1.2l1.3 25c0 .8-.5 1.3-1.2 1.3H78.2c-.7 0-1.2-.5-1.2-1.3l1.3-25c0-.7.5-1.2 1.2-1.2Z" />
    </g>
  );
  const sadhu = (
    <g className="sadhu-head">
      <path fill={paint("skin")} d="M68 66c-5-3-9 1-8 8 1 8 4 15 8 17 3 1 5-2 5-6ZM132 66c5-3 9 1 8 8-1 8-4 15-8 17-3 1-5-2-5-6Z" />
      <path className="sadhu-line" d="M64 72c3 2 4 6 3 11M136 72c-3 2-4 6-3 11" />
      <path fill={paint("skin")} d="M100 29c22 0 34 16 33.5 39C133 92 119 109 100 109S67 92 66.5 68C66 45 78 29 100 29Z" />
      {/* Cropped white hair, further back at the temples */}
      <path fill={paint("hair")} d="M66.3 71C63.5 45 77 27 100 27s36.5 18 33.7 44c-1.3-3.5-2.5-6-3.8-9.5-1.2-3.3-1.4-6.5-4.4-9.3-3.3-3-6.5-1.6-9.5-4.7-4.3-3.3-10-4-16-4s-11.7.7-16 4c-3 3.1-6.2 1.7-9.5 4.7-3 2.8-3.2 6-4.4 9.3-1.3 3.5-2.5 6-3.8 9.5Z" />
      <path className="sadhu-hair" d="M79 38c4-3.5 9-5.5 14.5-6M121 38c-4-3.5-9-5.5-14.5-6M71.5 50c1-2.5 2.3-4.5 4-6.5M128.5 50c-1-2.5-2.3-4.5-4-6.5" />
      <path className="sadhu-line" opacity="0.55" d="M87 51.5c8-2 18-2 26 0M85 56.5c9-2.2 21-2.2 30 0" />
      <g className="sadhu-cheeks"><ellipse cx="78" cy="86.5" rx="6.5" ry="4" /><ellipse cx="122" cy="86.5" rx="6.5" ry="4" /></g>
      <path className="sadhu-brows" d="M75.3 68.8c2.4-5.4 10.2-7.3 17.5-4.6 1.5.6 1.2 3-.4 2.9-5.6-.5-10.3.2-15.2 3-1.3.7-2.5 0-1.9-1.3ZM124.7 68.8c-2.4-5.4-10.2-7.3-17.5-4.6-1.5.6-1.2 3 .4 2.9 5.6-.5 10.3.2 15.2 3 1.3.7 2.5 0 1.9-1.3Z" />
      {mood === "think" ? <path className="sadhu-lids" d="M79 75c3.4 3.6 10 3.6 13.5 0M121 75c-3.4 3.6-10 3.6-13.5 0" /> : (
        <g className="sadhu-eyes">
          <path fill="#fffdf9" d="M78.8 76.3c2.8-5.3 10.8-5.3 13.7 0-3.4 3.1-10.3 3.1-13.7 0ZM121.2 76.3c-2.8-5.3-10.8-5.3-13.7 0 3.4 3.1 10.3 3.1 13.7 0Z" />
          <circle cx="85.7" cy="75.3" r="3.3" fill="#3d2622" /><circle cx="114.3" cy="75.3" r="3.3" fill="#3d2622" />
          <circle cx="86.9" cy="74" r="1.050" fill="#ffffff" /><circle cx="115.5" cy="74" r="1.050" fill="#ffffff" />
          <path className="sadhu-lids" d="M78.3 76.3c2.6-6.2 11.7-6.2 14.7-.3M121.7 76.3c-2.6-6.2-11.7-6.2-14.7-.3" />
        </g>
      )}
      {/* The lines beside and under the eyes show his age and a smile, because the cloth covers the mouth. */}
      <path className="sadhu-line" opacity="0.55" d="M80 81.5c3.3 2.2 8 2.2 11 .4M120 81.5c-3.3 2.2-8 2.2-11 .4M75 77.3l-4.2-2.6M74.6 79.8l-4.6.2M75.2 82.2l-3.9 2.5M125 77.3l4.2-2.6M125.4 79.8l4.6.2M124.8 82.2l3.9 2.5" />
      <path className="sadhu-line" opacity="0.4" d="M82.5 84.8c2.3.9 5 .9 7 .2M117.5 84.8c-2.3.9-5 .9-7 .2" />
      <path className="sadhu-line" d="M97.3 74c-.6 4-2.6 6.6-2.8 9.4 1.2 2 3.6 1.7 5.5 2.1 1.9-.4 4.3-.1 5.5-2.1" />
      {strings}
      {muhpatti}
    </g>
  );
  // The head cloth is gathered at the neck, under a shawl that covers both shoulders and crosses to the waist.
  const shawl = (
    <>
      <path fill={paint("veil")} d="M73 100h54c0 9 2 14 5 19l-32 28-32-28c3-5 5-10 5-19Z" />
      <path className="sadhu-fold" d="M83 113c1 8 5 15 12 21M92 117c1 5 3 9 6 13M117 113c-1 7-5 13-11 18" />
      <path fill={paint("cloth")} d="M75 105c-13 4-22 12-26 26-1 7 0 14 2 20 18 5 37 2 50-9-12-9-21-21-26-37Z" />
      <path className="sadhu-fold" d="M75 105c5 16 14 28 26 37M67.5 109.5c5 16 13.5 28.5 26 37.5M59.5 115c4.5 15 13 27 25 35" />
      <path className="sadhvi-under" d="M124 106c-5 21-19 36-40 46-14 7-24 18-30 32" />
      <path fill={paint("cloth")} d="M125 105c13 4 22 12 26 26 3 13 3 32-1 52-30 8-66 8-96 2 6-14 16-25 30-32 21-11 36-26 41-48Z" />
      <path className="sadhu-fold" d="M125 105c-5 22-20 37-41 48-14 7-24 18-30 32M132.5 109.5c-6 22-21 38.5-43 50M140.5 115c-7 20.5-22 37-45 49.5" />
    </>
  );
  const sadhvi = (
    <g className="sadhu-head">
      <path className="sadhvi-inside" d="M100 36c20 0 33.5 14 34 34 .3 19-7 35-18 44H84c-11-9-18.3-25-18-44C66.5 50 80 36 100 36Z" />
      <path fill={paint("skin")} d="M100 36c19 0 30.5 13 30.5 31.5 0 13-4 24-11.5 32-5.5 6-12 9.5-19 9.5s-13.5-3.5-19-9.5c-7.5-8-11.5-19-11.5-32C69.5 49 81 36 100 36Z" />
      <path className="sadhu-line" opacity="0.4" d="M89 54.5c7-1.5 15-1.5 22 0M86.5 59c8.5-1.7 18.5-1.7 27 0" />
      <g className="sadhu-cheeks"><ellipse cx="78.5" cy="85.5" rx="6" ry="4" /><ellipse cx="121.5" cy="85.5" rx="6" ry="4" /></g>
      <path className="sadhvi-brows" d="M77.6 69.2c2.7-4.2 8.6-6 14.2-4.6.9.3.7 1.5-.2 1.4-4.9-.4-9.2.5-13 3.5-.8.6-1.5.3-1-.3ZM122.4 69.2c-2.7-4.2-8.6-6-14.2-4.6-.9.3-.7 1.5.2 1.4 4.9-.4 9.2.5 13 3.5.8.6 1.5.3 1-.3Z" />
      {mood === "think" ? <path className="sadhu-lids sadhvi-lids" d="M79.5 75.8c3.3 3.4 9.5 3.4 12.9 0M120.5 75.8c-3.3 3.4-9.5 3.4-12.9 0" /> : (
        <g className="sadhu-eyes">
          <path fill="#fffdf9" d="M79.2 76.9c2.7-5 10.3-5.3 13.4-.2-3.1 3.3-10.2 3.5-13.4.2ZM120.8 76.9c-2.7-5-10.3-5.3-13.4-.2 3.1 3.3 10.2 3.5 13.4.2Z" />
          <circle cx="86" cy="76" r="3.2" fill="#3d2622" /><circle cx="114" cy="76" r="3.2" fill="#3d2622" />
          <circle cx="87.1" cy="74.8" r="1" fill="#ffffff" /><circle cx="115.1" cy="74.8" r="1" fill="#ffffff" />
          <path className="sadhu-lids sadhvi-lids" d="M78.7 77.1c2.8-5.8 11-6.2 14.2-.6M121.3 77.1c-2.8-5.8-11-6.2-14.2-.6" />
        </g>
      )}
      {/* Fewer and softer lines than his: she is a mature woman, and smiles with her eyes. */}
      <path className="sadhu-line" opacity="0.5" d="M81 82.2c3 1.9 7.3 1.9 10 .2M119 82.2c-3 1.9-7.3 1.9-10 .2M76 78.5l-3.2.4M76.3 81l-2.8 1.7M124 78.5l3.2.4M123.7 81l2.8 1.7" />
      <path className="sadhu-line" d="M97.8 75.5c-.5 3.3-1.9 5.5-2.1 7.8 1 1.7 2.9 1.5 4.3 1.9 1.4-.4 3.3-.2 4.3-1.9" />
      {strings}
      {/* The cloth lies close around the face and is gathered under the chin. */}
      <path fill={paint("veil")} fillRule="evenodd" className="sadhvi-veil" d="M100 26.5c-20.5 0-34.5 14.5-35.3 36C64 82 68.5 98 75.5 108c8 8 41 8 49 0 7-10 11.5-26 10.8-45.5-.8-21.5-14.8-36-35.3-36Zm0 16c15.5 0 26.7 9.5 28.2 25 1.2 15-4.2 32-11.7 41-8 5-25 5-33 0-7.5-9-12.9-26-11.7-41 1.5-15.5 12.7-25 28.2-25Z" />
      <path className="sadhu-fold" d="M87 33.5c-9.5 3.5-16 12-17.5 23.5M113 33.5c9.5 3.5 16 12 17.5 23.5M68.5 76c.8 11 4 20 9 28M131.5 76c-.8 11-4 20-9 28" />
      {muhpatti}
    </g>
  );
  const woman = who === "sadhvi", head = woman ? sadhvi : sadhu;
  const neck = <path fill={paint("neck")} d="M86 98h28v18c4 4 9 6 14 8-8 10-18 15-28 15s-20-5-28-15c5-2 10-4 14-8Z" />;
  const shared = { "data-who": who, "data-pose": pose, "data-mood": mood, "aria-hidden": true, focusable: false } as const;
  if (pose === "face") return (
    <svg className={`sadhak sadhu ${className}`} viewBox={close ? "42 18 116 116" : "38 16 124 124"} {...shared}>
      {colors}{!woman && neck}
      {woman ? <>
        <path fill={paint("cloth")} d="M78 110c-20 6-39 17-45 40h134c-6-23-25-34-45-40-10 5-34 5-44 0Z" />
        {shawl}
      </> : <>
        <path fill={paint("cloth")} d="M84 112c-22 5-44 14-50 38h132c-6-24-28-33-50-38 1 10-6 18-16 25-10-7-17-15-16-25Z" />
        <path className="sadhu-shade" d="M116 112c1 11-7 20-18 27-13 7-28 10-42 11h8c24-2 48-13 58-36Z" />
      </>}
      {head}
    </svg>
  );
  return (
    <svg className={`sadhak sadhu ${className}`} viewBox="-8 14 220 208" {...shared}>
      {colors}
      <path className="sadhu-asan" d="M14 196h172c9 0 15 6 17 13l1 6c0 3-2 5-5 5H1c-3 0-5-2-5-5l1-6c2-7 8-13 17-13Z" />
      {/* Crossed legs under the cloth */}
      <path fill={paint("cloth")} d="M100 152c-34 2-64 12-82 28-10 9-11 22 1 27 15 5 42 3 62-3 7-2 13-4 19-6 6 2 12 4 19 6 20 6 47 8 62 3 12-5 11-18 1-27-18-16-48-26-82-28Z" />
      <path className="sadhu-shade" d="M13 200c26 2 58-2 87-14 29 12 61 16 87 14-3 4-8 7-14 8-18 2-41-1-58-6-5-1.5-10-3-15-5-5 2-10 3.5-15 5-17 5-40 8-58 6-6-1-11-4-14-8Z" />
      <path className="sadhu-fold" d="M30 180c18 10 42 12 66 4M170 180c-18 10-42 12-66 4M176 190c-14 6-34 7-52 3" />
      {!woman && neck}
      <g className="sadhu-body">
        {woman ? <>
          <path fill={paint("cloth")} d="M78 110c-15 6-24 17-26 35-3 17-3 34 2 46 26 10 66 10 92 0 5-12 5-29 2-46-2-18-11-29-26-35-10 5-34 5-44 0Z" />
          {shawl}
        </> : <>
          <path fill={paint("cloth")} d="M84 113c-18 4-29 14-32 32-3 17-3 34 2 46 26 10 66 10 92 0 5-12 5-29 2-46-3-18-14-28-32-32 1 10-6 18-16 25-10-7-17-15-16-25Z" />
          <path className="sadhu-shade" d="M116 113c2 14-9 24-24 32-14 8-28 14-39 26 0 8 0 14 2 20 8-22 26-32 42-42 14-9 26-19 24-35Z" />
        </>}
      </g>
      {/* The left hand rests in the lap, with the thumb on top. */}
      <path className="sadhu-skin" d="M132 175.5C125 174.5 119 174.5 114 176.3 110 177.5 106 177.9 103 177.6 100.2 177.4 99.4 180.3 102 181.2 104.6 182.1 107.6 182.2 110.6 181.8 106 183 100.5 183.6 95.5 183.4 92.3 183.3 91.9 186.5 94.6 186.9L92.6 186.9C89.6 187 89.5 190.2 92.5 190.4L94 190.5C91.6 190.8 91.8 193.6 94.5 193.7L98.5 193.9C97 194.5 97.5 196.6 99.8 196.7 111 197.4 122 196.5 132 193Z" />
      <path className="sadhu-crease" d="M94.6 186.9c6.4.5 12.4.3 18.4-.7M94 190.5c7 .5 13 .3 19-.7M98.5 193.9c5.5.3 10.5 0 15-.8M110.6 181.8c2.9-.6 5.4-1.6 7.4-3.1" />
      <path fill={paint("cloth")} d="M138 122c12 6 20 22 23 40 2 13-1 24-11 28-7 3-15 3-22 1-2-5-2-11 0-17 6-2 9-6 9-12Z" />
      <path className="sadhu-fold" d="M128 174c-2 6-2 12 0 17M137 162c1 6-3 10-9 12M150 168c-2 6-6 10-12 12" />
      {/* Ashirwad: the upper arm goes down under the cloth, and the bare forearm comes up from the elbow. */}
      <path fill={paint("cloth")} d="M66 121c-14 5-26 18-33 34-5 10-12 14-14 22-2 10 6 17 18 17 15 0 26-9 30-24Z" />
      <path className="sadhu-fold" d="M57 134c-6 7-10 15-11 23M66 148c-2 9-7 17-14 23" />
      <g transform="translate(27 143) rotate(-5) scale(1.05)">
        <g className="sadhu-hand-edge">{[forearm, ...palm].map((d) => <path key={d} d={d} />)}</g>
        <path fill={paint("arm")} d={forearm} />
        <g className="sadhu-palm">{palm.map((d) => <path key={d} d={d} />)}</g>
        <path className="sadhu-crease" d="M-9.3-17.5C-4.5-16.3.3-18.5 2.6-23M9.8-18C4-18-2-15.2-6.5-12.5M9.8-19C3.5-16.5-.6-9.5.6-1" />
      </g>
      <path fill={paint("cloth")} d="M17.5 171c7 6 21 5 32.5-4 5 9 2 20-8 25-9 4-20 2-24-6-2-5-2-10-.5-15Z" />
      <path className="sadhu-fold" d="M17.5 171c7 6 21 5 32.5-4M46 178c-3 5-8 9-15 10" />
      {/* The ogha, a soft brush of white wool, rests beside him. */}
      <path fill="none" stroke="#c98a5b" strokeWidth="5" strokeLinecap="round" d="M200 150 183 192" />
      <path fill={paint("cloth")} stroke="#d9cdec" strokeWidth="1" d="M176 189c5-2 10 0 12 3 4 9 2 19-4 27-8 0-17-3-22-8 6-7 10-14 14-22Z" /><path className="sadhu-fold" d="m179 194-9 18m13-17-5 21m9-20-3 19" />
      {head}
    </svg>
  );
}
