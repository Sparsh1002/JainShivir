import { notFound } from "next/navigation";
import { translatedLocales } from "../_i18n/messages";

export type LocaleRouteProps = { params: Promise<{ locale: string }> };

export async function getRouteLocale(params: LocaleRouteProps["params"]) {
  const { locale } = await params;
  const supported = translatedLocales.find((value) => value === locale);
  if (!supported) notFound();
  return supported;
}
