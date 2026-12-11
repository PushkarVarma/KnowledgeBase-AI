import test from "node:test";
import assert from "node:assert/strict";

import { enforceCitationCoverage } from "../src/services/rag/citationCoverage.js";

const chunkA = {
    _id: "6b1534ac7c6ad0ba12bda7e8",
    text: "Software testing identifies correctness of software by evaluating software components to find bugs, errors, or defects."
};

const chunkB = {
    _id: "6b1534ac7c6ad0ba12bda7d0",
    text: "Advantages of Manual Testing\nIt does not require programming knowledge while using the Black box method.\nIt is used to test dynamically changing GUI designs.\nThe tester interacts with software as a real user to discover usability and user interface issues.\nIt is cost-effective."
};

const blackBoxDefinition = {
    _id: "6b1534ac7c6ad0ba12bda7d1",
    text: "Black box testing is performed by a test engineer to check application functionality according to customer needs. The code is not visible during testing."
};

test("keeps a valid current citation token", () => {
    const answer = `Black box testing checks application functionality. [[CITE:${blackBoxDefinition._id}]]`;
    assert.equal(enforceCitationCoverage(answer, [chunkA, blackBoxDefinition]), answer);
});

test("adds a current citation when a factual line strongly matches a retrieved passage", () => {
    const answer = "Software testing identifies correctness of software components to find bugs, errors, and defects.";
    const result = enforceCitationCoverage(answer, [chunkA, blackBoxDefinition]);
    assert.match(result, new RegExp(`\\[\\[CITE:${chunkA._id}\\]\\]`));
});

test("removes an unsupported factual line instead of returning it uncited", () => {
    const answer = "Black box testing uses neural networks to train deep learning models.";
    assert.equal(
        enforceCitationCoverage(answer, [chunkA, blackBoxDefinition]),
        "The retrieved document passages did not contain enough clearly supported information to answer this question."
    );
});

test("removes stale or unknown citation tokens", () => {
    const answer = "Old statement. [[CITE:aaaaaaaaaaaaaaaaaaaaaaaa]]";
    assert.equal(
        enforceCitationCoverage(answer, [chunkA, blackBoxDefinition]),
        "The retrieved document passages did not contain enough clearly supported information to answer this question."
    );
});

test("keeps headings while ensuring factual lines have citations", () => {
    const answer = `**Black Box Testing**\n\nIt checks application functionality according to customer needs. [[CITE:${blackBoxDefinition._id}]]`;
    const result = enforceCitationCoverage(answer, [chunkA, blackBoxDefinition]);
    assert.match(result, /^\*\*Black Box Testing\*\*/);
    assert.match(result, new RegExp(`\\[\\[CITE:${blackBoxDefinition._id}\\]\\]`));
});

test("keeps only the manual-testing point explicitly linked to Black Box method", () => {
    const answer = [
        `It does not require programming knowledge while using the Black Box method. [[CITE:${chunkB._id}]]`,
        `It is used to test dynamically changing GUI designs. [[CITE:${chunkB._id}]]`,
        `It is cost-effective. [[CITE:${chunkB._id}]]`
    ].join("\n");

    const result = enforceCitationCoverage(answer, [chunkB], {
        question: "What are the advantages of Black Box Testing?"
    });

    assert.match(result, /programming knowledge/i);
    assert.doesNotMatch(result, /dynamically changing GUI/i);
    assert.doesNotMatch(result, /cost-effective/i);
    assert.equal((result.match(/\[\[CITE:/g) || []).length, 1);
});

test("returns insufficient-evidence response when no subtype-specific advantage is present", () => {
    const genericManualTestingChunk = {
        _id: "6b1534ac7c6ad0ba12bda7d2",
        text: "Advantages of Manual Testing. It is cost-effective. It is easy to learn."
    };

    const result = enforceCitationCoverage(
        `It is cost-effective. [[CITE:${genericManualTestingChunk._id}]]`,
        [genericManualTestingChunk],
        { question: "What are the advantages of Black Box Testing?" }
    );

    assert.equal(
        result,
        "The retrieved document passages did not contain enough clearly supported information to answer this question."
    );
});

test("recognizes hyphenated Black-Box references in source text", () => {
    const hyphenatedChunk = {
        _id: "6b1534ac7c6ad0ba12bda7d3",
        text: "Black-box testing is performed by a test engineer. The source code is hidden from the tester."
    };
    const answer = `Black-box testing is performed by a test engineer. [[CITE:${hyphenatedChunk._id}]]`;
    const result = enforceCitationCoverage(answer, [hyphenatedChunk], {
        question: "What is Black-Box Testing?"
    });
    assert.match(result, new RegExp(`\\[\\[CITE:${hyphenatedChunk._id}\\]\\]`));
});
