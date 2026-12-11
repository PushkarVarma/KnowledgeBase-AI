import mongoose from "mongoose";

export function getHealth(_request, response) {
  const databaseConnected = mongoose.connection.readyState === 1;

  return response.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    message: databaseConnected ? "API and database are ready." : "Database is not connected.",
    data: {
      api: "ok",
      database: databaseConnected ? "connected" : "disconnected",
      timestamp: new Date().toISOString(),
    },
  });
}
