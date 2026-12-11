
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import { env } from "./config/env.js";
import documentRoutes from "./routes/documentRoutes.js";

import healthRoutes from "./routes/healthRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import knowledgeBaseRoutes from "./routes/knowledgeBaseRoutes.js";
import retrievalRoutes from "./routes/retrievalRoutes.js";

import { notFoundMiddleware } from "./middleware/notFoundMiddleware.js";
import { errorMiddleware } from "./middleware/errorMiddleware.js";


const app = express();

app.disable("x-powered-by");

app.use(helmet());

app.use(cors({
    origin: env.CLIENT_URL,
    credentials: true
}));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

// Read cookies
app.use(cookieParser());


app.get("/", (_request, response) => {
    response.json({
        success: true,
        message: "KnowledgeBase AI API is running."
    });
});


// API routes
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/knowledge-bases", knowledgeBaseRoutes);


app.use("/api/knowledge-bases", documentRoutes);
app.use("/api/knowledge-bases", retrievalRoutes);


// Error handling
app.use(notFoundMiddleware);
app.use(errorMiddleware);


export default app;
