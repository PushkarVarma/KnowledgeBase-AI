
import mongoose from "mongoose";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { env } from "../../config/env.js";
import Document from "../../models/Document.js";

import { extractPdfText } from "./pdfExtractionService.js";
import { normalizeExtractedPages } from "./textNormalizationService.js";
import { createTextChunks } from "./chunkingService.js";
import { generateDocumentEmbedding } from "./embeddingService.js";
import { saveDocumentChunks } from "./documentChunkService.js";


const createError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};


// Resolve the backend and PDF upload directories
const currentDirectory = path.dirname(fileURLToPath(import.meta.url));

const backendDirectory = path.resolve(
    currentDirectory,
    "../../../"
);

const uploadDirectory = path.resolve(
    backendDirectory,
    env.UPLOAD_DIR
);


// Process one uploaded PDF
const processDocument = async ({
    ownerId,
    knowledgeBaseId,
    documentId
}) => {

    // Validate IDs
    if (
        !mongoose.isValidObjectId(ownerId) ||
        !mongoose.isValidObjectId(knowledgeBaseId) ||
        !mongoose.isValidObjectId(documentId)
    ) {
        throw createError("Invalid document information.", 400);
    }

    const documentFilter = {
        _id: documentId,
        ownerId,
        knowledgeBaseId
    };

    // Claim the document for processing.
    // Only UPLOADED and FAILED documents can be processed.
    const document = await Document.findOneAndUpdate(
        {
            ...documentFilter,
            status: { $in: ["UPLOADED", "FAILED"] }
        },
        {
            $set: {
                status: "PROCESSING",
                errorMessage: "",
                pageCount: 0,
                chunkCount: 0,
                processedAt: null
            }
        },
        { returnDocument: "after" }
    );

    if (!document) {

        const existingDocument = await Document
            .findOne(documentFilter)
            .select("status");

        if (!existingDocument) {
            throw createError("Document not found.", 404);
        }

        if (existingDocument.status === "PROCESSING") {
            throw createError("Document is already being processed.", 409);
        }

        throw createError(
            "Document cannot be processed in its current status.",
            409
        );
    }

    try {

        // Step 1: Resolve the uploaded PDF path
        if (
            !document.storageKey ||
            path.basename(document.storageKey) !== document.storageKey
        ) {
            throw createError("Invalid document storage key.", 500);
        }

        const filePath = path.resolve(
            uploadDirectory,
            document.storageKey
        );

        // Check whether the uploaded PDF exists
        await fs.access(filePath);

        // Step 2: Extract PDF text page by page
        const extractionResult = await extractPdfText(filePath);

        // Step 3: Normalize extracted text
        const normalizedResult = normalizeExtractedPages(
            extractionResult
        );

        // Step 4: Generate text chunks
        const chunks = createTextChunks(normalizedResult);

        // Step 5: Generate embeddings for every chunk
        const chunksWithEmbeddings = [];

        for (const chunk of chunks) {

            const embedding = await generateDocumentEmbedding(
                chunk.text,
                document.originalName
            );

            chunksWithEmbeddings.push({
                ...chunk,
                embedding
            });

        }

        // Step 6: Save chunks and embeddings in Atlas
        const storageResult = await saveDocumentChunks({

            ownerId: document.ownerId,

            knowledgeBaseId: document.knowledgeBaseId,

            documentId: document._id,

            chunks: chunksWithEmbeddings

        });

        // Step 7: Update document metadata and status
        const updatedDocument = await Document.findOneAndUpdate(
            {
                ...documentFilter,
                status: "PROCESSING"
            },
            {
                $set: {
                    status: "READY",
                    pageCount: extractionResult.pageCount,
                    chunkCount: storageResult.savedCount,
                    errorMessage: "",
                    processedAt: new Date()
                }
            },
            { returnDocument: "after" }
        );

        if (!updatedDocument) {
            throw new Error("Unable to update document processing status.");
        }

        return {
            documentId: updatedDocument._id,
            originalName: updatedDocument.originalName,
            status: updatedDocument.status,
            pageCount: updatedDocument.pageCount,
            chunkCount: updatedDocument.chunkCount
        };

    } catch (error) {

        // Mark document as FAILED when processing fails
        try {

            await Document.updateOne(
                documentFilter,
                {
                    $set: {
                        status: "FAILED",
                        errorMessage: (
                            error.message || "Document processing failed."
                        ).slice(0, 1000),
                        processedAt: null
                    }
                }
            );

        } catch (updateError) {

            console.error(
                "Unable to update failed document status:",
                updateError
            );

        }

        console.error("Document processing failed:", error.message);

        throw error;

    }

};


export {
    processDocument
};
