import Image from "next/image";

export function WelcomePanel({ greeting, headline, intro }: {
  greeting: string; headline: string; intro: string;
}) {
  return (
    <aside className="welcome">
      <div className="welcome-copy">
        <p className="eyebrow"><span aria-hidden="true" />{greeting}</p>
        <p className="welcome-headline">{headline}</p>
        <p className="welcome-intro">{intro}</p>
      </div>
      <div className="welcome-emblem">
        <Image src="/shivir-icon.svg" alt="" width={176} height={176} unoptimized />
      </div>
    </aside>
  );
}
