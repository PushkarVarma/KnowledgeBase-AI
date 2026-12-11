
import mongoose from "mongoose";
import { Binary } from "mongodb";

import DocumentChunk from "../../models/DocumentChunk.js";

import {
    EMBEDDING_MODEL,
    EMBEDDING_DIMENSIONS
} from "./embeddingService.js";


const saveDocumentChunks = async ({
    ownerId,
    knowledgeBaseId,
    documentId,
    chunks
}) => {

    // Validate required IDs
    if (
        !mongoose.isValidObjectId(ownerId) ||
        !mongoose.isValidObjectId(knowledgeBaseId) ||
        !mongoose.isValidObjectId(documentId)
    ) {
        throw new Error("Invalid document ownership information.");
    }

    if (!Array.isArray(chunks) || chunks.length === 0) {
        throw new Error("At least one document chunk is required.");
    }

    const usedChunkIndexes = new Set();

    // Prepare all chunks before saving
    const preparedChunks = chunks.map((chunk, index) => {

        if (!chunk.text || typeof chunk.text !== "string" || !chunk.text.trim()) {
            throw new Error(`Invalid text in chunk ${index}.`);
        }

        const chunkIndex = chunk.chunkIndex ?? index;

        if (!Number.isInteger(chunkIndex) || chunkIndex < 0) {
            throw new Error(`Invalid chunk index: ${chunkIndex}`);
        }

        if (usedChunkIndexes.has(chunkIndex)) {
            throw new Error(`Duplicate chunk index: ${chunkIndex}`);
        }

        usedChunkIndexes.add(chunkIndex);

        const embedding = chunk.embedding;

        if (
            !Array.isArray(embedding) ||
            embedding.length !== EMBEDDING_DIMENSIONS ||
            !embedding.every(Number.isFinite)
        ) {
            throw new Error(`Invalid embedding in chunk ${chunkIndex}.`);
        }

        // Convert the embedding to Float32
        const float32Vector = new Float32Array(embedding);

        if (!Array.from(float32Vector).every(Number.isFinite)) {
            throw new Error(`Invalid Float32 vector in chunk ${chunkIndex}.`);
        }

        // Convert to BSON Binary vector subtype 9
        const binaryEmbedding = Binary.fromFloat32Array(float32Vector);

        return {
            ownerId,
            knowledgeBaseId,
            documentId,
            chunkIndex,
            pageNumber: chunk.pageNumber ?? null,
            text: chunk.text,
            embedding: binaryEmbedding,
            embeddingModel: EMBEDDING_MODEL,
            embeddingDimensions: EMBEDDING_DIMENSIONS
        };
    });

    const documentFilter = {
        ownerId,
        knowledgeBaseId,
        documentId
    };

    // Remove previous chunks when reprocessing this document
    await DocumentChunk.deleteMany(documentFilter);

    try {

        // Insert all prepared chunks
        const savedChunks = await DocumentChunk.insertMany(
            preparedChunks,
            { ordered: true }
        );

        return {
            savedCount: savedChunks.length
        };

    } catch (error) {

        // Remove partially inserted chunks if insertion fails
        await DocumentChunk.deleteMany(documentFilter);

        throw error;
    }
};


export {
    saveDocumentChunks
};
