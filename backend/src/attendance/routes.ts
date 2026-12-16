import type { FastifyPluginAsync } from "fastify";
import { registerDailyRosterRoutes } from "../daily-roster/routes.js";
import type { Attendance } from "./service.js";

export const attendanceRoutes: FastifyPluginAsync<{ attendance: Attendance }> = async (app, { attendance }) => {
  registerDailyRosterRoutes(app, {
    path: "/shivirs/:shivirId/attendance/:eventDate",
    roster: attendance,
    statusSchema: { enum: ["present", "absent", null] },
    conflictCode: "attendance_conflict",
  });
};
