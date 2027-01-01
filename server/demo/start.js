import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { startWebsite } from "../../frontend/demo.mjs";

// Never import index.js or dotenv. The sample data lives in its own temporary database and directory.
const root = await mkdtemp(join(tmpdir(), "tuition-demo-"));
// Keep the sample login and notes on a different origin from the regular Vite site.
const port = Number(process.env.DEMO_PORT || 5174);
process.env.TUITION_DEMO_ROOT = root;
process.env.CLIENT_URL = `http://localhost:${port}`;
process.env.JWT_SECRET = randomBytes(32).toString("hex");
process.env.Activation_secret = randomBytes(32).toString("hex");

let database, api, website;
async function stop() {
  await website?.close();
  api?.close();
  api?.closeAllConnections();
  await mongoose.disconnect();
  await database?.stop();
  await rm(root, { recursive: true, force: true });
}

try {
  database = await MongoMemoryServer.create({ instance: { ip: "127.0.0.1" } });
  await mongoose.connect(database.getUri());
  const { default: app } = await import("../app.js");
  app.locals.localDemo = true;
  const { seed } = await import("./seed.js");
  await seed();
  api = app.listen(0, "127.0.0.1");
  await once(api, "listening");
  website = await startWebsite(port, `http://127.0.0.1:${api.address().port}`);
  console.log("Local demo. Choose a sample account on Log in. Demo data resets when stopped.");
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
} catch (error) {
  await stop();
  throw error;
}
