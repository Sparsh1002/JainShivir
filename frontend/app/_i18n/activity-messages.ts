import type { Locale } from "./messages";

const en = {
  heading: "Activity log", intro: "Who did what, and when. It is kept for a year. It never includes passwords, codes, chat messages, or answers.",
  scope: "Shivir", all: "Everything", none: "Nothing has been recorded yet.", older: "Show older", unknown: "Someone", refresh: "Refresh",
  actions: {
    sign_in: "Signed in", sign_in_failed: "Entered a wrong or expired code", sign_up: "Created an account", sign_out: "Signed out", account_delete: "Deleted an account", sign_out_others: "Signed out other devices", phone_link: "Linked a phone number", contact_change: "Changed a verified email or WhatsApp number",
    child_add: "Registered a child", child_edit: "Changed a child’s details", child_phone: "Changed a parent’s phone number", parent_invite: "Invited a parent", parent_claim: "Linked to a child",
    child_link: "Sees a child through a verified number", child_unlink: "No longer sees a child, because the number changed", child_old_links: "Ended earlier access to a child", child_refuse: "Said “not my child”", shivir_contact: "Changed the contact for parents",
    attendance_save: "Saved attendance", tap_save: "Saved daily Tap", staff_change: "Changed a staff role", shivir_add: "Created a Shivir", shivir_edit: "Changed a Shivir", shivir_archive: "Archived or restored a Shivir",
    library_add: "Added to the library", library_publish: "Published or unpublished a library item", library_remove: "Deleted a library item", library_open: "Opened a library item",
    quiz_add: "Created a quiz", quiz_edit: "Edited a quiz", quiz_status: "Published, unpublished, or cancelled a quiz", quiz_results: "Viewed quiz results", quiz_export: "Exported quiz results",
    quiz_suggest: "Asked for suggested questions", quiz_translate: "Translated a quiz", quiz_register: "Registered for a quiz or cancelled", quiz_start: "Started or continued a quiz",
    live_open: "Opened a live lobby", live_join: "Joined a live quiz", live_remove: "Removed a player", live_control: "Moved a live quiz forward",
    notice_add: "Posted a notice", notice_remove: "Deleted a notice", reminder_change: "Changed a daily reminder", leaderboard_change: "Changed the leaderboard name setting",
    ask: "Asked the AI teacher", practice: "Finished a practice set", profile_edit: "Changed their profile", photo_change: "Changed their photo",
    programme_add: "Added to the programme", programme_edit: "Changed the programme", programme_remove: "Deleted from the programme", programme_copy: "Copied a day’s programme", roster_export: "Downloaded attendance and Tap",
    group_add: "Added a child group", group_edit: "Renamed a child group", group_remove: "Removed a child group", group_assign: "Put children in a group",
    tap_type_add: "Added a Tap entry", tap_type_edit: "Changed a Tap entry", tap_type_remove: "Deleted a Tap entry", absence_notices: "Changed the absence notice setting",
    feedback_status: "Marked feedback as seen or done", feedback_export: "Downloaded feedback",
  },
};

export type ActivityMessages = typeof en;

