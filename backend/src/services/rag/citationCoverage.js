const CITATION_STOP_WORDS = new Set([
    "the", "and", "for", "are", "was", "were", "is", "it", "its",
    "this", "that", "these", "those", "with", "from", "into", "their",
    "they", "them", "you", "your", "has", "have", "had", "can", "could",
    "would", "should", "will", "also", "than", "then", "there", "here",
    "when", "where", "what", "which", "who", "how", "why", "using",
    "used", "use", "such", "some", "each", "only", "within", "based",
    "provided", "documents", "document", "information", "following", "below",
    "above", "about", "provides", "provide", "includes", "include", "including",
    "during", "while", "because", "according", "them", "those", "does", "not"
]);

const normalizeTerm = (term) => {
    if (term.length > 5 && term.endsWith("ies")) return `${term.slice(0, -3)}y`;
    if (term.length > 4 && term.endsWith("s") && !term.endsWith("ss")) return term.slice(0, -1);
    return term;
};

const getMeaningfulTerms = (value) => {
    const tokens = String(value || "").toLowerCase().match(/[a-z0-9]+/g) || [];
    return [...new Set(
        tokens
            .map(normalizeTerm)
            .filter((term) => term.length > 2 && !CITATION_STOP_WORDS.has(term))
    )];
};

const isNonFactualLine = (line) => {
    if (!line) return true;
    if (/^#{1,6}\s/.test(line)) return true;
    if (/^```/.test(line)) return true;
    if (/^(?:[-*_]\s*){3,}$/.test(line)) return true;
    if (/^\*\*[^*]+\*\*:?$/.test(line)) return true;
    if (/^(?:key points|key features|features|summary|answer|details|advantages|disadvantages)\s*:?$/i.test(line)) return true;
    if (/^(?:here (?:is|are)|below (?:is|are)|the following)(?:\b.*)?[:.]?$/i.test(line)) return true;
    if (/^(?:the uploaded documents do not provide enough information|the retrieved document passages did not contain enough|i (?:could not|couldn't) find enough relevant information)/i.test(line)) return true;
    return false;
};

const detectNarrowTopicScope = (question) => {
    const value = String(question || "");
    const matches = [...value.matchAll(/\b(black|white|gray|grey)[\s-]+box(?:[\s-]+testing)?\b/gi)];
    if (matches.length === 0) return null;

    const colors = [...new Set(matches.map((match) => (
        match[1].toLowerCase() === "grey" ? "gray" : match[1].toLowerCase()
    )))];

    // A comparison question intentionally covers multiple testing methods.
    // Applying only the first match would incorrectly reject the other methods.
    if (colors.length !== 1) return null;

    const color = colors[0];
    return {
        color,
        label: `${color} box testing`,
        phrase: new RegExp(`\\b${color}[\\s-]+box\\b`, "i")
    };
};

const splitEvidenceSegments = (text) => String(text || "")
    .split(/[•▪●]/)
    .flatMap((bullet) => bullet.split(/(?<=[.!?])\s+/))
    .map((segment) => segment.replace(/\s+/g, " ").trim())
    .filter(Boolean);

const getEvidenceSegments = (chunk, topicScope = null) => {
    const fullText = String(chunk?.text || "");
    if (!topicScope) return [fullText];

    const segments = splitEvidenceSegments(fullText);

    // When the retrieved chunk contains the actual section heading, its
    // following sentences belong to that section even when they do not repeat
    // the method name in every sentence.
    const colorPattern = `${topicScope.color}[\\s-]+box[\\s-]+testing`;
    const sectionHeading = new RegExp(`(?:^|\\n)\\s*\\d+\\.\\s*${colorPattern}\\b`, "i");

    // Some chunks begin midway through a section. The document's explicit
    // scope-reminder heading can identify that continuation.
    const scopeReminder = new RegExp(`\\bScope reminder\\s*:?\\s*${colorPattern}\\b`, "i");

    if (sectionHeading.test(fullText) || scopeReminder.test(fullText)) {
        return segments;
    }

    // For other chunks, retain only evidence segments that explicitly name
    // the requested method. This preserves the protection against attributing
    // generic parent-category statements to a specific testing subtype.
    return segments.filter((segment) => topicScope.phrase.test(segment));
};

const findSupportingChunk = (line, chunks, options = {}) => {
    const topicScope = options.topicScope || null;
    const claimText = String(line || "")
        .replace(/^\s*(?:[-*+] |\d+[.)] )/, "")
        .replace(/\*\*/g, "")
        .replace(/__/g, "")
        .replace(/`/g, "")
        .replace(/\[\[CITE:[^\]]+\]\]/gi, "")
        .replace(/\[Source\s+\d+\]/gi, "");

    const claimTerms = getMeaningfulTerms(claimText);
    if (claimTerms.length === 0) return null;

    const candidates = chunks.map((chunk) => {
        const evidenceSegments = getEvidenceSegments(chunk, topicScope);
        let bestMatchedCount = 0;
        let bestOverlap = 0;

        for (const segment of evidenceSegments) {
            const sourceTerms = new Set(getMeaningfulTerms(segment));
            const matchedCount = claimTerms.filter((term) => sourceTerms.has(term)).length;
            const overlap = matchedCount / claimTerms.length;
            if (overlap > bestOverlap || (overlap === bestOverlap && matchedCount > bestMatchedCount)) {
                bestMatchedCount = matchedCount;
                bestOverlap = overlap;
            }
        }

        return { chunk, matchedCount: bestMatchedCount, overlap: bestOverlap };
    }).sort((left, right) => (
        right.overlap - left.overlap || right.matchedCount - left.matchedCount
    ));

    const best = candidates[0];
    if (!best) return null;

    const enoughSupport = claimTerms.length <= 2
        ? best.matchedCount >= 1 && best.overlap >= 0.5
        : best.matchedCount >= 2 && best.overlap >= 0.5;

    return enoughSupport ? best.chunk : null;
};

