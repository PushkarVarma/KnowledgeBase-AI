const RAW_CHUNK_CITATION_PATTERN = /\[{1,2}\s*CITE\s*:\s*([a-f\d]{24})\s*\]{1,2}/gi;
const ANY_RAW_CITATION_PATTERN = /\[{1,2}\s*CITE\s*:[^\]\r\n]*(?:\]{1,2})?/gi;
const SOURCE_CITATION_PATTERN = /\[Source\s+(\d+)\]/gi;


const cleanSpacing = (value) => value
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([,.;:!?])/g, "$1")
    .replace(/,[ \t]*(?=$|[.!?])/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();


// Previous answers contain source numbers that belong to an older request.
// Remove them before history is sent to Gemini so they cannot be reused.
const removeCitationMarkup = (content) => {
    if (typeof content !== "string") {
        return "";
    }

    const withoutChunkTokens = content
        .replace(RAW_CHUNK_CITATION_PATTERN, "")
        .replace(ANY_RAW_CITATION_PATTERN, "");

    return cleanSpacing(
        withoutChunkTokens.replace(SOURCE_CITATION_PATTERN, "")
    );
};


// Keep only citations that refer to the current answer's retrieved chunks.
// Internal [[CITE:<chunkId>]] markers are converted into the matching
// [Source N] label. Unknown markers and out-of-range source numbers are removed.
const normalizeAnswerCitations = (answer, chunks = []) => {
    if (typeof answer !== "string") {
        return "";
    }

    const sourceNumberByChunkId = new Map();

    chunks.forEach((chunk, index) => {
        const chunkId = chunk?._id?.toString?.() || String(chunk?._id || "");

        if (/^[a-f\d]{24}$/i.test(chunkId)) {
            sourceNumberByChunkId.set(chunkId.toLowerCase(), index + 1);
        }
    });

    // Convert valid internal chunk-ID tokens to this request's source labels.
    let normalized = answer.replace(
        RAW_CHUNK_CITATION_PATTERN,
        (_token, chunkId) => {
            const sourceNumber = sourceNumberByChunkId.get(chunkId.toLowerCase());
            return sourceNumber ? `[Source ${sourceNumber}]` : "";
        }
    );

    // Do not allow malformed or unknown internal tokens to leak to the UI.
    normalized = normalized.replace(ANY_RAW_CITATION_PATTERN, "");

    const sourceCount = chunks.length;

    // Validate source labels against the current retrieval result and remove
    // duplicate labels on the same line.
    const lines = normalized.split(/\r?\n/).map((line) => {
        const seenOnLine = new Set();

        const validatedLine = line.replace(
            SOURCE_CITATION_PATTERN,
            (token, rawNumber) => {
                const sourceNumber = Number(rawNumber);

                if (
                    !Number.isSafeInteger(sourceNumber) ||
                    sourceNumber < 1 ||
                    sourceNumber > sourceCount ||
                    seenOnLine.has(sourceNumber)
                ) {
                    return "";
                }

                seenOnLine.add(sourceNumber);
                return `[Source ${sourceNumber}]`;
            }
        );

        return cleanSpacing(validatedLine);
    });

    return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
};


export {
    removeCitationMarkup,
    normalizeAnswerCitations
};
