import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import type { Locale } from "../_i18n/messages";
import { Wordmark } from "./wordmark";

// Placeholders for content that is still loading. They sit in the same boxes as the real content,
// so nothing moves when it arrives. The look and the shimmer are in _styles/skeleton.css.
type Size = number | string;

const size = (value: Size) => typeof value === "number" ? `${value}rem` : value;
const times = (count: number, draw: (index: number) => ReactNode) => Array.from({ length: count }, (_, index) => draw(index));

export function Bone({ w = "100%", h, round, className }: { w?: Size; h: Size; round?: boolean; className?: string }) {
  const style: CSSProperties = { width: size(w), height: size(h) };
  return <i className={`bone${round ? " bone-round" : ""}${className ? ` ${className}` : ""}`} style={style} />;
}

// The real tag keeps the real line height. Only the bar inside it is drawn.
function Line({ as: Tag = "p", w }: { as?: "p" | "h2" | "h3" | "h4" | "small" | "strong" | "dt" | "dd" | "li" | "span"; w: number }) {
  return <Tag><i className="bone bone-line" style={{ width: size(w) }} /></Tag>;
}

const Button = ({ w = 8, h = "48px" }: { w?: Size; h?: Size }) => <Bone w={w} h={h} className="bone-button" />;
const Field = () => <div className="form-field"><Line as="span" w={6} /><Bone h="48px" className="bone-button" /></div>;
const Icon = () => <i className="bone feature-icon" />;
const Face = () => <i className="bone avatar" />;
const Chips = ({ count }: { count: number }) => <div className="bone-chips">{times(count, (index) => <Bone key={index} w={[4.5, 6.5, 5.5][index % 3]} h="44px" round />)}</div>;

const More = ({ w }: { w: number }) => <div className="bone-more"><Line w={w} /></div>;
const Book = ({ index }: { index: number }) => (
  <li className="book">
    <div className="book-open"><span className="cover-place"><i className="bone cover" /></span><strong><i className="bone bone-line" style={{ width: `${[90, 65, 80][index % 3]}%` }} /></strong></div>
    <div className="book-foot"><span><Line as="small" w={3.5} /></span></div>
  </li>
);
const Library = ({ count, started }: { count: number; started?: boolean }) => (
  <>
    {started && <section className="reading-now"><Line as="h3" w={8} /><ul><li><div className="reading-card"><i className="bone cover" /><span><Line as="strong" w={9} /><Bone h={0.35} round /><Line as="small" w={4} /></span></div></li></ul></section>}
    <div className="finder"><Bone h={3.5} className="bone-tile" /><Bone h="48px" className="bone-button" /><Chips count={3} /></div>
    <ul className="book-shelf">{times(count, (index) => <Book key={index} index={index} />)}</ul>
  </>
);
const QuizCards = ({ count }: { count: number }) => (
  <ul className="card-list">{times(count, (index) => (
    <li className="learning-card" key={index}>
      <div className="card-top"><Bone w={6.5} h={1.6} round /></div>
      <Line as="h4" w={13} /><Line w={7} />
      <ul className="card-facts">{times(4, (fact) => <Line as="li" key={fact} w={[11, 14, 8, 9][fact]} />)}</ul>
      <div className="form-actions"><Button h={2.75} /></div>
    </li>
  ))}</ul>
);
const Row = ({ index }: { index: number }) => (
  <li><div className="link-row"><Icon /><span className="row-text"><Line as="span" w={[8, 6, 9][index % 3]} /><Line as="small" w={[11, 13, 10][index % 3]} /></span></div></li>
);
const Rows = ({ count }: { count: number }) => <ul className="link-list">{times(count, (index) => <Row key={index} index={index} />)}</ul>;
const Groups = ({ count }: { count: number }) => (
  <ul className="group-list">{times(count, (index) => <li key={index}><div className="link-row"><Icon /><span className="group-name"><Line as="span" w={[7, 5, 8][index % 3]} /><Line as="small" w={[3, 4, 2.5][index % 3]} /></span></div></li>)}</ul>
);
const Person = ({ index }: { index: number }) => <div className="person"><Face /><div><Line w={[8, 10, 7][index % 3]} /><Line as="small" w={6} /></div></div>;
const Totals = ({ count, mine }: { count: number; mine?: boolean }) => (
  <dl className={mine ? "team-totals mine-totals" : "team-totals"}>{times(count, (index) => <div key={index}><Line as="dt" w={4} /><Line as="dd" w={2.5} /></div>)}</dl>
);
const Results = ({ count, facts = 1 }: { count: number; facts?: number }) => (
  <ol>{times(count, (index) => (
    <li key={index}><Bone w={2.25} h={2.25} round /><Face /><bdi><Line w={[8, 6, 7][index % 3]} />{times(facts, (fact) => <Line as="small" key={fact} w={fact ? 7 : 9} />)}</bdi><Line as="strong" w={2.5} /></li>
  ))}</ol>
);
const Programme = ({ count }: { count: number }) => (
  <ol className="programme-items">{times(count, (index) => <li key={index}><div className="programme-time"><Line as="span" w={3.5} /></div><div><Line as="strong" w={[8, 6, 7][index % 3]} /><Line w={5} /></div></li>)}</ol>
);
const Answers = () => <ul className="answer-grid">{times(4, (index) => <li key={index}><Bone h={4} className="bone-button" /></li>)}</ul>;
// Menu items before the person's roles are known, and in the skeleton of the whole app.
export const NavBones = () => <>{times(7, (index) => <span className="nav-wait" aria-hidden="true" key={index}><Bone w={2.5} h={2.25} className="nav-wait-icon" /><i className="bone bone-line" /></span>)}</>;

