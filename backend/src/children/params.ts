export type ShivirParams = { shivirId: string };
export type ChildParams = ShivirParams & { childId: string };

export const uuidSchema = {
  type: "string",
  pattern: "^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$",
};

export const shivirParams = { type: "object", required: ["shivirId"], properties: { shivirId: uuidSchema } };
export const childParams = {
  type: "object",
  required: ["shivirId", "childId"],
  properties: { shivirId: uuidSchema, childId: uuidSchema },
};

export const registrationPath = "/shivirs/:shivirId/children";
export const childPath = `${registrationPath}/:childId`;
