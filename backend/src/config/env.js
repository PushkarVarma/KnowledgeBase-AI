
import dotenv from "dotenv";

dotenv.config();

const requiredVariables = [
    "MONGODB_URI",
    "JWT_SECRET"
];

const missingVariables = requiredVariables.filter(
    (key) => !process.env[key]
);

if (missingVariables.length > 0) {
    throw new Error(
        `Missing required environment variables: ${missingVariables.join(", ")}.`
    );
}


// Validate port
const port = Number(process.env.PORT || 5000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Invalid PORT value.");
}


// Validate PDF size
const maxPdfSizeMB = Number(process.env.MAX_PDF_SIZE_MB || 15);

if (!Number.isFinite(maxPdfSizeMB) || maxPdfSizeMB <= 0) {
    throw new Error("MAX_PDF_SIZE_MB must be greater than zero.");
}


export const env = Object.freeze({
    NODE_ENV: process.env.NODE_ENV || "development",

    PORT: port,

    CLIENT_URL: process.env.CLIENT_URL || "http://localhost:5173",

    MONGODB_URI: process.env.MONGODB_URI,

    JWT_SECRET: process.env.JWT_SECRET,

    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",

    UPLOAD_DIR: process.env.UPLOAD_DIR || "./storage/uploads",

    MAX_PDF_SIZE_MB: maxPdfSizeMB,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",

    GEMINI_GENERATION_MODEL: process.env.GEMINI_GENERATION_MODEL || "gemini-3.8-flash",

    EMBEDDING_MODEL: process.env.EMBEDDING_MODEL || "gemini-embedding-2",
    EMBEDDING_DIMENSIONS: Number(
        process.env.EMBEDDING_DIMENSIONS || 768
    ),
});
