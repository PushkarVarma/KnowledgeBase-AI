// Lightweight hybrid reranking for Atlas Vector Search candidates.
// Vector similarity finds semantically related passages; lexical, phrase,
// heading, and question-intent signals help place the passage that answers
// the exact question above broadly related passages.

const STOP_WORDS = new Set([
    "what", "are", "is", "the", "a", "an", "of", "to", "for", "me",
    "please", "explain", "describe", "tell", "give", "show", "list",
    "can", "you", "about", "its", "it", "their", "they", "them",
    "those", "these", "this", "that", "does", "do", "how", "why",
    "which", "and", "or", "with", "from", "in", "on", "as", "be",
    "was", "were", "first", "second", "third", "fourth", "fifth",
    "last", "main", "important", "key", "all", "some", "much", "many",
    "type", "types", "kind", "kinds", "category", "categories",
    "method", "methods", "point", "points", "item", "items",
    "please", "me", "my", "your", "their", "its"
]);

const INTENT_TERMS = {
    advantages: ["advantage", "advantages", "benefit", "benefits"],
    disadvantages: ["disadvantage", "disadvantages", "drawback", "drawbacks", "limitation", "limitations"],
    features: ["feature", "features", "characteristic", "characteristics"],
    types: ["type", "types", "kind", "kinds", "category", "categories", "method", "methods"],
    examples: ["example", "examples", "instance", "instances"],
    steps: ["step", "steps", "stage", "stages", "phase", "phases", "process", "procedure"]
};

const normalizeToken = (token) => {
    if (token.length > 5 && token.endsWith("ies")) {
        return `${token.slice(0, -3)}y`;
    }

    if (token.length > 4 && token.endsWith("s") && !token.endsWith("ss")) {
        return token.slice(0, -1);
    }

    return token;
};

