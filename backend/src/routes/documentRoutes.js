
import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { uploadPdf } from "../middleware/uploadMiddleware.js";

import {
    upload,
    getAll,
    preview
} from "../controllers/documentController.js";


const router = express.Router();


// Upload PDF
router.post(
    "/:knowledgeBaseId/documents",
    protect,
    uploadPdf,
    upload
);


// Preview a PDF from an owned knowledge base.
router.get(
    "/:knowledgeBaseId/documents/:documentId/preview",
    protect,
    preview
);


// Get all documents
router.get(
    "/:knowledgeBaseId/documents",
    protect,
    getAll
);

export default router;
