import mongoose from "mongoose";
import { createApp } from "./app";
import { connectDb } from "./config/db";
import { ConfigurationError, serverConfig } from "./config/env";

async function start() {
  const { port, uri, secret, origin } = serverConfig();
  await connectDb(uri);
  createApp(secret, origin).listen(port, async (error?: Error) => {
    if (error) {
      console.error("Could not start the HTTP listener.");
      process.exitCode = 1;
      await mongoose.disconnect();
      return;
    }
    console.log(`StaffDesk API listening on port ${port}`);
  });
}

start().catch((error: unknown) => {
  console.error(error instanceof ConfigurationError ? error.message : "Could not start the API. Check MongoDB connectivity.");
  process.exitCode = 1;
});
