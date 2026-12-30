"use client";

import { Suspense, useState } from "react";
import dynamic from "next/dynamic";
import { connectionMessages } from "../_i18n/connection-messages";
import { experienceMessages } from "../_i18n/experience-messages";
import { extraMessages } from "../_i18n/extra-messages";
import { learningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { offlineMessages } from "../_i18n/offline-messages";
import { shellMessages } from "../_i18n/shell-messages";
import { signInMessages } from "../_i18n/sign-in-messages";
import { viewerMessages } from "../_i18n/viewer-messages";
import { Downloads } from "./downloads";
import { Icon } from "./icon";
import { Jaap } from "./jaap";
import type { Item } from "./library";
import { useNet } from "./net";
import type { Remembered } from "./offline-books";
import { offlineDays } from "./offline-rules";
import { Loading } from "./placeholders";
import { Reader } from "./reader";
import { fill } from "./resource";
import { SamayikTimer } from "./samayik-timer";
import { Sheet } from "./sheet";

const HelpCenter = dynamic(() => import("./help-center").then((file) => file.HelpCenter));
// Nobody is signed in here, so nothing of any account is shown and nothing is added to one.
const guest = "guest";
const look = { person: "man" as const };

// The app when nobody can be signed in: no internet, and the login has ended or never began on this phone.
// Downloads open for the days in offline-rules.ts. Everything else here works without any account.
export function OfflineShelf({ locale, reader, before, onRetry }: { locale: Locale; reader: Remembered | null; before: boolean; onRetry: () => void }) {
  const text = offlineMessages[locale].offline;
  const learning = learningMessages[locale];
  const shell = shellMessages[locale];
  const net = useNet();
  const trouble = connectionMessages[locale].trouble[net === "online" ? "slow" : net];
  const help = signInMessages[locale].open;
  const [reading, setReading] = useState<Item | null>(null);
  const [helping, setHelping] = useState(false);
  return (
    <section className="offline-shelf" data-tone="library" aria-labelledby="offline-heading">
      <header><span className="feature-icon"><Icon name={net === "server" ? "cloud" : "offline"} /></span>
        <div><h1 id="offline-heading">{text.heading}</h1><p>{trouble.title}{locale === "hi" ? "।" : "."} {trouble.body}</p></div>
        <button type="button" onClick={onRetry}><Icon name="turn" />{text.retry}</button></header>
      <p>{reader ? `${text.known} ${fill(text.days, { days: reader.daysLeft })}` : before ? fill(text.expired, { days: offlineDays }) : text.nobody}</p>
      {reader && <section aria-labelledby="offline-downloads"><h2 id="offline-downloads">{offlineMessages[locale].storage.heading}</h2><Downloads locale={locale} accountId={reader.id} onOpen={setReading} /></section>}
      <section className="offline-more" aria-labelledby="offline-more"><h2 id="offline-more">{text.more}</h2>
        <p className="role-hint">{text.guest}</p>
        <div><SamayikTimer copy={experienceMessages[locale].samayik} text={shell.samayik} close={shell.close} look={look} accountId={guest} />
          <Jaap copy={extraMessages[locale].jaap} close={shell.close} back={shell.samayik.back} look={look} accountId={guest} active /></div>
        <button type="button" className="secondary" onClick={() => setHelping(true)}><Icon name="help" />{help}</button>
      </section>
      {reading && reader && <Reader item={reading} locale={locale} accountId={reader.id} text={viewerMessages[locale]} close={learning.back} onClose={() => setReading(null)} />}
      {helping && <Sheet title={help} close={shell.close} onClose={() => setHelping(false)}><Suspense fallback={<Loading label={learning.loading} shape="help" />}><HelpCenter locale={locale} /></Suspense></Sheet>}
    </section>
  );
}