const enforceCitationCoverage = (answer, chunks = [], options = {}) => {
    if (typeof answer !== "string" || !Array.isArray(chunks) || chunks.length === 0) {
        return "The retrieved document passages did not contain enough clearly supported information to answer this question.";
    }

    const topicScope = detectNarrowTopicScope(options.question);
    const validChunkMap = new Map();

    for (const chunk of chunks) {
        const id = chunk?._id?.toString?.() || String(chunk?._id || "");
        if (/^[a-f\d]{24}$/i.test(id) && typeof chunk.text === "string") {
            validChunkMap.set(id.toLowerCase(), chunk);
        }
    }

    const outputLines = [];
    const removedLines = [];

    for (const rawLine of answer.split(/\r?\n/)) {
        let line = rawLine.trim();
        if (!line) {
            outputLines.push("");
            continue;
        }

        line = line.replace(/\[Source\s+\d+\]/gi, "").trim();
        const tokens = [...line.matchAll(/\[\[CITE:([a-f\d]{24})\]\]/gi)];
        const validIds = [...new Set(
            tokens.map((match) => match[1].toLowerCase())
                .filter((id) => validChunkMap.has(id))
        )];

        line = line.replace(/\[\[CITE:[^\]]+\]\]/gi, "").trim();
        if (isNonFactualLine(line)) {
            outputLines.push(line);
            continue;
        }

        // A syntactically valid chunk ID is not enough. For a narrow subtype
        // question, support must come from a matching section or an evidence
        // segment that explicitly names the requested subtype.
        const verifiedIds = validIds.filter((id) => {
            const chunk = validChunkMap.get(id);
            return findSupportingChunk(line, [chunk], { topicScope }) === chunk;
        });

        if (verifiedIds.length > 0) {
            outputLines.push(`${line} ${verifiedIds.map((id) => `[[CITE:${id}]]`).join(" ")}`.trim());
            continue;
        }

        const supportingChunk = findSupportingChunk(
            line,
            [...validChunkMap.values()],
            { topicScope }
        );

        if (supportingChunk) {
            const id = supportingChunk._id.toString().toLowerCase();
            outputLines.push(`${line} [[CITE:${id}]]`.trim());
            continue;
        }

        removedLines.push(line.slice(0, 160));
    }

    const normalized = outputLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    const containsCurrentCitation = [...normalized.matchAll(/\[\[CITE:([a-f\d]{24})\]\]/gi)]
        .some((match) => validChunkMap.has(match[1].toLowerCase()));

    if (removedLines.length > 0) {
        console.warn("[RAG CITATIONS] Removed factual lines without current scoped support.", {
            topicScope: topicScope?.label || null,
            removedLineCount: removedLines.length,
            examples: removedLines.slice(0, 3)
        });
    }

    if (!normalized || !containsCurrentCitation) {
        return "The retrieved document passages did not contain enough clearly supported information to answer this question.";
    }

    return normalized;
};

export {
    detectNarrowTopicScope,
    enforceCitationCoverage,
    findSupportingChunk,
    getEvidenceSegments,
    isNonFactualLine
};
