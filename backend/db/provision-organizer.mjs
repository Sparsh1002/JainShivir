import { provisionOrganizer } from "../dist/auth/accounts.js";
import { normalizeAccountName, normalizeEmail } from "../dist/auth/email.js";
import { withDatabase } from "./operations.mjs";

const email = normalizeEmail(process.env.SHIVIR_ORGANIZER_EMAIL ?? "", "email");
const name = normalizeAccountName(process.env.SHIVIR_ORGANIZER_NAME ?? "");
const slug = process.env.SHIVIR_ORGANIZER_SHIVIR?.trim();

if (!email || !name || !slug) {
  console.error("Set SHIVIR_ORGANIZER_EMAIL, SHIVIR_ORGANIZER_NAME, and SHIVIR_ORGANIZER_SHIVIR.");
  process.exitCode = 1;
} else {
  try {
    const provisioned = await withDatabase(async (client) => {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      try {
        const found = await provisionOrganizer(client, email, name, slug);
        await client.query("COMMIT");
        return found;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    });
    if (provisioned) console.log("Organizer membership is ready.");
    else {
      console.error("The specified Shivir does not exist.");
      process.exitCode = 1;
    }
  } catch {
    console.error("Could not provision organizer. Check the database configuration and migrations.");
    process.exitCode = 1;
  }
}