const normalizeText = (value) => String(value || "")
    .toLowerCase()
    .replace(/[\u2010-\u2015_/-]+/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const removeDomainLiterals = (value) => String(value || "")
    .replace(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b/gi, " ");

const tokenizeForRanking = (value) => (
    normalizeText(value)
        .split(" ")
        .filter(Boolean)
        .map(normalizeToken)
        .filter((token) => token.length > 2 && !STOP_WORDS.has(token))
);

const detectQuestionIntent = (query) => {
    const normalized = normalizeText(query);

    for (const [intent, terms] of Object.entries(INTENT_TERMS)) {
        if (terms.some((term) => new RegExp(`\\b${term}\\b`, "i").test(normalized))) {
            return intent;
        }
    }

    if (/\b(what is|define|definition|meaning|explain|describe)\b/i.test(normalized)) {
        return "definition";
    }

    return "general";
};

const getIntentTerms = (intent) => new Set(INTENT_TERMS[intent] || []);

const getTopicTokens = (query, intent) => {
    const intentTerms = getIntentTerms(intent);
    return [...new Set(tokenizeForRanking(query).filter((term) => !intentTerms.has(term)))];
};

const calculateLexicalScores = (chunks, query) => {
    const queryTerms = [...new Set(tokenizeForRanking(query))];

    if (queryTerms.length === 0 || chunks.length === 0) {
        return chunks.map(() => 0);
    }

    const candidateTermSets = chunks.map((chunk) => {
        const searchableText = `${chunk.text || ""} ${chunk.documentName || ""}`;
        return new Set(tokenizeForRanking(searchableText));
    });

    const termWeights = queryTerms.map((term) => {
        const documentFrequency = candidateTermSets.reduce(
            (count, terms) => count + (terms.has(term) ? 1 : 0),
            0
        );

        const weight = Math.log(
            1 + (chunks.length - documentFrequency + 0.5) /
            (documentFrequency + 0.5)
        );

        return { term, weight };
    });

    const totalWeight = termWeights.reduce(
        (total, item) => total + item.weight,
        0
    );

    return candidateTermSets.map((candidateTerms) => {
        const matchedWeight = termWeights.reduce(
            (total, item) => total + (
                candidateTerms.has(item.term) ? item.weight : 0
            ),
            0
        );

        return totalWeight > 0 ? matchedWeight / totalWeight : 0;
    });
};

// Measures the longest consecutive run of topic words found in a passage.
// This distinguishes "Black box testing" from a general paragraph that only
// mentions "black box method" while mostly discussing manual testing.
const calculatePhraseScore = (text, topicTokens) => {
    if (topicTokens.length === 0) return 0;
    if (topicTokens.length === 1) {
        return tokenizeForRanking(text).includes(topicTokens[0]) ? 1 : 0;
    }

    const passageTokens = tokenizeForRanking(text);
    let longestMatch = 0;

    for (let start = 0; start < passageTokens.length; start += 1) {
        let matched = 0;

        while (
            matched < topicTokens.length &&
            passageTokens[start + matched] === topicTokens[matched]
        ) {
            matched += 1;
        }

        longestMatch = Math.max(longestMatch, matched);
    }

    return longestMatch / topicTokens.length;
};

const calculateTopicCoverage = (text, topicTokens) => {
    if (topicTokens.length === 0) return 0;

    const passageTerms = new Set(tokenizeForRanking(text));
    const matches = topicTokens.filter((term) => passageTerms.has(term)).length;
    return matches / topicTokens.length;
};

const calculateIntentScore = (chunk, query, intent, topicTokens) => {
    if (intent === "general" || topicTokens.length === 0) return 0;

    const openingText = String(chunk.text || "").slice(0, 420);
    // Example domains such as "alex.example.com" are test data, not
    // evidence that a passage contains an explanatory example section.
    const openingNormalized = normalizeText(removeDomainLiterals(openingText));
    const topicCoverage = calculateTopicCoverage(chunk.text, topicTokens);

    if (topicCoverage < 0.5) return 0;

    if (intent === "definition") {
        const definitionSignals = /\b(is|are|refers to|means|defined as|is done|is performed|is called|is known as)\b/i;
        return definitionSignals.test(openingNormalized) ? 1 : 0;
    }

    const intentTerms = INTENT_TERMS[intent] || [];
    const hasIntentInOpening = intentTerms.some((term) => (
        new RegExp(`\\b${term}\\b`, "i").test(openingNormalized)
    ));

    // An explicit "Example:" or "Worked example:" heading may occur after
    // the first 420 characters of a chunk. Recognize that heading anywhere
    // in the chunk, while still ignoring domain literals in test data.
    const hasExplicitExampleHeading = intent === "examples" &&
        /\b(?:worked\s+)?examples?\s*:/i.test(
            removeDomainLiterals(chunk.text)
        );

    return hasIntentInOpening || hasExplicitExampleHeading ? 1 : 0;
};

const getRankingWeights = (intent) => {
    // When a question asks for a particular section (for example, advantages),
    // the heading and that section's topic mention should outweigh a passage
    // that merely defines the topic. Definition questions use the opposite mix.
    if (["advantages", "disadvantages", "features", "types", "examples", "steps"].includes(intent)) {
        return {
            semantic: 0.50,
            lexical: 0.15,
            phrase: 0.10,
            heading: 0.07,
            intent: 0.18
        };
    }

    if (intent === "definition") {
        return {
            semantic: 0.50,
            lexical: 0.15,
            phrase: 0.15,
            heading: 0.12,
            intent: 0.08
        };
    }

    return {
        semantic: 0.68,
        lexical: 0.18,
        phrase: 0.09,
        heading: 0.05,
        intent: 0
    };
};

const rerankCandidates = (chunks, query, finalLimit) => {
    if (!Array.isArray(chunks) || chunks.length === 0) return [];
    if (!Number.isInteger(finalLimit) || finalLimit < 1) {
        throw new Error("The final retrieval limit must be a positive integer.");
    }

    const intent = detectQuestionIntent(query);
    const topicTokens = getTopicTokens(query, intent);
    const lexicalScores = calculateLexicalScores(chunks, query);
    const weights = getRankingWeights(intent);

    const rankedChunks = chunks.map((chunk, index) => {
        const vectorScore = Number.isFinite(chunk.score) ? chunk.score : 0;
        const lexicalScore = lexicalScores[index];
        const phraseScore = calculatePhraseScore(chunk.text, topicTokens);
        const headingText = String(chunk.text || "").slice(0, 240);
        const headingScore = calculatePhraseScore(headingText, topicTokens);
        const intentScore = calculateIntentScore(chunk, query, intent, topicTokens);

        const rerankScore =
            (vectorScore * weights.semantic) +
            (lexicalScore * weights.lexical) +
            (phraseScore * weights.phrase) +
            (headingScore * weights.heading) +
            (intentScore * weights.intent);

        return {
            ...chunk,
            score: rerankScore,
            rerankScore,
            vectorScore,
            lexicalScore,
            phraseScore,
            headingScore,
            intentScore,
            rankingIntent: intent,
            vectorRank: index + 1
        };
    });

    rankedChunks.sort((left, right) => (
        right.rerankScore - left.rerankScore ||
        right.vectorScore - left.vectorScore ||
        left.vectorRank - right.vectorRank
    ));

    return rankedChunks.slice(0, finalLimit);
};

export {
    normalizeText,
    tokenizeForRanking,
    detectQuestionIntent,
    calculateLexicalScores,
    calculatePhraseScore,
    calculateTopicCoverage,
    rerankCandidates
};
