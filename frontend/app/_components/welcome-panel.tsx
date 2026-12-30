import Image from "next/image";
import { Sadhak, type Look } from "./sadhak";

const family: Look[] = [{ person: "elder", glasses: true }, { person: "man" }, { person: "girl" }, { person: "woman" }, { person: "boy" }];

export function WelcomePanel({ greeting, headline, intro }: {
  greeting: string; headline: string; intro: string;
}) {
  return (
    <aside className="welcome">
      <Image src="/brand/logo-full.png" alt="" width={448} height={448} unoptimized />
      <div className="welcome-copy">
        <p className="welcome-greeting">{greeting}</p>
        <p className="welcome-headline">{headline}</p>
        <p className="welcome-intro">{intro}</p>
      </div>
      <div className="welcome-family" aria-hidden="true">{family.map((look) => <Sadhak look={look} pose="vandan" key={look.person} />)}</div>
    </aside>
  );
}
