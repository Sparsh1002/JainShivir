import type { Locale } from "../_i18n/messages";
import type { Group } from "./group-choice";

export type AttendanceStatus = string | null;
export type AttendanceMark = { childId: string; status: AttendanceStatus; revision: number };
// The server sets sameName only for children who share a name in this Shivir.
export type SameName = { number: number; total: number; phoneEnd: string | null };
type AttendanceRow = AttendanceMark & { displayName: string; sameName?: SameName | null };
type CatalogOption = { code: string; labels: Record<Locale, string>; hidden?: boolean };
export type AttendancePage = { children: AttendanceRow[]; nextOffset: number | null; catalog?: CatalogOption[]; groups?: Group[] };
type AttendanceFeedback = "saved" | "reviewed" | "saveFailed" | "sessionEnded" | "rosterChanged";
type LoadError = "loadFailed" | "sessionEnded" | "noAccess";

type AttendanceState = {
  page: AttendancePage | null;
  loadError: LoadError | null;
  draft: Record<string, AttendanceStatus>;
  saving: boolean;
  conflicts: AttendanceMark[];
  feedback: AttendanceFeedback | null;
};

type Action =
  | { type: "reset" }
  | { type: "loaded"; page: AttendancePage }
  | { type: "loadFailed"; error: LoadError }
  | { type: "choose"; childId: string; status: AttendanceStatus }
  | { type: "saving" }
  | { type: "saved"; marks: AttendanceMark[] }
  | { type: "saveFailed"; error: "saveFailed" | "sessionEnded" | "rosterChanged" }
  | { type: "conflict"; conflicts: AttendanceMark[] }
  | { type: "review" };

export const initialAttendanceState: AttendanceState = {
  page: null, loadError: null, draft: {}, saving: false, conflicts: [], feedback: null,
};

export function selectedStatus(state: AttendanceState, row: AttendanceRow) {
  return Object.hasOwn(state.draft, row.childId) ? state.draft[row.childId] : row.status;
}

export function attendanceBatch(state: AttendanceState) {
  return (state.page?.children ?? []).flatMap((row) => {
    const status = selectedStatus(state, row);
    return status === row.status ? [] : [{ childId: row.childId, status, expectedRevision: row.revision }];
  });
}

export function confirmsAttendanceBatch(batch: ReturnType<typeof attendanceBatch>, marks: unknown): marks is AttendanceMark[] {
  if (!Array.isArray(marks) || marks.length !== batch.length) return false;
  const expected = new Map(batch.map((mark) => [mark.childId, mark]));
  for (const mark of marks) {
    const sent = expected.get(mark?.childId);
    if (!sent || mark.status !== sent.status ||
      !Number.isInteger(mark.revision) || mark.revision <= sent.expectedRevision) return false;
    expected.delete(mark.childId);
  }
  return true;
}

// A hidden Tap entry is offered only to a child who already has it.
export const tapChoices = (catalog: CatalogOption[], row: AttendanceRow) => catalog.filter(({ code, hidden }) => !hidden || code === row.status);

export function attendanceDraftLocked(state: AttendanceState) {
  return state.saving || state.conflicts.length > 0 ||
    state.feedback === "saveFailed" || state.feedback === "sessionEnded" || state.feedback === "rosterChanged";
}

function applyMarks(page: AttendancePage | null, marks: AttendanceMark[]) {
  if (!page) return null;
  const updated = new Map(marks.map((mark) => [mark.childId, mark]));
  return {
    ...page,
    children: page.children.map((row) => {
      const mark = updated.get(row.childId);
      return mark ? { ...row, status: mark.status, revision: mark.revision } : row;
    }),
  };
}

export function attendanceReducer(state: AttendanceState, action: Action): AttendanceState {
  switch (action.type) {
    case "reset": return initialAttendanceState;
    case "loaded": return { ...state, page: action.page, loadError: null };
    case "loadFailed": return { ...state, page: null, loadError: action.error };
    case "choose": {
      if (attendanceDraftLocked(state)) return state;
      const row = state.page?.children.find(({ childId }) => childId === action.childId);
      if (!row) return state;
      const draft = { ...state.draft };
      if (action.status === row.status) delete draft[row.childId];
      else draft[row.childId] = action.status;
      return { ...state, draft, feedback: null };
    }
    case "saving": return { ...state, saving: true, feedback: null };
    case "saved":
      return { ...state, page: applyMarks(state.page, action.marks), saving: false, draft: {}, feedback: "saved" };
    case "saveFailed": return { ...state, saving: false, feedback: action.error };
    case "conflict": return { ...state, saving: false, conflicts: action.conflicts };
    case "review": {
      const draft = { ...state.draft };
      for (const { childId, status } of state.conflicts) {
        if (Object.hasOwn(draft, childId) && draft[childId] === status) delete draft[childId];
      }
      return {
        ...state, page: applyMarks(state.page, state.conflicts), draft, conflicts: [], feedback: "reviewed",
      };
    }
  }
}

const shivirDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function shivirToday(now = new Date()) {
  const parts = shivirDateFormat.formatToParts(now);
  return ["year", "month", "day"].map((unit) => parts.find(({ type }) => type === unit)?.value).join("-");
}

export function isEventDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
