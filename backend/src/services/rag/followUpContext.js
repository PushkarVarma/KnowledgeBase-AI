// Resolve short follow-up questions from the actual list/topic in the prior
// conversation. Prefer deterministic resolution over an LLM guess whenever an
// ordinal item or a clear subject can be identified.



// Only call the query-rewrite model when the current question appears to rely
// on context from an earlier turn. Complete, self-contained questions can be
// embedded as written and should not incur an additional Gemini request.
const CONTEXTUAL_REFERENCE_PATTERN = /\b(?:it|its|they|them|their|this|that|these|those|one|ones|former|latter|same|above|previous|earlier|mentioned|aforementioned|respectively)\b/i;

const ORDINAL_REFERENCE_PATTERN = /\b(?:first|second|third|fourth|fifth|sixth|seventh|eighth|last|next|another|other)\s+(?:one|ones|type|types|method|methods|feature|features|item|items|point|points|stage|stages|step|steps|phase|phases|characteristic|characteristics|example|examples|option|options)\b/i;

const ELLIPTICAL_FOLLOW_UP_PATTERN = /^(?:(?:and|also)\s+)?(?:what about|how about)\b|^(?:why|how|what|which)\s*[?.!]*$|^(?:explain more|elaborate|go on|continue|tell me more|give me more details|more details|more examples|give (?:me )?an example|provide an example)\s*[?.!]*$/i;

const needsContextualQueryRewrite = (question) => {
    if (typeof question !== "string" || !question.trim()) return false;

    const value = question.trim();
    return (
        CONTEXTUAL_REFERENCE_PATTERN.test(value) ||
        ORDINAL_REFERENCE_PATTERN.test(value) ||
        ELLIPTICAL_FOLLOW_UP_PATTERN.test(value)
    );
};

const ORDINALS = Object.freeze({
    first: 0,
    second: 1,
    third: 2,
    fourth: 3,
    fifth: 4,
    sixth: 5,
    seventh: 6,
    eighth: 7,
    last: -1
});

