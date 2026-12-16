import type { Locale } from "./messages";

const en = {
  label: "Parent’s mobile number (optional)",
  hint: "Confirm this is the parent’s number. Verifying it gives read-only access to this child.",
  edit: "Edit parent number",
  remove: "Remove phone access",
  confirm: "I checked this number directly with the parent.",
  invalid: "Enter a valid parent mobile number.",
  updated: "Parent phone access updated.",
};

export const guardianPhoneMessages: Record<Locale, typeof en> = {
  en,
  hi: {
    label: "अभिभावक का मोबाइल नंबर (वैकल्पिक)",
    hint: "पक्का करें कि यह अभिभावक का नंबर है। नंबर सत्यापित करने पर वे इस बच्चे का रिकॉर्ड देख सकते हैं।",
    edit: "अभिभावक का नंबर बदलें",
    remove: "फ़ोन से मिली अनुमति हटाएँ",
    confirm: "मैंने अभिभावक से सीधे इस नंबर की पुष्टि की है।",
    invalid: "अभिभावक का सही मोबाइल नंबर दर्ज करें।",
    updated: "अभिभावक की फ़ोन अनुमति बदल दी गई।",
  },
  hinglish: {
    label: "Parent ka mobile number (optional)",
    hint: "Confirm karein ki yeh parent ka number hai. Number verify karne par parent bachche ka record dekh sakta hai.",
    edit: "Parent ka number badlein",
    remove: "Phone access hataayein",
    confirm: "Maine parent se seedhe number confirm kiya hai.",
    invalid: "Parent ka valid mobile number daalein.",
    updated: "Parent ka phone access update ho gaya.",
  },
};
