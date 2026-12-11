import test from "node:test";
import assert from "node:assert/strict";

import { detectNarrowTopicScope, enforceCitationCoverage } from "../src/services/rag/citationCoverage.js";

const sectionChunk = {
    _id: "6b180ff5de450c30e9ee2d91",
    text: `4. Gray Box Testing and method comparison
Gray Box Testing combines selected knowledge of the internal design with testing of externally visible behaviour. The tester has partial knowledge of the system, such as its architecture, database structure, API contract, or high-level processing flow.

The purpose is to design stronger tests by using both external behaviour and selected internal information.`
};

test("does not narrow a question that compares multiple testing methods", () => {
    assert.equal(
        detectNarrowTopicScope("When should a team choose Black Box, White Box, or Gray Box Testing?"),
        null
    );
});

test("keeps supported White Box detail in a three-method comparison", () => {
    const chunk = {
        _id: "6b180ff5de450c30e9ee2d92",
        text: `4. Gray Box Testing and method comparison
How to choose a method
Choose Black Box Testing when the primary goal is to validate requirements and user-visible behaviour. Choose White Box Testing when internal logic, branch behaviour, or code-level risks need direct examination. Choose Gray Box Testing when limited architecture or data knowledge can make an external test more targeted.`
    };
    const answer = `* A team should choose White Box Testing when internal logic, branch behaviour, or code-level risks need direct examination. [[CITE:${chunk._id}]]`;
    const result = enforceCitationCoverage(answer, [chunk], {
        question: "When should a team choose Black Box, White Box, or Gray Box Testing?"
    });
    assert.match(result, /White Box Testing when internal logic/i);
    assert.match(result, new RegExp(`\\[\\[CITE:${chunk._id}\\]\\]`));
});

test("keeps follow-up sentences in a section headed by the requested method", () => {
    const answer = `* The tester has partial knowledge of the system, such as its architecture, database structure, API contract, or high-level processing flow. [[CITE:${sectionChunk._id}]]`;
    const result = enforceCitationCoverage(answer, [sectionChunk], {
        question: "How does Gray Box Testing use knowledge of a system's internal design?"
    });
    assert.match(result, /partial knowledge of the system/i);
    assert.match(result, new RegExp(`\\[\\[CITE:${sectionChunk._id}\\]\\]`));
});

test("keeps design-technique bullets in a chunk with the matching scope reminder", () => {
    const chunk = {
        _id: "6b180ff5de450c30e9ee2d8e",
        text: `Common design techniques
• Equivalence partitioning: Divide input values into groups expected to behave similarly; select representative values from each group.
• Boundary value analysis: Test values at, just below, and just above an input limit.
• Decision table testing: Organize combinations of conditions and the expected action for each combination.
• State transition testing: Check how the application behaves as it moves between defined states.

Scope reminder
Black Box Testing does not mean that the tester has no requirements or expected results.`
    };
    const answer = `* Boundary value analysis tests values at, just below, and just above an input limit. [[CITE:${chunk._id}]]`;
    const result = enforceCitationCoverage(answer, [chunk], {
        question: "What are the four common design techniques listed for Black Box Testing?"
    });
    assert.match(result, /Boundary value analysis/i);
});
