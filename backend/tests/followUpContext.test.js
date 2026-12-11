import test from "node:test";
import assert from "node:assert/strict";

import {
    extractExplicitSubject,
    parseAnswerLists,
    selectOrdinalItem,
    resolveContextualFollowUp,
    needsContextualQueryRewrite
} from "../src/services/rag/followUpContext.js";

const typesAnswer = `Based on the provided documents, software testing includes methods and levels:

* **Methods (Manual Testing types):**
* White Box Testing [Source 2, Source 3, Source 4]
* Black Box Testing [Source 2, Source 3, Source 4]
* Gray Box Testing [Source 2, Source 3, Source 4]
* Visual Box Testing

* **Levels and other types:**
* Unit Testing [Source 4, Source 5]
* Integration Testing
* Regression Testing`;

const inconsistentExplanation = `Based on the previous list of manual testing types (where the first is White Box Testing and the second is Black Box Testing), the retrieved passages do not contain information to explain Black Box Testing directly. However, regarding the second type listed in the syllabus, if referring to **White Box Testing**, it is performed by a developer.`;

const listHistory = [
    { role: "user", content: "What are the types of software testing?" },
    { role: "assistant", content: typesAnswer }
];

const followUpHistory = [
    ...listHistory,
    { role: "user", content: "Explain the second type." },
    { role: "assistant", content: inconsistentExplanation }
];

test("parses separate method and level lists from the assistant answer", () => {
    const sections = parseAnswerLists(typesAnswer);
    assert.equal(sections.length, 2);
    assert.match(sections[0].heading, /Methods/);
    assert.equal(sections[0].items[1], "Black Box Testing");
});

test("resolves the second testing type from the method list", () => {
    assert.equal(
        selectOrdinalItem("Explain the second type.", typesAnswer),
        "Black Box Testing"
    );
    assert.equal(
        resolveContextualFollowUp("Explain the second type.", listHistory),
        "Explain Black Box Testing."
    );
});

test("resolves a later possessive question from the original list, not a contradictory model answer", () => {
    assert.equal(
        resolveContextualFollowUp("What are its advantages?", followUpHistory),
        "What are the advantages of Black Box Testing?"
    );
});

test("resolves a possessive question after a clear bold subject", () => {
    const history = [
        { role: "user", content: "Explain Black Box Testing." },
        { role: "assistant", content: "**Black Box Testing** checks application behavior without exposing the code." }
    ];
    assert.equal(
        extractExplicitSubject(history[1].content),
        "Black Box Testing"
    );
    assert.equal(
        resolveContextualFollowUp("What are its characteristics?", history),
        "What are the characteristics of Black Box Testing?"
    );
});

test("does not use an older topic after an unrelated latest answer", () => {
    const history = [
        ...followUpHistory,
        { role: "user", content: "Thanks" },
        { role: "assistant", content: "You're welcome. What else would you like to know?" }
    ];
    assert.equal(
        resolveContextualFollowUp("What are its advantages?", history),
        "What are its advantages?"
    );
});

test("leaves standalone questions unchanged", () => {
    assert.equal(
        resolveContextualFollowUp("What is integration testing?", followUpHistory),
        "What is integration testing?"
    );
});

test("resolves an ordinal possessive such as its second feature to the selected list item", () => {
    const featureHistory = [
        { role: "user", content: "What are the features of DevOps?" },
        { role: "assistant", content: "**Features:**\n* Collaboration\n* Continuous Integration\n* Automation" }
    ];

    assert.equal(
        resolveContextualFollowUp("Explain its second feature?", featureHistory),
        "Explain Continuous Integration."
    );
});


test("does not request an LLM rewrite for self-contained questions", () => {
    const standaloneQuestions = [
        "How does Gray Box Testing use knowledge of a system's internal design?",
        "Compare Black Box, White Box, and Gray Box Testing in terms of code visibility.",
        "What are the four common design techniques listed for Black Box Testing?",
        "When should a team choose Black Box, White Box, or Gray Box Testing?",
        "What is software testing?"
    ];

    for (const question of standaloneQuestions) {
        assert.equal(needsContextualQueryRewrite(question), false, question);
    }
});

test("requests an LLM rewrite for unresolved pronoun and demonstrative references", () => {
    const followUps = [
        "What are its advantages?",
        "How does it work?",
        "Can you explain this?",
        "What do they mean?",
        "Are those limitations important?"
    ];

    for (const question of followUps) {
        assert.equal(needsContextualQueryRewrite(question), true, question);
    }
});

test("requests an LLM rewrite for ordinal and comparative references", () => {
    const followUps = [
        "Explain the second method.",
        "What about the last one?",
        "Give me another example.",
        "Which one is better?"
    ];

    for (const question of followUps) {
        assert.equal(needsContextualQueryRewrite(question), true, question);
    }
});

test("recognizes short elliptical follow-up questions", () => {
    const followUps = [
        "What about limitations?",
        "How about advantages?",
        "Why?",
        "Explain more",
        "Tell me more",
        "Give an example"
    ];

    for (const question of followUps) {
        assert.equal(needsContextualQueryRewrite(question), true, question);
    }
});

test("does not classify invalid or empty input as a contextual follow-up", () => {
    assert.equal(needsContextualQueryRewrite(""), false);
    assert.equal(needsContextualQueryRewrite(null), false);
    assert.equal(needsContextualQueryRewrite(undefined), false);
});
