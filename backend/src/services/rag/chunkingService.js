
const DEFAULT_CHUNK_SIZE = 2000;
const DEFAULT_CHUNK_OVERLAP = 250;


// Find a suitable place to end the current chunk
const findChunkEnd = (text, startIndex, targetEnd) => {

    const minimumBoundary =
        startIndex + Math.floor((targetEnd - startIndex) * 0.65);

    // Priority 1: Paragraph boundary
    const paragraphBoundary = text.lastIndexOf("\n\n", targetEnd - 2);

    if (paragraphBoundary >= minimumBoundary) {
        return paragraphBoundary + 2;
    }

    // Priority 2: Sentence boundary
    const currentText = text.slice(startIndex, targetEnd);

    const sentencePattern = /[.!?]["')\]]*\s+/g;

    let match;
    let lastSentenceBoundary = -1;

    while ((match = sentencePattern.exec(currentText)) !== null) {

        lastSentenceBoundary =
            startIndex + match.index + match[0].trimEnd().length;

    }

    if (lastSentenceBoundary >= minimumBoundary) {
        return lastSentenceBoundary;
    }

    // Priority 3: Word boundary
    const lastSpace = text.lastIndexOf(" ", targetEnd - 1);

    const lastNewLine = text.lastIndexOf("\n", targetEnd - 1);

    const wordBoundary = Math.max(lastSpace, lastNewLine);

    if (wordBoundary >= minimumBoundary) {
        return wordBoundary + 1;
    }

    // Fallback: Use the target character limit
    return targetEnd;

};


// Adjust the next chunk start to a word boundary
const findNextChunkStart = (text, endIndex, overlap) => {

    let nextStart = Math.max(0, endIndex - overlap);

    const remainingText = text.slice(nextStart, endIndex);

    const nextWhitespace = remainingText.search(/\s/);

    if (nextWhitespace !== -1) {
        nextStart += nextWhitespace + 1;
    }

    return nextStart;

};


const createTextChunks = (
    normalizedResult,
    chunkSize = DEFAULT_CHUNK_SIZE,
    overlap = DEFAULT_CHUNK_OVERLAP
) => {

    // Validate input
    if (!normalizedResult || !Array.isArray(normalizedResult.pages)) {
        throw new Error("Invalid normalized PDF data.");
    }

    if (!Number.isInteger(chunkSize) || chunkSize <= 0) {
        throw new Error("Chunk size must be a positive integer.");
    }

    if (!Number.isInteger(overlap) || overlap < 0 || overlap >= chunkSize) {
        throw new Error("Overlap must be smaller than chunk size.");
    }

    const chunks = [];

    // Process each page independently
    for (const page of normalizedResult.pages) {

        if (typeof page.text !== "string" || !page.text.trim()) {
            continue;
        }

        if (!Number.isInteger(page.pageNumber) || page.pageNumber < 1) {
            throw new Error("Every page must have a valid page number.");
        }

        const pageText = page.text.trim();

        let startIndex = 0;

        while (startIndex < pageText.length) {

            const targetEnd = Math.min(
                startIndex + chunkSize,
                pageText.length
            );

            let endIndex = targetEnd;

            // Adjust the chunk boundary when the page is longer
            if (targetEnd < pageText.length) {

                endIndex = findChunkEnd(
                    pageText,
                    startIndex,
                    targetEnd
                );

            }

            const chunkText = pageText
                .slice(startIndex, endIndex)
                .trim();

            if (chunkText.length > 0) {

                chunks.push({
                    chunkIndex: chunks.length,
                    pageNumber: page.pageNumber,
                    text: chunkText
                });

            }

            // Stop after processing the complete page
            if (endIndex >= pageText.length) {
                break;
            }

            // Retain overlapping content for the next chunk
                const previousStartIndex = startIndex;

                startIndex = findNextChunkStart(
                    pageText,
                    endIndex,
                    overlap
                );

                // Safety check to prevent an infinite loop
                if (startIndex <= previousStartIndex) {
                    throw new Error("Unable to generate the next text chunk.");
                }

        }

    }

    if (chunks.length === 0) {
        const error = new Error("No text chunks could be generated.");
        error.statusCode = 422;
        throw error;
    }

    return chunks;

};


export { createTextChunks };
