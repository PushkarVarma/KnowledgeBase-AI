// Lightweight ranking support for named software-testing subtypes.
// This is intentionally limited to Box Testing because the source set in this
// project distinguishes Black, White, and Gray Box Testing explicitly.

const getSpecificBoxTopic = (query) => {
    const match = String(query || "").match(/\b(black|white|gray|grey)[\s-]+box(?:[\s-]+testing)?\b/i);
    if (!match) return null;
    return match[1].toLowerCase() === "grey" ? "gray" : match[1].toLowerCase();
};

const hasSpecificBoxTopic = (query) => Boolean(getSpecificBoxTopic(query));

const calculateTopicMatchScore = (query, text) => {
    const topic = getSpecificBoxTopic(query);
    if (!topic) return 0;

    const content = String(text || "").toLowerCase();
    const exactTopic = new RegExp(`\\b${topic}[\\s-]+box[\\s-]+testing\\b`, "i");
    const methodReference = new RegExp(`\\b${topic}[\\s-]+box[\\s-]+method\\b`, "i");
    const shortReference = new RegExp(`\\b${topic}[\\s-]+box\\b`, "i");

    if (exactTopic.test(content)) return 1;
    if (methodReference.test(content)) return 0.7;
    if (shortReference.test(content)) return 0.55;
    return 0;
};

const calculateHybridScore = ({ query, vectorScore = 0, lexicalScore = 0, topicScore = 0 }) => {
    if (!hasSpecificBoxTopic(query)) {
        return (vectorScore * 0.85) + (lexicalScore * 0.15);
    }

    return (vectorScore * 0.65) + (lexicalScore * 0.20) + (topicScore * 0.15);
};

export {
    calculateHybridScore,
    calculateTopicMatchScore,
    getSpecificBoxTopic,
    hasSpecificBoxTopic
};
