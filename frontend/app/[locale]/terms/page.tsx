import { PolicyPage, policyMetadata } from "../../_components/policy-page";
import { getRouteLocale, type LocaleRouteProps } from "../route-locale";

export async function generateMetadata({ params }: LocaleRouteProps) {
  return policyMetadata(await getRouteLocale(params), "terms");
}

export default async function LocalizedTermsPage({ params }: LocaleRouteProps) {
  return <PolicyPage locale={await getRouteLocale(params)} page="terms" />;
}
