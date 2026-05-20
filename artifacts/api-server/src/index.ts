import http from "http";
import { execSync } from "child_process";
import app from "./app";
import { logger } from "./lib/logger";
import { startPolling } from "./lib/bot";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error("PORT environment variable is required but was not provided.");
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

function killPort(p: number) {
  try {
    execSync(`fuser -k ${p}/tcp 2>/dev/null || true`, { stdio: "ignore" });
  } catch {
    // fuser may not be available — ignore
  }
}

function startServer(attempt = 1) {
  const server = http.createServer(app);

  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE" && attempt <= 5) {
      logger.warn({ port, attempt }, "Port in use — killing stale process and retrying in 2s");
      killPort(port);
      setTimeout(() => startServer(attempt + 1), 2000);
    } else {
      logger.error({ err }, "Server failed to start — giving up");
      process.exit(1);
    }
  });

  server.listen(port, () => {
    logger.info({ port }, "Server listening");
    startPolling(60_000);
  });
}

startServer();

process.on("SIGTERM", () => {
  logger.info("SIGTERM received — shutting down");
  process.exit(0);
});

process.on("SIGINT", () => {
  logger.info("SIGINT received — shutting down");
  process.exit(0);
});
