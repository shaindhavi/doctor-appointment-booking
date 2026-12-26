import "dotenv/config";
import crypto from "node:crypto";
import { initDb, closeDb } from "./db.js";
import { seedDatabase } from "./seed.js";
import { createApp } from "./app.js";

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
  console.warn(
    "[Server] Warning: JWT_SECRET not set in .env; using an ephemeral secret for this session."
  );
}

initDb();
seedDatabase();

const port = Number(process.env.PORT || 5000);
const app = createApp();

const server = app.listen(port, () => {
  console.log(`[Server] Clinic API running on http://localhost:${port}`);
});

function shutdown() {
  server.close(() => {
    closeDb();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
