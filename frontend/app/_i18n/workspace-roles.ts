import type { WorkspaceRole } from "../_components/workspace-access";
import type { Locale } from "./messages";

export type WorkspaceRoleMessages = {
  label: string;
  unavailable: string;
  roles: Record<WorkspaceRole, string>;
};

export const workspaceRoleMessages: Record<Locale, WorkspaceRoleMessages> = {
  en: {
    label: "Your access",
    unavailable: "Could not load your Shivir access.",
    roles: {
      organizer: "Organizer",
      parent: "Parent",
      shivir_admin: "Shivir admin",
      quiz_admin: "Quiz admin",
      live_host: "Live quiz host",
      staff_management: "Staff management",
      member: "Member",
    },
  },
  hi: {
    label: "आपकी ज़िम्मेदारियाँ",
    unavailable: "आपकी शिविर की अनुमतियाँ नहीं मिल पाईं।",
    roles: {
      organizer: "आयोजक",
      parent: "अभिभावक",
      shivir_admin: "शिविर व्यवस्थापक",
      quiz_admin: "प्रश्नोत्तरी व्यवस्थापक",
      live_host: "लाइव प्रश्नोत्तरी संचालक",
      staff_management: "कार्यकर्ता प्रबंधन",
      member: "सदस्य",
    },
  },
  hinglish: {
    label: "Aapka access",
    unavailable: "Shivir access load nahi hua.",
    roles: {
      organizer: "Organizer",
      parent: "Parent",
      shivir_admin: "Shivir admin",
      quiz_admin: "Quiz admin",
      live_host: "Live quiz host",
      staff_management: "Staff management",
      member: "Member",
    },
  },
};
