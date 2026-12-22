/** Connects to the database when the server starts, so the first login is not slow. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getCollections, isDatabaseConfigured } = await import("./lib/db");
  // Not awaited: the site should still start if the database is unreachable.
  if (isDatabaseConfigured()) getCollections().catch(() => console.error("Database not reachable yet. It will be tried again at login."));
}
