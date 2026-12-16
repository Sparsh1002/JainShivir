import { migrate, seed, withDatabase } from "./operations.mjs";

const task = process.argv[2];

try {
  if (task === "migrate") {
    const applied = await withDatabase(migrate);
    console.log(`Applied ${applied.length} migration(s).`);
  } else if (task === "seed") {
    await withDatabase(seed);
    console.log("Loaded synthetic Shivir data.");
  } else {
    throw new Error("Choose migrate or seed.");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Database task failed.");
  process.exitCode = 1;
}
