import test from "node:test";
import assert from "node:assert/strict";

import {
    GREETING_RESPONSE,
    isSimpleGreeting,
    isGreetingAssistantReply,
    removeGreetingMessagesFromHistory
} from "../src/services/rag/messageIntent.js";

test("recognizes common standalone greetings", () => {
    for (const greeting of [
        "hi",
        "HI!",
        "Hello.",
        "hlo",
        "hai",
        "hey there",
        "good morning",
        "how are you?"
    ]) {
        assert.equal(isSimpleGreeting(greeting), true, `${greeting} should be recognized`);
    }
});

test("does not classify a document question as a greeting", () => {
    for (const message of [
        "Hi, explain RAG.",
        "Hello, what is Black Box Testing?",
        "Hey, compare these testing methods.",
        "What does the word hello mean in this document?",
        "hlo can you help me understand this PDF?"
    ]) {
        assert.equal(isSimpleGreeting(message), false, `${message} must go through RAG`);
    }
});

test("recognizes the exact static greeting reply", () => {
    assert.equal(isGreetingAssistantReply(GREETING_RESPONSE), true);
    assert.equal(isGreetingAssistantReply("A greeting from the document."), false);
});

test("removes greeting exchanges from context but preserves document discussion", () => {
    const messages = [
        { role: "user", content: "Explain Gray Box Testing." },
        { role: "assistant", content: "Gray Box Testing uses partial internal knowledge." },
        { role: "user", content: "hlo" },
        { role: "assistant", content: GREETING_RESPONSE },
        { role: "user", content: "What are its advantages?" }
    ];

    const filtered = removeGreetingMessagesFromHistory(messages);

    assert.deepEqual(filtered, [
        messages[0],
        messages[1],
        messages[4]
    ]);
});
