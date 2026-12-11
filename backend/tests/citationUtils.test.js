 import test from "node:test";
import assert from "node:assert/strict";

import {
    normalizeAnswerCitations,
    removeCitationMarkup
} from "../src/services/rag/citationUtils.js";

const chunkOne = { _id: "6b1534ac7c6ad0ba12bda7e8" };
const chunkTwo = { _id: "6b1534ac7c6ad0ba12bda7d0" };


test("keeps valid source labels from the current retrieval", () => {
    const answer = "CI merges changes. [Source 1]\nBuilds run tests. [Source 2]";

    assert.equal(
        normalizeAnswerCitations(answer, [chunkOne, chunkTwo]),
        answer
    );
});


test("converts current internal chunk tokens into current source labels", () => {
    const answer = "Plan is defined. [[CITE:6b1534ac7c6ad0ba12bda7e8]]";

    assert.equal(
        normalizeAnswerCitations(answer, [chunkOne, chunkTwo]),
        "Plan is defined. [Source 1]"
    );
});


test("handles the older grouped CITE-token format", () => {
    const answer = "Plan and code. [[CITE:6b1534ac7c6ad0ba12bda7e8], [CITE:6b1534ac7c6ad0ba12bda7d0]]";

    assert.equal(
        normalizeAnswerCitations(answer, [chunkOne, chunkTwo]),
        "Plan and code. [Source 1], [Source 2]"
    );
});


test("removes source numbers that are outside the current source list", () => {
    const answer = "Supported point. [Source 1]\nInvalid point. [Source 9]";

    assert.equal(
        normalizeAnswerCitations(answer, [chunkOne]),
        "Supported point. [Source 1]\nInvalid point."
    );
});


test("removes duplicate citation labels on the same line", () => {
    const answer = "Supported point. [Source 1] [Source 1]";

    assert.equal(
        normalizeAnswerCitations(answer, [chunkOne]),
        "Supported point. [Source 1]"
    );
});


test("does not preserve tokens from chunks outside the current retrieval", () => {
    const answer = "Old point. [[CITE:aaaaaaaaaaaaaaaaaaaaaaaa]] [Source 4]";

    assert.equal(normalizeAnswerCitations(answer, [chunkOne]), "Old point.");
});


test("strips citations from previous conversation history", () => {
    const previousAnswer = "First claim. [Source 1] Second claim. [[CITE:6b1534ac7c6ad0ba12bda7e8]]";

    assert.equal(
        removeCitationMarkup(previousAnswer),
        "First claim. Second claim."
    );
});
