import test from "node:test";
import assert from "node:assert/strict";

import {
    calculateHybridScore,
    calculateTopicMatchScore,
    hasSpecificBoxTopic
} from "../src/services/rag/topicRanking.js";

test("detects a named Black Box Testing query", () => {
    assert.equal(hasSpecificBoxTopic("What are the advantages of Black Box Testing?"), true);
});

test("gives the exact subtype phrase a stronger score than a different subtype", () => {
    const query = "Black Box Testing";
    const blackBoxText = "Black box testing is performed by a test engineer.";
    const whiteBoxText = "White box testing is performed by a developer.";

    assert.equal(calculateTopicMatchScore(query, blackBoxText), 1);
    assert.equal(calculateTopicMatchScore(query, whiteBoxText), 0);
});

test("ranks an exact-topic chunk ahead of a semantically stronger wrong-subtype chunk", () => {
    const query = "Black Box Testing";
    const exactTopicScore = calculateHybridScore({
        query,
        vectorScore: 0.72,
        lexicalScore: 0.9,
        topicScore: 1
    });
    const wrongSubtypeScore = calculateHybridScore({
        query,
        vectorScore: 0.95,
        lexicalScore: 0.55,
        topicScore: 0
    });

    assert.ok(exactTopicScore > wrongSubtypeScore);
});

test("preserves the original hybrid weighting for general queries", () => {
    const score = calculateHybridScore({
        query: "What is software testing?",
        vectorScore: 0.8,
        lexicalScore: 0.4,
        topicScore: 0
    });
    assert.equal(score, (0.8 * 0.85) + (0.4 * 0.15));
});

test("recognizes hyphenated Black-Box source wording", () => {
    assert.equal(
        calculateTopicMatchScore("Black Box Testing", "Black-box testing is done by a test engineer."),
        1
    );
});
