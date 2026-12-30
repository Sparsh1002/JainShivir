import type { ReactNode } from "react";
import { SiteDocument, siteMetadata, siteViewport } from "../_components/site-document";

export const metadata = siteMetadata("hi");
export const viewport = siteViewport;

export default function HindiLayout({ children }: { children: ReactNode }) {
  return <SiteDocument locale="hi">{children}</SiteDocument>;
}
