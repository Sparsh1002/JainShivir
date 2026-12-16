import type { ReactNode } from "react";
import { SiteDocument, siteMetadata } from "../_components/site-document";

export const metadata = siteMetadata("en");

export default function EnglishLayout({ children }: { children: ReactNode }) {
  return <SiteDocument locale="en">{children}</SiteDocument>;
}
