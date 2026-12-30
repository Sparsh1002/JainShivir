import { PolicyPage, policyMetadata } from "../../_components/policy-page";

export const metadata = policyMetadata("hi", "delete-account");

export default function HindiDeleteAccountPage() {
  return <PolicyPage locale="hi" page="delete-account" />;
}