const shapes = {
  library: (rows: number) => <Library count={rows} />,
  // For someone who is in the middle of a book.
  libraryStarted: (rows: number) => <Library count={rows} started />,
  quizzes: (rows: number) => <div className="quiz-group"><Line as="h3" w={8} /><QuizCards count={rows} /></div>,
  shelf: (rows: number) => (
    <section className="shelf"><header><Line as="h2" w={9} /></header><ul>{times(rows, (index) => <Book key={index} index={index} />)}</ul></section>
  ),
  rows: (rows: number) => <Rows count={rows} />,
  people: (rows: number) => (
    <ul className="staff-list">{times(rows, (index) => <li key={index}><Person index={index} /><div className="roster-actions form-actions"><Button w={6} /><Button w={9} /></div><More w={11} /></li>)}</ul>
  ),
  studio: (rows: number) => (
    <>
      <Bone w={9} h={3} className="bone-button studio-create" />
      <ul className="staff-list">{times(rows, (index) => <li key={index}><Icon /><div><Line w={[13, 10, 11][index % 3]} /><Line as="small" w={14} /></div><div className="form-actions"><Button w={6} /><Button w={8} /></div></li>)}</ul>
    </>
  ),
  attendance: (rows: number) => (
    <>
      <div className="attendance-help"><Line w={18} /><Line w={13} /></div>
      <dl className="roster-counts">{times(3, (index) => <div key={index}><Line as="dt" w={4} /><Line as="dd" w={2} /></div>)}</dl>
      <div className="roster-tools"><Bone h="48px" className="bone-button" /><Button w={11} /></div>
      <ul className="attendance-list">{times(rows, (index) => <li className="attendance-row" key={index}><Person index={index} /><div className="attendance-choices">{times(3, (choice) => <Bone key={choice} h="48px" className="bone-button" />)}</div></li>)}</ul>
    </>
  ),
  tap: (rows: number) => (
    <>
      <div className="attendance-help"><Line w={18} /><Line w={16} /></div>
      <dl className="roster-counts">{times(2, (index) => <div key={index}><Line as="dt" w={4} /><Line as="dd" w={2} /></div>)}</dl>
      <div className="roster-tools"><Bone h="48px" className="bone-button" /></div>
      <ul className="attendance-list">{times(rows, (index) => <li className="attendance-row" key={index}><Person index={index} /><Bone w="" h="48px" className="bone-button tap-select" /></li>)}</ul>
    </>
  ),
  // On a phone the list is folded. "rows" is 0 in the evening, when no time is next.
  sun: (rows: number) => <>{rows > 0 && <Bone h={3.2} className="bone-button" />}<More w={9} /></>,
  sunOpen: (rows: number) => (
    <div className="sun-all">
      <More w={9} />
      <ol className="sun-times">{times(7, (index) => <li key={index}><span><i className="bone bone-line" style={{ width: "4.5rem" }} />{index < rows && <small><i className="bone bone-line" style={{ width: "2.5rem" }} /></small>}</span><Line as="strong" w={4} /></li>)}</ol>
      <div className="form-actions"><Button w={9} /><Button w={9} /><Button w={10} /></div>
      <p className="group-note"><Line as="span" w={22} /></p>
    </div>
  ),
  signin: () => <><Bone h={3.5} className="bone-button" /><Line w={15} /><Field /><Button w="100%" h={3} /></>,
  family: () => (
    <div className="family"><div className="family-grid">
      <section className="family-card"><header><Face /><div><Line as="h2" w={9} /><Line w={7} /></div></header><Line w={12} /><Line w={14} /></section>
      {times(2, (index) => <section className="family-card" key={index}><header><Icon /><Line as="h3" w={7} /></header><Line w={13} /><Bone h={index ? 14 : 4} className="bone-tile" /></section>)}
    </div></div>
  ),
  team: (rows: number) => <><Totals count={4} /><ul className="staff-list">{times(rows, (index) => <li key={index}><Person index={index} /><Chips count={2} /></li>)}</ul></>,
  form: (rows: number) => <div className="bone-form">{times(rows, (index) => <Field key={index} />)}<Button w={9} /></div>,
  setup: () => (
    <div className="setup">{[2, 3].map((count, part) => (
      <section key={part}><Line as="h3" w={9} /><Line w={16} /><ul className="setup-list">{times(count, (index) => <li key={index}><div className="setup-row"><span className="row-text"><Line as="span" w={[6, 8, 5][index % 3]} /></span><Bone w="44px" h="44px" round /></div></li>)}</ul><Button w={9} /></section>
    ))}</div>
  ),
  activity: (rows: number) => (
    <ul className="activity-list">{times(rows, (index) => <li key={index}><Face /><div><Line w={[14, 11, 13][index % 3]} /><Line as="small" w={6} /></div></li>)}</ul>
  ),
  page: () => (
    <>
      <div className="reader-area"><div className="bone-page">{times(12, (index) => <i className="bone bone-line" key={index} style={{ width: index % 4 === 3 ? "55%" : "100%" }} />)}</div></div>
      <div className="reader-bar"><Bone w="100%" h={0.5} round /></div>
    </>
  ),
  question: () => (
    <div className="live-stage"><div className="question-card">
      <Bone w="" h="" round className="question-clock" />
      <div className="question-top"><Line w={6} /></div>
      <div className="question-prompt"><Line w={16} /><Line w={11} /></div>
      <Answers />
    </div></div>
  ),
  practice: () => <section className="practice"><Bone h={0.5} round /><Line w={7} /><Line as="h3" w={15} /><Answers /></section>,
  review: (rows: number) => (
    <>
      <div className="live-lobby"><Bone w={6} h={6} round /><Line as="h2" w={7} /><Line w={12} /></div>
      <ol className="review-list">{times(rows, (index) => <li key={index}><Line w={14} /><Line w={9} /></li>)}</ol>
    </>
  ),
  results: (rows: number) => <Results count={rows} />,
  mine: (rows: number) => <><Totals count={3} mine />{rows > 0 && <QuizCards count={rows} />}</>,
  board: (rows: number) => (
    <>
      <ol className="podium">{times(3, (index) => <li key={index}><Face /><Line as="strong" w={4} /><Line as="small" w={3} /><Bone h="" className="podium-step" /></li>)}</ol>
      <div className="standings"><Results count={rows} facts={2} /></div>
    </>
  ),
  lobby: () => <div className="live-lobby"><Bone w={7} h={7} round /><Line as="h2" w={9} /><Line w={13} /><Button w={10} /></div>,
  recap: (rows: number) => <section className="live-recap"><Line as="h3" w={9} /><ol className="recap-list">{times(rows, (index) => <li key={index}><Bone h={5} className="bone-button" /></li>)}</ol></section>,
  notices: (rows: number) => (
    <ul className="notice-cards">{times(rows, (index) => <li className="notice-card" key={index}><Icon /><div><Line as="small" w={5} /><Line as="h3" w={10} /><Line w={14} /><Line as="small" w={6} /></div></li>)}</ul>
  ),
  profile: () => (
    <>
      <ul className="profile-tiles">{times(2, (index) => <li key={index}><Bone h="5rem" className="bone-tile" /></li>)}</ul>
      <div className="profile-layout">
        <div className="profile-lists">
          <section><Line as="h2" w={6} /><Groups count={1} /></section>
          <section><Line as="h2" w={5} /><Groups count={8} /></section>
          <Groups count={1} />
          <section><Line as="h2" w={8} /><Groups count={3} /></section>
        </div>
        <section className="group-pane"><Line as="h3" w={9} /><Rows count={5} /></section>
      </div>
    </>
  ),
  programme: (rows: number) => <><Chips count={3} /><Programme count={rows} /></>,
  programmeDay: (rows: number) => <Programme count={rows} />,
  shivir: (rows: number) => (
    <div className="shivir-home">
      <ul className="shivir-cards"><li className="shivir-card"><Bone w={5} h={1.6} round /><Line as="h2" w={11} /><Line w={9} /><Line w={12} /><ul className="role-chips">{times(3, (index) => <Line as="li" key={index} w={4} />)}</ul></li></ul>
      <section className="programme"><header><Line as="h2" w={8} /></header><Programme count={3} /></section>
      <Rows count={rows} />
    </div>
  ),
  dashboard: () => (
    <div className="dashboard">
      <div className="dash-grid" data-part="now">
        <section className="dash-card" data-tone="staff" data-wide><div><header><Icon /><Line as="h3" w={4} /></header><div className="dash-headline"><Line w={15} /></div><Line w={12} /><Bone h={1.1} round /></div><div><Bone h={3.25} className="bone-button" /><Bone h={3.25} className="bone-button" /></div></section>
        <section className="dash-card"><header><Icon /><Line as="h3" w={5} /></header><div className="dash-headline"><Line w={11} /></div><Bone h={3.25} className="bone-button" /></section>
      </div>
      <div className="dash-period"><Line as="h2" w={10} /><Bone h={3.4} className="bone-button" /></div>
      <div className="dash-grid" data-part="trends">{times(3, (index) => <section className="dash-card" key={index}><header><Icon /><Line as="h3" w={6} /></header><div className="dash-headline"><Line w={9} /></div><Line w={13} /><Bone h={8} className="bone-tile" /></section>)}</div>
    </div>
  ),
  help: (rows: number) => (
    <div className="help-center">
      <div className="segmented">{times(4, (index) => <Bone key={index} h="48px" className="bone-button" />)}</div>
      <Bone h="" className="bone-tile help-wait" />
      <ul className="help-topics">{times(rows * 2, (index) => <li key={index}><Bone h={4.75} className="bone-tile" /></li>)}</ul>
    </div>
  ),
  chips: (rows: number) => <><h4><i className="bone bone-line" style={{ width: "9rem" }} /></h4><ul className="topic-chips">{times(rows, (index) => <li key={index}><Bone w={[7, 9, 6, 8][index % 4]} h="44px" round /></li>)}</ul></>,
  chat: () => (
    <div className="companion">
      <div className="companion-top"><Bone w={2.9} h={2.9} round /><div className="companion-title"><Line as="h2" w={7} /></div></div>
      <div className="companion-log"><div className="companion-welcome"><Bone w={10} h={10} round /><Line as="h3" w={12} /><Line w={15} />
        <ul className="starters">{times(4, (index) => <li key={index}><Bone h="48px" className="bone-button" /></li>)}</ul></div></div>
    </div>
  ),
};
export type SkeletonShape = keyof typeof shapes;

