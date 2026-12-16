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
      staff_management: "Staff management",
      member: "Member",
    },
  },
  hi: {
    label: "आपकी भूमिकाएँ",
    unavailable: "आपकी शिविर की अनुमतियाँ लोड नहीं हुईं।",
    roles: {
      organizer: "आयोजक",
      parent: "अभिभावक",
      shivir_admin: "शिविर व्यवस्थापक",
      staff_management: "स्टाफ़ प्रबंधन",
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
      staff_management: "Staff management",
      member: "Member",
    },
  },
};
