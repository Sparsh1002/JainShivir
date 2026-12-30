import { PolicyPage, policyMetadata } from "../../_components/policy-page";

export const metadata = policyMetadata("hi", "terms");

export default function HindiTermsPage() {
  return <PolicyPage locale="hi" page="terms" />;
}
