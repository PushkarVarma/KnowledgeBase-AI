import { env } from "../config/env.js";

export function errorMiddleware(error, _request, response, _next) {
  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  const message = statusCode >= 500 && env.NODE_ENV === "production"
    ? "Internal server error."
    : error.message || "Internal server error.";

  if (env.NODE_ENV !== "test") {
    console.error(error);
  }

  response.status(statusCode).json({
    success: false,
    message,
    ...(env.NODE_ENV === "development" ? { code: error.code || "INTERNAL_ERROR" } : {}),
  });
}
