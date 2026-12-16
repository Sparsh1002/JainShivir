import type { Pool } from "pg";
import { createDailyRoster } from "../daily-roster/service.js";

type AttendanceStatus = "present" | "absent" | null;

export function createAttendance(database: Pool) {
  return createDailyRoster<AttendanceStatus>(database, "attendance");
}

export type Attendance = ReturnType<typeof createAttendance>;
