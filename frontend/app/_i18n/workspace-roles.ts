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
      parent: "Parent",
      shivir_admin: "Shivir manager",
      quiz_admin: "Quiz admin",
      library_admin: "Library admin",
      central_admin: "Central manager",
      staff_management: "Staff management",
      member: "Member",
    },
  },
  hi: {
    label: "आपकी ज़िम्मेदारियाँ",
    unavailable: "आपकी शिविर की अनुमतियाँ नहीं मिल पाईं।",
    roles: {
      parent: "अभिभावक",
      shivir_admin: "शिविर प्रबंधक",
      quiz_admin: "प्रश्नोत्तरी व्यवस्थापक",
      library_admin: "पुस्तकालय व्यवस्थापक",
      central_admin: "केंद्रीय प्रबंधक",
      staff_management: "कार्यकर्ता प्रबंधन",
      member: "सदस्य",
    },
  },
  hinglish: {
    label: "Aapka access",
    unavailable: "Shivir access load nahi hua.",
    roles: {
      parent: "Parent",
      shivir_admin: "Shivir manager",
      quiz_admin: "Quiz admin",
      library_admin: "Library admin",
      central_admin: "Central manager",
      staff_management: "Staff management",
      member: "Member",
    },
  },
};
