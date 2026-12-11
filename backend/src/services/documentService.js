import mongoose from "mongoose";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import Document from "../models/Document.js";
import KnowledgeBase from "../models/KnowledgeBase.js";

import { getFileChecksum } from "../utils/fileChecksum.js";
import { env } from "../config/env.js";


// Keep document preview paths consistent with the upload and processing services.
const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const backendDirectory = path.resolve(currentDirectory, "../../");
const uploadDirectory = path.resolve(backendDirectory, env.UPLOAD_DIR);


const createError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};


const deleteUploadedFile = async (filePath) => {
    if (!filePath) return;

    try {
        await fs.unlink(filePath);
    } catch (error) {
        if (error.code !== "ENOENT") {
            console.error("Unable to delete uploaded file:", error);
        }
    }
};


const resolveStoredFilePath = (storageKey) => {
    if (
        typeof storageKey !== "string" ||
        !/^[a-z0-9-]+\.pdf$/i.test(storageKey) ||
        path.basename(storageKey) !== storageKey
    ) {
        return null;
    }

    const filePath = path.resolve(uploadDirectory, storageKey);
    const uploadRoot = `${uploadDirectory}${path.sep}`;

    return filePath.startsWith(uploadRoot) ? filePath : null;
};


const validatePdfSignature = async (filePath) => {
    const fileHandle = await fs.open(filePath, "r");

    try {
        const buffer = Buffer.alloc(5);
        await fileHandle.read(buffer, 0, 5, 0);
        return buffer.toString() === "%PDF-";
    } finally {
        await fileHandle.close();
    }
};


const getDuplicateStatusError = (status) => {
    if (status === "READY") {
        return "This PDF has already been processed in this knowledge base.";
    }

    if (status === "PROCESSING") {
        return "This PDF is already being processed.";
    }

    if (status === "UPLOADED") {
        return "This PDF is already uploaded and awaiting processing.";
    }

    return "This PDF already exists in this knowledge base.";
};


// Upload a new PDF or retry an existing failed PDF without creating a duplicate record.
const uploadDocument = async (ownerId, knowledgeBaseId, file) => {
    try {
        if (!file?.path || !file?.filename) {
            throw createError("A valid uploaded PDF file is required.", 400);
        }

        if (!mongoose.Types.ObjectId.isValid(knowledgeBaseId)) {
            throw createError("Invalid knowledge base ID", 400);
        }

        const knowledgeBase = await KnowledgeBase.findOne({
            _id: knowledgeBaseId,
            ownerId
        }).select("_id").lean();

        if (!knowledgeBase) {
            throw createError("Knowledge base not found", 404);
        }

        const isValidPdf = await validatePdfSignature(file.path);
        if (!isValidPdf) {
            throw createError("Uploaded file is not a valid PDF", 400);
        }

        const checksum = await getFileChecksum(file.path);

        const existingDocument = await Document.findOne({
            ownerId,
            knowledgeBaseId,
            checksum
        }).select("_id status storageKey");

        if (existingDocument) {
            // Only FAILED documents can be retried through a repeat upload.
            // The conditional update prevents two simultaneous retries from
            // replacing the same document record at the same time.
            if (existingDocument.status !== "FAILED") {
                throw createError(
                    getDuplicateStatusError(existingDocument.status),
                    409
                );
            }

            const retriedDocument = await Document.findOneAndUpdate(
                {
                    _id: existingDocument._id,
                    ownerId,
                    knowledgeBaseId,
                    checksum,
                    status: "FAILED"
                },
                {
                    $set: {
                        originalName: file.originalname,
                        storageKey: file.filename,
                        mimeType: "application/pdf",
                        sizeBytes: file.size,
                        status: "UPLOADED",
                        pageCount: 0,
                        chunkCount: 0,
                        errorMessage: "",
                        processedAt: null
                    }
                },
                { returnDocument: "after" }
            );

            if (!retriedDocument) {
                const latestDocument = await Document.findById(existingDocument._id)
                    .select("status")
                    .lean();

                throw createError(
                    getDuplicateStatusError(latestDocument?.status),
                    409
                );
            }

            // The document now points at the new uploaded file. Remove the old
            // stored PDF only after the database update has succeeded.
            const previousFilePath = resolveStoredFilePath(existingDocument.storageKey);
            if (previousFilePath && previousFilePath !== file.path) {
                await deleteUploadedFile(previousFilePath);
            }

            return retriedDocument;
        }

        return await Document.create({
            ownerId,
            knowledgeBaseId,
            originalName: file.originalname,
            storageKey: file.filename,
            mimeType: "application/pdf",
            sizeBytes: file.size,
            checksum,
            status: "UPLOADED"
        });

    } catch (error) {
        // This is the newly uploaded temporary file. If retry succeeds, this
        // function returns before reaching this block, so the file is retained.
        await deleteUploadedFile(file?.path);
        throw error;
    }
};


const getDocuments = async (ownerId, knowledgeBaseId) => {
    if (!mongoose.Types.ObjectId.isValid(knowledgeBaseId)) {
        throw createError("Invalid knowledge base ID", 400);
    }

    const knowledgeBase = await KnowledgeBase.findOne({
        _id: knowledgeBaseId,
        ownerId
    }).select("_id").lean();

    if (!knowledgeBase) {
        throw createError("Knowledge base not found", 404);
    }

    return Document.find({ ownerId, knowledgeBaseId }).sort({ createdAt: -1 });
};


const getDocumentForPreview = async (ownerId, knowledgeBaseId, documentId) => {
    if (
        !mongoose.Types.ObjectId.isValid(knowledgeBaseId) ||
        !mongoose.Types.ObjectId.isValid(documentId)
    ) {
        throw createError("Invalid knowledge base ID or document ID", 400);
    }

    const knowledgeBase = await KnowledgeBase.findOne({
        _id: knowledgeBaseId,
        ownerId
    }).select("_id").lean();

    if (!knowledgeBase) {
        throw createError("Knowledge base not found", 404);
    }

    const document = await Document.findOne({
        _id: documentId,
        ownerId,
        knowledgeBaseId
    })
        .select("_id originalName storageKey mimeType sizeBytes pageCount status")
        .lean();

    if (!document) {
        throw createError("Document not found", 404);
    }

    if (document.mimeType !== "application/pdf") {
        throw createError("This document is not a PDF", 415);
    }

    const filePath = resolveStoredFilePath(document.storageKey);
    if (!filePath) {
        console.error("[PDF PREVIEW] Invalid stored document key:", document._id);
        throw createError("Stored PDF reference is invalid", 500);
    }

    try {
        const fileInfo = await fs.stat(filePath);
        if (!fileInfo.isFile()) {
            throw createError("PDF file is not available", 404);
        }
    } catch (error) {
        if (error.code === "ENOENT") {
            throw createError("PDF file is no longer available on the server", 404);
        }
        throw error;
    }

    return { document, filePath };
};


export {
    uploadDocument,
    getDocuments,
    getDocumentForPreview
};
