import { GoogleGenAI } from "@google/genai";
import { env } from "../../config/env.js";


const EMBEDDING_MODEL = env.EMBEDDING_MODEL;
const EMBEDDING_DIMENSIONS = env.EMBEDDING_DIMENSIONS;

// Reuse one Gemini client instead of constructing a new client for every
// document or query embedding request.
let geminiClient;

const getGeminiClient = () => {
    if (!env.GEMINI_API_KEY) {
        throw new Error("GEMINI_API_KEY is missing from backend environment variables.");
    }

    if (!geminiClient) {
        geminiClient = new GoogleGenAI({
            apiKey: env.GEMINI_API_KEY
        });
    }

    return geminiClient;
};


const generateEmbedding = async (text) => {

    if (!text || typeof text !== "string") {
        throw new Error("Valid text is required for embedding generation.");
    }

    // Generate embedding using the shared Gemini client.
    const response = await getGeminiClient().models.embedContent({
        model: EMBEDDING_MODEL,
        contents: text,
        config: {
            outputDimensionality: EMBEDDING_DIMENSIONS
        }
    });

    const embedding = response.embeddings?.[0]?.values;

    // Validate generated embedding
    if (!Array.isArray(embedding)) {
        throw new Error("Gemini did not return a valid embedding.");
    }

    if (embedding.length !== EMBEDDING_DIMENSIONS) {
        throw new Error(
            `Expected ${EMBEDDING_DIMENSIONS} dimensions but received ${embedding.length}.`
        );
    }

    // Check whether every vector value is a valid number
    const validValues = embedding.every((value) => Number.isFinite(value));

    if (!validValues) {
        throw new Error("Embedding contains invalid numerical values.");
    }

    return embedding;

};


const generateDocumentEmbedding = async (text, documentTitle = "none") => {

    if (!text || typeof text !== "string") {
        throw new Error("Document text is required.");
    }

    const title = documentTitle.trim() || "none";

    // Format document content for retrieval
    const formattedText = `title: ${title} | text: ${text}`;

    return await generateEmbedding(formattedText);

};


const generateQueryEmbedding = async (question) => {

    if (!question || typeof question !== "string") {
        throw new Error("Question is required.");
    }

    // Format question for question-answering retrieval
    const formattedQuestion = `task: question answering | query: ${question}`;

    return await generateEmbedding(formattedQuestion);

};


export {
    generateDocumentEmbedding,
    generateQueryEmbedding,
    EMBEDDING_MODEL,
    EMBEDDING_DIMENSIONS
};