export const activityMessages: Record<Locale, ActivityMessages> = {
  en,
  hi: {
    heading: "गतिविधि लॉग", intro: "किसने क्या और कब किया। यह एक साल तक रहता है। इसमें पासवर्ड, कोड, चैट या उत्तर कभी नहीं होते।",
    scope: "शिविर", all: "सब कुछ", none: "अभी कुछ दर्ज नहीं हुआ है।", older: "पुराना देखें", unknown: "कोई", refresh: "ताज़ा करें",
    actions: {
      sign_in: "लॉगिन किया", sign_in_failed: "गलत या पुराना कोड डाला", sign_up: "खाता बनाया", sign_out: "लॉगआउट किया", account_delete: "खाता हटाया", sign_out_others: "दूसरे डिवाइस लॉगआउट किए", phone_link: "फ़ोन नंबर जोड़ा", contact_change: "सत्यापित ईमेल या WhatsApp नंबर बदला",
      child_add: "बच्चे का पंजीकरण किया", child_edit: "बच्चे की जानकारी बदली", child_phone: "माता-पिता का फ़ोन नंबर बदला", parent_invite: "माता-पिता को आमंत्रित किया", parent_claim: "बच्चे से जुड़े",
      child_link: "सत्यापित नंबर से बच्चा दिखने लगा", child_unlink: "नंबर बदलने से बच्चा दिखना बंद हुआ", child_old_links: "बच्चे को देखने की पुरानी अनुमति हटाई", child_refuse: "कहा कि “मेरा बच्चा नहीं है”", shivir_contact: "अभिभावकों के लिए संपर्क बदला",
      attendance_save: "उपस्थिति सहेजी", tap_save: "दैनिक तप सहेजा", staff_change: "कार्यकर्ता की ज़िम्मेदारी बदली", shivir_add: "शिविर बनाया", shivir_edit: "शिविर बदला", shivir_archive: "शिविर संग्रह में रखा या वापस लाया",
      library_add: "पुस्तकालय में जोड़ा", library_publish: "पुस्तकालय की सामग्री प्रकाशित की या हटाई", library_remove: "पुस्तकालय की सामग्री मिटाई", library_open: "पुस्तकालय की सामग्री खोली",
      quiz_add: "प्रश्नोत्तरी बनाई", quiz_edit: "प्रश्नोत्तरी बदली", quiz_status: "प्रश्नोत्तरी प्रकाशित, वापस या रद्द की", quiz_results: "प्रश्नोत्तरी के परिणाम देखे", quiz_export: "प्रश्नोत्तरी के परिणाम निकाले",
      quiz_suggest: "प्रश्नों के सुझाव माँगे", quiz_translate: "प्रश्नोत्तरी का अनुवाद किया", quiz_register: "प्रश्नोत्तरी में पंजीकरण किया या हटाया", quiz_start: "प्रश्नोत्तरी शुरू की या जारी रखी",
      live_open: "लाइव प्रतीक्षा कक्ष खोला", live_join: "लाइव प्रश्नोत्तरी में जुड़े", live_remove: "खिलाड़ी को हटाया", live_control: "लाइव प्रश्नोत्तरी आगे बढ़ाई",
      notice_add: "सूचना भेजी", notice_remove: "सूचना मिटाई", reminder_change: "रोज़ का रिमाइंडर बदला", leaderboard_change: "रैंकिंग में नाम की सेटिंग बदली",
      ask: "AI से धर्म का प्रश्न पूछा", practice: "अभ्यास पूरा किया", profile_edit: "अपनी प्रोफ़ाइल बदली", photo_change: "अपनी फ़ोटो बदली",
      programme_add: "कार्यक्रम जोड़ा", programme_edit: "कार्यक्रम बदला", programme_remove: "कार्यक्रम मिटाया", programme_copy: "एक दिन का कार्यक्रम कॉपी किया", roster_export: "उपस्थिति और तप डाउनलोड किया",
      group_add: "बच्चों का समूह जोड़ा", group_edit: "बच्चों के समूह का नाम बदला", group_remove: "बच्चों का समूह हटाया", group_assign: "बच्चों को समूह में रखा",
      tap_type_add: "तप का विकल्प जोड़ा", tap_type_edit: "तप का विकल्प बदला", tap_type_remove: "तप का विकल्प मिटाया", absence_notices: "अनुपस्थिति की सूचना की सेटिंग बदली",
      feedback_status: "सुझाव या समस्या को देखा हुआ या पूरा माना", feedback_export: "सुझाव और समस्याएँ डाउनलोड कीं",
    },
  },
  hinglish: {
    heading: "Activity log", intro: "Kisne kya aur kab kiya. Yeh ek saal tak rehta hai. Ismein password, code, chat ya answers kabhi nahi hote.",
    scope: "Shivir", all: "Sab kuch", none: "Abhi kuch record nahi hua hai.", older: "Purana dekhein", unknown: "Koi", refresh: "Refresh karein",
    actions: {
      sign_in: "Sign in kiya", sign_in_failed: "Galat ya purana code daala", sign_up: "Account banaya", sign_out: "Sign out kiya", account_delete: "Account delete kiya", sign_out_others: "Doosre devices sign out kiye", phone_link: "Phone number joda", contact_change: "Verified email ya WhatsApp number badla",
      child_add: "Bachche ka registration kiya", child_edit: "Bachche ki details badli", child_phone: "Parent ka phone number badla", parent_invite: "Parent ko invite kiya", parent_claim: "Bachche se jude",
      child_link: "Verified number se bachcha dikhne laga", child_unlink: "Number badalne se bachcha dikhna band hua", child_old_links: "Bachche ko dekhne ka purana access hataya", child_refuse: "Kaha ki “mera bachcha nahi hai”", shivir_contact: "Parents ke liye contact badla",
      attendance_save: "Attendance save ki", tap_save: "Daily Tap save kiya", staff_change: "Staff role badla", shivir_add: "Shivir banaya", shivir_edit: "Shivir badla", shivir_archive: "Shivir archive kiya ya wapas laaya",
      library_add: "Library mein joda", library_publish: "Library item publish ya unpublish kiya", library_remove: "Library item delete kiya", library_open: "Library item khola",
      quiz_add: "Quiz banaya", quiz_edit: "Quiz edit kiya", quiz_status: "Quiz publish, unpublish ya cancel kiya", quiz_results: "Quiz results dekhe", quiz_export: "Quiz results export kiye",
      quiz_suggest: "Suggested sawaal maange", quiz_translate: "Quiz translate kiya", quiz_register: "Quiz mein register kiya ya hataya", quiz_start: "Quiz shuru kiya ya jaari rakha",
      live_open: "Live lobby kholi", live_join: "Live quiz mein jude", live_remove: "Player ko hataya", live_control: "Live quiz aage badhaya",
      notice_add: "Notice post kiya", notice_remove: "Notice delete kiya", reminder_change: "Daily reminder badla", leaderboard_change: "Leaderboard mein naam ki setting badli",
      ask: "AI se dharm ka sawaal poocha", practice: "Practice poori ki", profile_edit: "Apni profile badli", photo_change: "Apni photo badli",
      programme_add: "Programme mein joda", programme_edit: "Programme badla", programme_remove: "Programme se delete kiya", programme_copy: "Ek din ka programme copy kiya", roster_export: "Attendance aur Tap download kiya",
      group_add: "Bachchon ka group joda", group_edit: "Bachchon ke group ka naam badla", group_remove: "Bachchon ka group hataya", group_assign: "Bachchon ko group mein rakha",
      tap_type_add: "Tap option joda", tap_type_edit: "Tap option badla", tap_type_remove: "Tap option delete kiya", absence_notices: "Absence notice ki setting badli",
      feedback_status: "Feedback ko dekha hua ya poora maana", feedback_export: "Feedback download kiya",
    },
  },
};
