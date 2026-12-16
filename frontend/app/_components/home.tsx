import { attendanceMessages } from "../_i18n/attendance-messages";
import { authMessages } from "../_i18n/auth-messages";
import { interfaceMessages } from "../_i18n/interface-messages";
import { messages, type Locale } from "../_i18n/messages";
import { parentHistoryMessages } from "../_i18n/parent-history-messages";
import { parentLinkMessages } from "../_i18n/parent-link-messages";
import { phoneMessages } from "../_i18n/phone-messages";
import { registrationMessages } from "../_i18n/registration-messages";
import { staffRoleMessages } from "../_i18n/staff-role-messages";
import { tapMessages } from "../_i18n/tap-messages";
import { workspaceRoleMessages } from "../_i18n/workspace-roles";
import { SignIn } from "./sign-in";
import { WelcomePanel } from "./welcome-panel";

export function Home({ locale }: { locale: Locale }) {
  const copy = messages[locale];
  const interfaceCopy = interfaceMessages[locale].home;

  return (
    <div className="page-stack">
      <SignIn copy={authMessages[locale]} phoneCopy={phoneMessages[locale]} registration={registrationMessages[locale]}
        invitation={parentLinkMessages[locale]} parentHistory={parentHistoryMessages[locale]} staffAccess={staffRoleMessages[locale]}
        attendance={attendanceMessages[locale]} tap={tapMessages(locale)}
        locale={locale} workspaceTitle={interfaceCopy.workspace} roleCopy={workspaceRoleMessages[locale]}
        welcome={<WelcomePanel greeting={copy.greeting} headline={interfaceCopy.headline} intro={interfaceCopy.intro} />} />
    </div>
  );
}
