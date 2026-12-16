import { provisionSuperAdmin } from "../dist/auth/accounts.js";
import { normalizeEmail } from "../dist/auth/email.js";
import { withDatabase } from "./operations.mjs";

const mode = process.env.SHIVIR_AUTH_MODE === "local" ? "local" : "email";
const email = normalizeEmail(process.env.SHIVIR_SUPER_ADMIN_EMAIL ?? "", mode);

if (!email) {
  console.error("Set SHIVIR_SUPER_ADMIN_EMAIL to a verified account.");
  process.exitCode = 1;
} else {
  try {
    const found = await withDatabase((client) => provisionSuperAdmin(client, email));
    if (found) console.log("Super admin access is ready.");
    else {
      console.error("That account does not exist or has not verified its email.");
      process.exitCode = 1;
    }
  } catch {
    console.error("Could not provision super admin. Check the database configuration and migrations.");
    process.exitCode = 1;
  }
}
