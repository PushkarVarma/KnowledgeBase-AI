
const normalizePageText = (text) => {

    if (typeof text !== "string") {
        return "";
    }

    // Normalize Unicode characters
    let normalizedText = text.normalize("NFC");

    // Normalize line endings
    normalizedText = normalizedText.replace(/\r\n?/g, "\n");

    // Replace non-breaking spaces
    normalizedText = normalizedText.replace(/\u00A0/g, " ");

    // Remove invisible formatting characters
    normalizedText = normalizedText.replace(/[\u200B-\u200D\uFEFF]/g, "");

    // Remove unnecessary control characters
    normalizedText = normalizedText.replace(
        /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,
        ""
    );

    // Remove extra spaces and tabs
    normalizedText = normalizedText.replace(/[ \t]+/g, " ");

    // Remove unnecessary spaces around line breaks
    normalizedText = normalizedText.replace(/[ \t]*\n[ \t]*/g, "\n");

    // Limit consecutive empty lines
    normalizedText = normalizedText.replace(/\n{3,}/g, "\n\n");

    return normalizedText.trim();
};


const normalizeExtractedPages = (extractionResult) => {

    if (
        !extractionResult ||
        !Array.isArray(extractionResult.pages)
    ) {
        throw new Error("Invalid PDF extraction result.");
    }

    const normalizedPages = [];

    // Normalize every extracted page
    for (const page of extractionResult.pages) {

        const normalizedText = normalizePageText(page.text);

        // Ignore pages without meaningful text
        if (normalizedText.length === 0) {
            continue;
        }

        normalizedPages.push({
            pageNumber: page.pageNumber,
            text: normalizedText
        });

    }

    if (normalizedPages.length === 0) {
        const error = new Error("No meaningful text available after normalization.");
        error.statusCode = 422;
        throw error;
    }

    return {
        pageCount: extractionResult.pageCount,
        pages: normalizedPages
    };

};


export { normalizePageText, normalizeExtractedPages };
