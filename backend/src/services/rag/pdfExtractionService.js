
import fs from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";


const createError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};


const extractPdfText = async (filePath) => {

    if (!filePath) {
        throw new Error("PDF file path is required.");
    }

    // Read uploaded PDF
    const fileBuffer = await fs.readFile(filePath);

    const pdfData = new Uint8Array(fileBuffer);

    // Open PDF document
    const loadingTask = getDocument({
        data: pdfData
    });

    try {

        const pdfDocument = await loadingTask.promise;

        const extractedPages = [];

        // Extract text from each page
        for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber++) {

            const pdfPage = await pdfDocument.getPage(pageNumber);

            try {

                const textContent = await pdfPage.getTextContent();

                let pageText = "";

                // Read text items from the current page
                for (const item of textContent.items) {

                    if (typeof item.str !== "string") {
                        continue;
                    }

                    pageText += item.str;

                    if (item.hasEOL) {
                        pageText += "\n";
                    } else {
                        pageText += " ";
                    }
                }

                // Clean unnecessary whitespace
                pageText = pageText
                    .replace(/[ \t]+/g, " ")
                    .replace(/[ \t]*\n[ \t]*/g, "\n")
                    .replace(/\n{3,}/g, "\n\n")
                    .trim();

                // Store only pages containing text
                if (pageText.length > 0) {

                    extractedPages.push({
                        pageNumber: pageNumber,
                        text: pageText
                    });

                }

            } finally {

                // Release current page resources
                pdfPage.cleanup();

            }
        }

        // Reject PDFs without extractable text
        if (extractedPages.length === 0) {
            throw createError(
                "No extractable text found in this PDF. Scanned PDFs are not supported yet.",
                422
            );
        }

        return {
            pageCount: pdfDocument.numPages,
            pages: extractedPages
        };

    } catch (error) {

        if (error.statusCode) {
            throw error;
        }

        throw createError(
            "Unable to extract text from this PDF. It may be damaged or password-protected.",
            422
        );

    } finally {

        // Release PDF resources
        await loadingTask.destroy();

    }
};


export { extractPdfText };
