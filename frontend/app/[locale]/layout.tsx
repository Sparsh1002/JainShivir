import type { ReactNode } from "react";
import { SiteDocument, siteMetadata, siteViewport } from "../_components/site-document";
import { languageOrder } from "../_i18n/messages";
import { getRouteLocale, type LocaleRouteProps } from "./route-locale";

export const dynamicParams = false;
export const viewport = siteViewport;

export function generateStaticParams() {
  return languageOrder.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LocaleRouteProps) {
  return siteMetadata(await getRouteLocale(params));
}

export default async function LocalizedLayout({ children, params }: LocaleRouteProps & { children: ReactNode }) {
  return <SiteDocument locale={await getRouteLocale(params)}>{children}</SiteDocument>;
}
