const GREETING_RESPONSE = "Hello! I'm your KnowledgeBase AI assistant. You can ask me questions about the documents in this knowledge base.";

const GREETING_MESSAGES = new Set([
    "hi",
    "hii",
    "hiii",
    "hello",
    "helloo",
    "hey",
    "heyy",
    "hlo",
    "hai",
    "namaste",
    "howdy",
    "yo",
    "good morning",
    "good afternoon",
    "good evening",
    "good night",
    "how are you",
    "how are you doing",
    "hi there",
    "hello there",
    "hey there"
]);

const normalizeMessage = (value) => String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/[.!?,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

// Only classify standalone greetings. Messages such as "Hi, explain RAG"
// must continue through the normal document-question-answering pipeline.
const isSimpleGreeting = (message) =>
    GREETING_MESSAGES.has(normalizeMessage(message));

const isGreetingAssistantReply = (message) =>
    normalizeMessage(message) === normalizeMessage(GREETING_RESPONSE);

// Keep greeting exchanges in MongoDB for chat history, but do not pass them
// to query rewriting as evidence or as the latest subject of a follow-up.
const removeGreetingMessagesFromHistory = (messages = []) => {
    if (!Array.isArray(messages)) return [];

    return messages.filter((message) => {
        if (message?.role === "user" && isSimpleGreeting(message.content)) {
            return false;
        }

        if (message?.role === "assistant" && isGreetingAssistantReply(message.content)) {
            return false;
        }

        return true;
    });
};

export {
    GREETING_RESPONSE,
    isSimpleGreeting,
    isGreetingAssistantReply,
    removeGreetingMessagesFromHistory
};
