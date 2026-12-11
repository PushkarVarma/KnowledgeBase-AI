import test from "node:test";
import assert from "node:assert/strict";

import {
    detectQuestionIntent,
    rerankCandidates
} from "../src/services/rag/retrievalRanking.js";

const whiteBoxChunk = {
    _id: "white-box-page-18",
    pageNumber: 18,
    documentName: "STM_Unit 1_.pdf",
    score: 0.86,
    text: "White-box testing. The white box testing is done by the developer, who checks every line of code before handing it to the test engineer. Since the code is visible during testing, it is known as white box testing."
};

const blackBoxChunk = {
    _id: "black-box-page-19",
    pageNumber: 19,
    documentName: "STM_Unit 1_.pdf",
    score: 0.86,
    text: "Black box testing. Black box testing is done by a test engineer to check the functionality of an application or software according to customer or client needs. The code is not visible while performing this testing."
};

const manualAdvantagesChunk = {
    _id: "manual-advantages-page-21",
    pageNumber: 21,
    documentName: "STM_Unit 1_.pdf",
    score: 0.91,
    text: "Advantages of Manual Testing. It does not require programming knowledge while using the Black box method. It is used to test dynamically changing GUI designs. Testers interact with software as real users to discover usability and user interface issues. It is cost-effective and easy to learn for new testers."
};

const manualTypesChunk = {
    _id: "manual-types-page-17",
    pageNumber: 17,
    documentName: "STM_Unit 1_.pdf",
    score: 0.80,
    text: "Types of Manual Testing. White Box Testing. Black Box Testing. Gray Box Testing."
};

test("detects definition and section intents", () => {
    assert.equal(detectQuestionIntent("What is Black Box Testing?"), "definition");
    assert.equal(detectQuestionIntent("What are the advantages of Black Box Testing?"), "advantages");
    assert.equal(detectQuestionIntent("What are the types of manual testing?"), "types");
});

test("ranks the exact Black Box definition above a broadly related manual-testing passage", () => {
    const results = rerankCandidates(
        [manualAdvantagesChunk, whiteBoxChunk, blackBoxChunk],
        "What is Black Box Testing?",
        3
    );

    assert.equal(results[0]._id, "black-box-page-19");
});

test("ranks a relevant advantages section above a general definition", () => {
    const results = rerankCandidates(
        [blackBoxChunk, manualAdvantagesChunk, whiteBoxChunk],
        "What are the advantages of Black Box Testing?",
        3
    );

    assert.equal(results[0]._id, "manual-advantages-page-21");
});

test("ranks manual testing classification content for a types question", () => {
    const results = rerankCandidates(
        [whiteBoxChunk, blackBoxChunk, manualTypesChunk],
        "What are the types of manual testing?",
        3
    );

    assert.equal(results[0]._id, "manual-types-page-17");
});

test("does not treat an example.com test value as an examples-intent heading", () => {
    const weakChunk = {
        _id: "sign-in-validation-fragment",
        score: 0.8334888219833374,
        text: `a password The form identifies the required email field.
            Invalid email format Enter "alex.example.com".
            The form rejects the malformed email address. Both fields empty.
            Select Sign In without entering values. Required-field validation is displayed.
            Common design techniques include equivalence partitioning.`
    };

    const exactChunk = {
        _id: "incorrect-password-example",
        score: 0.8260898590087891,
        text: `SOFTWARE TESTING FIELD GUIDE. Black Box Testing.
            Example: sign-in form. A registered user with the correct credentials
            reaches the dashboard. Incorrect password: registered email and
            incorrect password. Access is denied and an error message is shown.
            Missing email is rejected.`
    };

    const results = rerankCandidates(
        [weakChunk, exactChunk],
        "For the sign-in form example, what should happen when a registered user enters an incorrect password?",
        2
    );

    assert.equal(results[0]._id, "incorrect-password-example");
    assert.equal(results[0].intentScore, 1);
    assert.equal(results[1].intentScore, 0);
});

test("keeps vector similarity as a ranking signal for general questions", () => {
    const highSemantic = {
        _id: "semantic-match",
        score: 0.99,
        text: "Application testing checks whether the software meets the stated requirements."
    };
    const weakSemantic = {
        _id: "weak-semantic-match",
        score: 0.20,
        text: "An unrelated paragraph about source code repositories and deployment pipelines."
    };

    const results = rerankCandidates(
        [weakSemantic, highSemantic],
        "How does application testing work?",
        2
    );

    assert.equal(results[0]._id, "semantic-match");
});

test("returns no results for an empty candidate list", () => {
    assert.deepEqual(rerankCandidates([], "What is testing?", 5), []);
});

test("rejects an invalid final result limit", () => {
    assert.throws(
        () => rerankCandidates([blackBoxChunk], "What is Black Box Testing?", 0),
        /positive integer/
    );
});
