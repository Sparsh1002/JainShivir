// An absence is shown only after a few minutes, so a mark made by mistake can be corrected first.
const absenceWait = "interval '5 minutes'";

const day = (time: string) => `(${time} AT TIME ZONE 'Asia/Kolkata')::date`;

// One line for each child, day, and linked parent, read from the marks themselves. There is no second copy to keep right:
// a corrected mark changes or withdraws the notice at once, and a parent who loses the link loses the notice.
// Only marks made while the setting is on count, and only for that day or the day before, never for older days filled in later.
// "shown" is also true for a child marked present after an absence that had stood long enough to be seen.
export const absences = `
  SELECT md5(a.child_id::text || to_char(a.event_date, 'YYYY-MM-DD'))::uuid AS id, l.parent_account_id AS account_id,
    c.display_name AS child, a.event_date::text AS date, a.status, a.updated_at AS at, s.name AS shivir,
    CASE a.status WHEN 'absent' THEN a.updated_at <= now() - ${absenceWait} WHEN 'present' THEN EXISTS (
      SELECT 1 FROM attendance_changes b JOIN attendance_changes n USING (shivir_id, event_date, child_id)
      WHERE shivir_id = a.shivir_id AND event_date = a.event_date AND child_id = a.child_id
        AND b.status = 'absent' AND n.revision = b.revision + 1 AND b.changed_at >= s.absence_notices_since
        AND n.changed_at >= b.changed_at + ${absenceWait} AND ${day("n.changed_at")} >= event_date
    ) ELSE false END AS shown
  FROM shivirs s
  JOIN attendance_marks a ON a.shivir_id = s.id
  JOIN children c ON c.shivir_id = a.shivir_id AND c.id = a.child_id
  JOIN effective_parent_child_links l ON l.shivir_id = a.shivir_id AND l.child_id = a.child_id
  WHERE a.updated_at >= s.absence_notices_since
    AND a.event_date BETWEEN ${day("now()")} - 2 AND ${day("now()")}
    AND a.event_date >= ${day("a.updated_at")} - 1`;

type Locale = "en" | "hi" | "hinglish";
const tags: Record<Locale, string> = { en: "en-IN", hi: "hi-IN", hinglish: "en-IN" };
const words: Record<Locale, { title: string; today: string; other: string; changed: string }> = {
  en: {
    title: "Attendance: {name}", today: "Marked absent today. If you did not expect this, please speak to an organizer.",
    other: "Marked absent on {date}. If you did not expect this, please speak to an organizer.", changed: "The attendance has been corrected. Open the app to see it.",
  },
  hi: {
    title: "{name} की उपस्थिति", today: "आज अनुपस्थित दर्ज है। अगर आपको इसका पता नहीं था, तो कृपया आयोजक से बात करें।",
    other: "{date} को अनुपस्थित दर्ज है। अगर आपको इसका पता नहीं था, तो कृपया आयोजक से बात करें।", changed: "उपस्थिति सुधारी गई है। ऐप खोलकर देखें।",
  },
  hinglish: {
    title: "{name} ki attendance", today: "Aaj absent mark hai. Agar aapko iska pata nahi tha, to please organizer se baat karein.",
    other: "{date} ko absent mark hai. Agar aapko iska pata nahi tha, to please organizer se baat karein.", changed: "Attendance theek ki gayi hai. App kholkar dekhein.",
  },
};

// The correction never says "present": the mark can change again, and only one correction is sent.
export function absencePush(locale: string, child: string, date: string, corrected: boolean) {
  const language = locale as Locale;
  const text = words[language];
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const shown = new Intl.DateTimeFormat(tags[language], { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(date));
  return { title: text.title.replace("{name}", () => child), body: corrected ? text.changed : date === today ? text.today : text.other.replace("{date}", shown) };
}
