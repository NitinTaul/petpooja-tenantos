import "dotenv/config";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "./app";
import { connectPlatformDB } from "./infrastructure/database/platform-connection";

const PORT = process.env.PORT || 4000;

async function start() {
  let mongoUri = process.env.PLATFORM_MONGO_URI;
  if (!mongoUri || mongoUri.includes("127.0.0.1")) {
    const mongod = await MongoMemoryServer.create();
    mongoUri = mongod.getUri();
    console.log("Using in-memory MongoDB for local development");
  }

  await connectPlatformDB(mongoUri);
  const app = createApp();
  app.listen(PORT, () => console.log(`TenantOS API running on port ${PORT}`));
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});