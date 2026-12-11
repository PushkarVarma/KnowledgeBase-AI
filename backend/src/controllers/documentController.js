import {
    uploadDocument as saveDocument,
    getDocuments,
    getDocumentForPreview
} from "../services/documentService.js";

import { processDocument } from "../services/rag/documentProcessingService.js";


const getUploadedFiles = (req) => {
    if (Array.isArray(req.files)) return req.files;

    const filesByField = req.files || {};
    return [
        ...(filesByField.files || []),
        ...(filesByField.file || [])
    ];
};


const toReadyResult = (document, processedDocument) => ({
    documentId: String(processedDocument.documentId),
    originalName: document.originalName,
    status: processedDocument.status,
    sizeBytes: document.sizeBytes,
    pageCount: processedDocument.pageCount,
    chunkCount: processedDocument.chunkCount,
    createdAt: document.createdAt
});


const upload = async (req, res) => {
    const files = getUploadedFiles(req);

    if (files.length === 0) {
        return res.status(400).json({
            success: false,
            message: "Please select one or more PDF files."
        });
    }

    // Preserve the existing single-file response contract for older frontend code.
    if (files.length === 1) {
        try {
            const document = await saveDocument(
                req.user.id,
                req.params.knowledgeBaseId,
                files[0]
            );

            let processedDocument;
            try {
                processedDocument = await processDocument({
                    ownerId: req.user.id,
                    knowledgeBaseId: req.params.knowledgeBaseId,
                    documentId: document._id
                });
            } catch (error) {
                console.error("[PROCESS] Failed:", error.message);

                return res.status(error.statusCode || 500).json({
                    success: false,
                    message: "PDF uploaded, but document processing failed.",
                    data: {
                        documentId: document._id,
                        status: "FAILED"
                    }
                });
            }

            const readyDocument = toReadyResult(document, processedDocument);
            return res.status(200).json({
                success: true,
                message: "PDF uploaded and processed successfully.",
                data: {
                    document: {
                        id: readyDocument.documentId,
                        originalName: readyDocument.originalName,
                        status: readyDocument.status,
                        sizeBytes: readyDocument.sizeBytes,
                        createdAt: readyDocument.createdAt
                    },
                    documents: [readyDocument],
                    totalFiles: 1,
                    successfulCount: 1,
                    failedCount: 0,
                    duplicateCount: 0
                }
            });

        } catch (error) {
            console.error("[UPLOAD] Error:", error);

            return res.status(error.statusCode || 500).json({
                success: false,
                message: error.statusCode
                    ? error.message
                    : "Unable to upload PDF"
            });
        }
    }


    // Process batch uploads sequentially to avoid sending many embedding
    // requests to Gemini at once and to keep memory use predictable.
    const results = [];

    for (const file of files) {
        let document;

        try {
            document = await saveDocument(
                req.user.id,
                req.params.knowledgeBaseId,
                file
            );
        } catch (error) {
            const isDuplicate = error.statusCode === 409;
            results.push({
                originalName: file.originalname,
                status: isDuplicate ? "DUPLICATE" : "REJECTED",
                message: error.message || "Unable to save this PDF."
            });
            continue;
        }

        try {
            const processedDocument = await processDocument({
                ownerId: req.user.id,
                knowledgeBaseId: req.params.knowledgeBaseId,
                documentId: document._id
            });

            results.push(toReadyResult(document, processedDocument));
        } catch (error) {
            console.error(`[PROCESS] Failed for ${file.originalname}:`, error.message);

            results.push({
                documentId: String(document._id),
                originalName: document.originalName,
                status: "FAILED",
                message: "PDF was uploaded, but processing failed.",
                error: error.message || "Document processing failed."
            });
        }
    }

    const successfulCount = results.filter((item) => item.status === "READY").length;
    const duplicateCount = results.filter((item) => item.status === "DUPLICATE").length;
    const failedCount = results.filter((item) => (
        item.status === "FAILED" || item.status === "REJECTED"
    )).length;

    const allSuccessful = failedCount === 0 && duplicateCount === 0;

    return res.status(200).json({
        success: allSuccessful,
        message: `${successfulCount} of ${files.length} PDF(s) processed successfully. ` +
            `${duplicateCount} duplicate(s), ${failedCount} failed or rejected.`,
        data: {
            totalFiles: files.length,
            successfulCount,
            duplicateCount,
            failedCount,
            documents: results
        }
    });
};


const getAll = async (req, res) => {
    try {
        const documents = await getDocuments(
            req.user.id,
            req.params.knowledgeBaseId
        );

        return res.status(200).json({
            success: true,
            data: { documents }
        });
    } catch (error) {
        console.error(error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to fetch documents"
        });
    }
};


const preview = async (req, res) => {
    try {
        const { document, filePath } = await getDocumentForPreview(
            req.user.id,
            req.params.knowledgeBaseId,
            req.params.documentId
        );

        const safeFilename = String(document.originalName || "document.pdf")
            .replace(/[\r\n"\\]/g, "_")
            .replace(/[^\x20-\x7E]/g, "_");
        const encodedFilename = encodeURIComponent(document.originalName || "document.pdf");

        return res.sendFile(filePath, {
            dotfiles: "deny",
            acceptRanges: true,
            headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": `inline; filename="${safeFilename}"; filename*=UTF-8''${encodedFilename}`,
                "Cache-Control": "private, no-store, max-age=0",
                "Pragma": "no-cache",
                "X-Content-Type-Options": "nosniff"
            }
        }, (error) => {
            if (!error) return;

            console.error("[PDF PREVIEW] File streaming failed:", error);
            if (!res.headersSent) {
                const statusCode = error.statusCode === 404 ? 404 : 500;
                return res.status(statusCode).json({
                    success: false,
                    message: statusCode === 404
                        ? "PDF file is no longer available on the server"
                        : "Unable to preview this PDF"
                });
            }

            res.destroy(error);
        });

    } catch (error) {
        console.error("[PDF PREVIEW] Error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to preview this PDF"
        });
    }
};


export {
    upload,
    getAll,
    preview
};
