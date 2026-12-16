import { Home } from "../_components/home";
import { getRouteLocale, type LocaleRouteProps } from "./route-locale";

export default async function LocalizedHomePage({ params }: LocaleRouteProps) {
  return <Home locale={await getRouteLocale(params)} />;
}
