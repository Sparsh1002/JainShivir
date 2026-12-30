export type ShivirParams = { shivirId: string };
export type ChildParams = ShivirParams & { childId: string };

export const uuidSchema = {
  type: "string",
  pattern: "^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$",
};

// A group's id, or "none" for the children who are in no group.
export const groupFilterSchema = { type: "string", pattern: `^none$|${uuidSchema.pattern}` };
export const inGroup = (parameter: string) => `(${parameter}::text IS NULL OR c.group_id IS NOT DISTINCT FROM NULLIF(${parameter}, 'none')::uuid)`;
// The Shivir's groups for the filter. Empty when it uses none.
export const groupList = (shivir: string) => `(SELECT COALESCE(json_agg(json_build_object('id', id, 'name', name) ORDER BY lower(name), id), '[]'::json)
  FROM child_groups WHERE shivir_id = ${shivir})`;
export type Group = { id: string; name: string };

export const shivirParams = { type: "object", required: ["shivirId"], properties: { shivirId: uuidSchema } };
export const childParams = {
  type: "object",
  required: ["shivirId", "childId"],
  properties: { shivirId: uuidSchema, childId: uuidSchema },
};

export const registrationPath = "/shivirs/:shivirId/children";
export const childPath = `${registrationPath}/:childId`;
