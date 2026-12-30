import { PolicyPage, policyMetadata } from "../../_components/policy-page";

export const metadata = policyMetadata("hi", "privacy");

export default function HindiPrivacyPage() {
  return <PolicyPage locale="hi" page="privacy" />;
}
