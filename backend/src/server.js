import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import app from "./app.js";

async function startServer() {
  await connectDB();

  const server = app.listen(env.PORT, () => {
    console.log(`KnowledgeBase AI API listening on http://localhost:${env.PORT}`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received. Closing server...`);
    server.close(() => {
      console.log("HTTP server closed.");
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

startServer().catch((error) => {
  console.error("Unable to start KnowledgeBase AI API:", error.message);
  process.exit(1);
});
