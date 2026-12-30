import { PolicyPage, policyMetadata } from "../../_components/policy-page";
import { getRouteLocale, type LocaleRouteProps } from "../route-locale";

export async function generateMetadata({ params }: LocaleRouteProps) {
  return policyMetadata(await getRouteLocale(params), "delete-account");
}

export default async function LocalizedDeleteAccountPage({ params }: LocaleRouteProps) {
  return <PolicyPage locale={await getRouteLocale(params)} page="delete-account" />;
}