// Only for a first load. When something on screen is refreshed, the old content stays until the new content is here.
// Without a label, something else on the page already says that it is loading.
export function Loading({ label, shape = "rows", rows = 3 }: { label?: string; shape?: SkeletonShape; rows?: number }) {
  return (
    <div className="loading" aria-busy="true">
      {label && <span className="sr-only" role="status">{label}</span>}
      <div className="bones" aria-hidden="true">{shapes[shape](rows)}</div>
    </div>
  );
}

// The whole signed-in app, for someone who was signed in last time. It has its own classes,
// because the styles of the real app change the page around it as soon as they match.
// "shown" is for when the person is known to be signed in and only the app's code is still on its way.
export function AppSkeleton({ label, locale, shown }: { label: string; locale: Locale; shown?: boolean }) {
  return (
    <div className="app-skeleton" data-shown={shown} data-tone="home" aria-busy="true">
      <span className="sr-only" role="status">{label}</span>
      <div className="app-skeleton-bar" aria-hidden="true">
        <span className="brand"><span className="brand-mark"><Image src="/brand/emblem.webp" width={336} height={336} alt="" unoptimized loading="eager" /></span><Wordmark locale={locale} /></span>
        <Bone h="44px" round className="app-skeleton-search" /><Bone w="44px" h="44px" round /><Bone w="44px" h="44px" round />
      </div>
      <div className="app-skeleton-nav" aria-hidden="true"><NavBones /></div>
      <div className="app-skeleton-page" aria-hidden="true">
        <div className="app-skeleton-hero"><i className="bone bone-line" /><i className="bone bone-line" /></div>
        <Bone h={3.5} className="bone-tile" />
        <div className="overview-actions"><ul>{times(4, (index) => <li key={index}><i className="bone tile-wait" /></li>)}</ul></div>
        <div className="app-skeleton-cards">{times(2, (index) => <Bone key={index} h={11} className="bone-tile" />)}</div>
      </div>
    </div>
  );
}
