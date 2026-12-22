import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { MongoClient } from "mongodb";

const { ATLAS_HOST: host, ATLAS_USER: user, ATLAS_PASS: password } = process.env;
if (!host || !user || !password) {
  console.error("Enter the cluster address, a username and a password. Nothing was changed.");
  process.exit(1);
}
// Encoding lets the password contain symbols such as @ or #.
const uri = `mongodb+srv://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}/?retryWrites=true&w=majority`;

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 12000 });
try {
  await client.connect();
  // Reading the app's own collection checks both the login and its permissions.
  await client.db("opportunity_finder").collection("users").findOne({}, { projection: { _id: 1 } });
  // Only the database line changes, so other settings such as GROQ_API_KEY stay.
  const saved = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
  const others = saved.split("\n").filter((line) => line.trim() && !line.startsWith("MONGODB_URI="));
  writeFileSync(".env.local", [...others, `MONGODB_URI=${uri}`, ""].join("\n"), { mode: 0o600 });
  console.log("Connected. The site will use Atlas after you restart it.");
} catch (error) {
  const wrongLogin = error?.code === 8000 || error?.code === 18 || /auth/i.test(error?.message ?? "");
  console.error(
    wrongLogin
      ? "Atlas refused the login. Check the username and password under Database Access."
      : "Couldn't reach Atlas. Add your current IP address under Network Access, wait a minute, then try again.",
  );
  console.error("Nothing was changed.");
  process.exitCode = 1;
} finally {
  await client.close();
}