const cleanSubject = (value) => String(value || "")
    .replace(/\[\[CITE:[^\]]+\]\]/gi, "")
    .replace(/\[Source\s+\d+(?:\s*,\s*Source\s+\d+)*\]/gi, "")
    .replace(/[*_`]/g, "")
    .replace(/^[\s:;,.–—-]+|[\s:;,.–—-]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

const stripListPrefix = (line) => String(line || "")
    .replace(/^\s*(?:[-*+]\s+|\d+[.)]\s+)/, "")
    .trim();

const isMarkdownHeading = (line) => {
    const value = stripListPrefix(line);
    return /^\*\*[^*\n]{2,120}\*\*\s*:?[\s]*$/.test(value);
};

const parseAnswerLists = (assistantAnswer) => {
    if (typeof assistantAnswer !== "string" || !assistantAnswer.trim()) {
        return [];
    }

    const sections = [];
    let current = { heading: "", items: [] };
    const lines = assistantAnswer.split(/\r?\n/);

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;

        if (isMarkdownHeading(line)) {
            if (current.items.length > 0 || current.heading) {
                sections.push(current);
            }
            current = {
                heading: cleanSubject(stripListPrefix(line).replace(/^\*\*|\*\*:?$/g, "")),
                items: []
            };
            continue;
        }

        // Plain-text section headings such as "Methods:" or "Features:".
        const plainHeading = stripListPrefix(line).match(
            /^([A-Za-z][A-Za-z0-9 ()/&-]{1,80})\s*:\s*$/
        );
        if (plainHeading && !/^https?:/i.test(plainHeading[1])) {
            if (current.items.length > 0 || current.heading) {
                sections.push(current);
            }
            current = { heading: cleanSubject(plainHeading[1]), items: [] };
            continue;
        }

        const hasListPrefix = /^(?:[-*+]\s+|\d+[.)]\s+)/.test(rawLine);
        if (!hasListPrefix) continue;

        const item = cleanSubject(stripListPrefix(line));
        if (!item) continue;

        // Ignore bullet-only section labels, which are handled as headings.
        if (/^(methods?|types?|levels?|features?|stages?|phases?|advantages?|disadvantages?)\s*:?$/i.test(item)) {
            if (current.items.length > 0 || current.heading) sections.push(current);
            current = { heading: item, items: [] };
            continue;
        }

        current.items.push(item);
    }

    if (current.items.length > 0 || current.heading) {
        sections.push(current);
    }

    return sections.filter((section) => section.items.length > 0);
};

const getOrdinalReference = (question) => {
    if (typeof question !== "string") return null;

    const match = question.match(
        /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|last)\s+(type|types|method|methods|feature|features|item|items|point|points|stage|stages|step|steps|phase|phases|characteristic|characteristics)\b/i
    );

    if (!match) return null;

    return {
        ordinal: match[1].toLowerCase(),
        index: ORDINALS[match[1].toLowerCase()],
        kind: match[2].toLowerCase().replace(/s$/, "")
    };
};

const selectOrdinalItem = (question, assistantAnswer) => {
    const reference = getOrdinalReference(question);
    if (!reference) return null;

    const sections = parseAnswerLists(assistantAnswer);
    if (sections.length === 0) return null;

    const headingTermsByKind = {
        type: /type|method|category/i,
        method: /method|type/i,
        feature: /feature|characteristic/i,
        item: /item|point|list/i,
        point: /point|item/i,
        stage: /stage|phase|step/i,
        step: /step|stage|phase/i,
        phase: /phase|stage|step/i,
        characteristic: /characteristic|feature/i
    };

    const headingPattern = headingTermsByKind[reference.kind];
    const matchingSections = headingPattern
        ? sections.filter((section) => headingPattern.test(section.heading))
        : [];

    // Prefer an explicitly named section. If the answer has no useful section
    // heading, use the first list in the previous answer.
    const candidates = matchingSections.length > 0
        ? matchingSections
        : sections;

    for (const section of candidates) {
        const index = reference.index === -1
            ? section.items.length - 1
            : reference.index;
        if (section.items[index]) {
            // Keep the subject concise; discard any explanatory suffix.
            const item = section.items[index]
                .split(/\s+[—–-]\s+|\s+\(/)[0]
                .replace(/[.:;]+$/g, "")
                .trim();
            if (item) return item;
        }
    }

    return null;
};

const extractExplicitSubject = (assistantAnswer) => {
    if (typeof assistantAnswer !== "string" || !assistantAnswer.trim()) {
        return null;
    }

    const text = assistantAnswer.trim();

    // Only trust a subject explicitly associated with an ordinal, rather than
    // a later incidental phrase such as "White Box Testing is ...".
    const ordinalPatterns = [
        /\b(?:the\s+)?(?:first|second|third|fourth|fifth|last)\s+(?:type|feature|item|point|stage|step|method|characteristic)\s+is\s+\*\*([^*\n]{2,100})\*\*/i,
        /\b(?:the\s+)?(?:selected|requested|relevant|specific)\s+(?:type|feature|item|point|stage|step|method|topic|subject)\s+is\s+\*\*([^*\n]{2,100})\*\*/i
    ];

    for (const pattern of ordinalPatterns) {
        const match = text.match(pattern);
        if (match?.[1]) {
            const subject = cleanSubject(match[1]);
            if (subject) return subject;
        }
    }

    const openingText = text.slice(0, 350);
    const boldHeading = openingText.match(/^\s*(?:#{1,6}\s*)?\*\*([^*\n]{2,100})\*\*/);
    if (boldHeading?.[1]) {
        return cleanSubject(boldHeading[1]);
    }

    return null;
};

const buildResolvedQuestion = (question, subject) => {
    const value = question.trim().replace(/[?!.]+$/g, "");

    const ordinalQuestion = value.match(
        /^(explain|describe|define|summarize|tell me about|what is|who is|can you explain|could you explain)\s+(?:about\s+)?(?:(?:the|its|their)\s+)?(?:first|second|third|fourth|fifth|sixth|seventh|eighth|last)\s+(?:type|types|method|methods|feature|features|item|items|point|points|stage|stages|step|steps|phase|phases|characteristic|characteristics)$/i
    );

    if (ordinalQuestion) {
        return `${ordinalQuestion[1]} ${subject}.`;
    }

    const possessiveQuestion = value.match(
        /^(what\s+(?:are|is)|which\s+(?:are|is)|list|explain|describe|tell me|give me|can you explain|could you explain)\s+(?:about\s+)?(?:its|their)\s+(.+)$/i
    );

    if (possessiveQuestion) {
        const verb = possessiveQuestion[1];
        const detail = possessiveQuestion[2]
            .trim()
            .replace(/^(?:the|a|an)\s+/i, "");

        if (/^what\s+are$/i.test(verb)) return `What are the ${detail} of ${subject}?`;
        if (/^what\s+is$/i.test(verb)) return `What is the ${detail} of ${subject}?`;
        if (/^which\s+are$/i.test(verb)) return `Which are the ${detail} of ${subject}?`;
        if (/^which\s+is$/i.test(verb)) return `Which is the ${detail} of ${subject}?`;
        return `${verb} the ${detail} of ${subject}.`;
    }

    const directReference = value.match(
        /^(explain|describe|define|summarize|tell me about|what is|who is)\s+(?:it|that|this)$/i
    );

    if (directReference) {
        return `${directReference[1]} ${subject}.`;
    }

    return null;
};

const findLastMessageIndex = (history, role, beforeIndex = history.length) => {
    for (let index = beforeIndex - 1; index >= 0; index -= 1) {
        if (history[index]?.role === role) return index;
    }
    return -1;
};

// Reconstruct the topic of the previous user turn. If that turn itself used
// an ordinal, resolve it against the assistant's list from the turn before it.
// This avoids relying on a previous model answer that may have contradicted the
// selected item.
const inferPreviousTurnSubject = (history, depth = 0) => {
    if (!Array.isArray(history) || history.length === 0 || depth > 5) return null;

    const lastUserIndex = findLastMessageIndex(history, "user");
    if (lastUserIndex < 0) return null;

    const previousUserQuestion = history[lastUserIndex]?.content;
    const historyBeforePreviousUser = history.slice(0, lastUserIndex);
    const ordinal = getOrdinalReference(previousUserQuestion);

    if (ordinal) {
        const previousAssistantIndex = findLastMessageIndex(
            historyBeforePreviousUser,
            "assistant"
        );
        if (previousAssistantIndex >= 0) {
            return selectOrdinalItem(
                previousUserQuestion,
                historyBeforePreviousUser[previousAssistantIndex].content
            );
        }
    }

    // A prior possessive question can inherit the topic from the turn before it.
    const isPossessive = /\b(?:its|their|it|they|them|those|these)\b/i.test(
        String(previousUserQuestion || "")
    );
    if (isPossessive) {
        return inferPreviousTurnSubject(historyBeforePreviousUser, depth + 1);
    }

    const previousAssistantIndex = findLastMessageIndex(history, "assistant");
    if (previousAssistantIndex >= 0) {
        return extractExplicitSubject(history[previousAssistantIndex].content);
    }

    return null;
};

const resolveContextualFollowUp = (question, conversationHistory = []) => {
    if (typeof question !== "string" || !question.trim()) {
        return question;
    }

    const originalQuestion = question.trim();
    if (!Array.isArray(conversationHistory) || conversationHistory.length === 0) {
        return originalQuestion;
    }

    // First resolve an ordinal in the current question from the previous answer.
    const latestAssistantIndex = findLastMessageIndex(conversationHistory, "assistant");
    if (getOrdinalReference(originalQuestion) && latestAssistantIndex >= 0) {
        const selectedItem = selectOrdinalItem(
            originalQuestion,
            conversationHistory[latestAssistantIndex].content
        );
        if (selectedItem) {
            return buildResolvedQuestion(originalQuestion, selectedItem) || originalQuestion;
        }
    }

    // For "its advantages" immediately after an ordinal follow-up, reconstruct
    // the selected subject from the older list instead of the possibly
    // inconsistent assistant explanation that followed it.
    const previousTurnSubject = inferPreviousTurnSubject(conversationHistory);
    if (previousTurnSubject) {
        return buildResolvedQuestion(originalQuestion, previousTurnSubject) || originalQuestion;
    }

    if (latestAssistantIndex >= 0) {
        const subject = extractExplicitSubject(
            conversationHistory[latestAssistantIndex].content
        );
        if (subject) {
            return buildResolvedQuestion(originalQuestion, subject) || originalQuestion;
        }
    }

    return originalQuestion;
};

export {
    extractExplicitSubject,
    parseAnswerLists,
    selectOrdinalItem,
    getOrdinalReference,
    resolveContextualFollowUp,
    needsContextualQueryRewrite
};
