import type { Metadata } from "next";
import { helpMessages } from "../_i18n/help-messages";
import { languageOrder, languages, messages, type Locale } from "../_i18n/messages";
import { deletionText, policyCopy, privacyText } from "../_i18n/privacy-text";
import { termsText } from "../_i18n/terms-text";
import { Icon, type IconName } from "./icon";
import { PolicyArticle, type PolicyName } from "./policy-article";
import { siteMetadata } from "./site-document";

const texts = { privacy: privacyText, terms: termsText, "delete-account": deletionText };
const names = { privacy: "privacy", terms: "terms", "delete-account": "remove" } as const;
const icons: Record<PolicyName, [IconName, string]> = { privacy: ["shield", "shivir"], terms: ["check", "guide"], "delete-account": ["trash", "home"] };

export function policyMetadata(locale: Locale, page: PolicyName): Metadata {
  const { title, intro } = texts[page][locale];
  return { ...siteMetadata(locale), title: `${title} | ${messages[locale].name}`, description: intro };
}

// Opens without signing in, so app stores and people without an account can read it.
export function PolicyPage({ locale, page }: { locale: Locale; page: PolicyName }) {
  const copy = policyCopy[locale];
  const home = languages[locale].href;
  return (
    <div className="policy-page">
      <div className="policy-top">
        <a className="button secondary" href={home}><Icon name="back" />{copy.home}</a>
        <nav aria-label={copy.languages}>
          {languageOrder.map((value) => <a key={value} href={`${languages[value].href}${page}/`} lang={languages[value].tag} aria-current={value === locale ? "page" : undefined}>{languages[value].label}</a>)}
        </nav>
      </div>
      <PolicyArticle locale={locale} page={page} />
      <nav className="policy-more" aria-labelledby="policy-more">
        <h2 id="policy-more">{copy.more}</h2>
        <ul className="link-list">
          {(Object.keys(icons) as PolicyName[]).filter((value) => value !== page).map((value) => (
            <li key={value}><a className="link-row" href={`${home}${value}/`}>
              <span className="feature-icon" data-tone={icons[value][1]}><Icon name={icons[value][0]} /></span><span className="row-text">{helpMessages[locale][names[value]]}</span><Icon name="arrow" />
            </a></li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
