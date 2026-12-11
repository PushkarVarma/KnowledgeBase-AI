import multer from "multer";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

import { env } from "../config/env.js";


const MAX_FILES_PER_UPLOAD = 10;

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const backendDirectory = path.resolve(currentDirectory, "../../");
const uploadDirectory = path.resolve(backendDirectory, env.UPLOAD_DIR);


const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        fs.mkdir(uploadDirectory, { recursive: true })
            .then(() => callback(null, uploadDirectory))
            .catch(callback);
    },
    filename: (req, file, callback) => {
        callback(null, `${crypto.randomUUID()}.pdf`);
    }
});


const fileFilter = (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();

    if (extension !== ".pdf" || file.mimetype !== "application/pdf") {
        const error = new Error("Only PDF files are allowed.");
        error.statusCode = 400;
        return callback(error);
    }

    callback(null, true);
};


const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: env.MAX_PDF_SIZE_MB * 1024 * 1024,
        files: MAX_FILES_PER_UPLOAD
    }
});


const cleanupUploadedFiles = async (filesByField = {}) => {
    const files = Object.values(filesByField).flat();

    await Promise.all(files.map(async (file) => {
        if (!file?.path) return;

        try {
            await fs.unlink(file.path);
        } catch (error) {
            if (error.code !== "ENOENT") {
                console.error("Unable to clean up rejected upload:", error);
            }
        }
    }));
};


// Accept the new plural field for batch uploads and the old singular field
// so existing frontend versions continue to work.
const uploadPdf = (req, res, next) => {
    upload.fields([
        { name: "files", maxCount: MAX_FILES_PER_UPLOAD },
        { name: "file", maxCount: 1 }
    ])(req, res, async (error) => {
        if (error) {
            await cleanupUploadedFiles(req.files);

            if (error.code === "LIMIT_FILE_SIZE") {
                return res.status(413).json({
                    success: false,
                    message: `Each PDF cannot exceed ${env.MAX_PDF_SIZE_MB} MB.`
                });
            }

            if (error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE") {
                return res.status(413).json({
                    success: false,
                    message: `You can upload up to ${MAX_FILES_PER_UPLOAD} PDFs at a time.`
                });
            }

            if (error.statusCode === 400) {
                return res.status(400).json({
                    success: false,
                    message: error.message
                });
            }

            return next(error);
        }

        next();
    });
};


export {
    uploadPdf,
    MAX_FILES_PER_UPLOAD
};
