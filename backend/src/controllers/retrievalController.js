import mongoose from "mongoose";

import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import KnowledgeBase from "../models/KnowledgeBase.js";

import {
    retrieveRelevantChunks
} from "../services/rag/retrievalService.js";

import {
    generateGroundedAnswer
} from "../services/rag/answerGenerationService.js";

import {
    GREETING_RESPONSE,
    isSimpleGreeting,
    removeGreetingMessagesFromHistory
} from "../services/rag/messageIntent.js";


// Convert model-generated chunk-ID citation tokens into source numbers
// belonging only to the current request.
const mapCitationTokensToSourceNumbers = (modelAnswer, sources) => {
    const sourceNumberByChunkId = new Map(
        sources.map((source) => [
            String(source.chunkId).toLowerCase(),
            source.sourceNumber
        ])
    );

    // Remove legacy [Source N] labels. They may refer to an earlier turn.
    const answerWithoutLegacyCitations = modelAnswer.replace(
        /\[Source\s+\d+\]/gi,
        ""
    );

    // Only tokens matching a chunk retrieved in this request are accepted.
    const answerWithCurrentCitations = answerWithoutLegacyCitations.replace(
        /\[\[CITE:([a-f\d]{24})\]\]/gi,
        (token, chunkId) => {
            const sourceNumber = sourceNumberByChunkId.get(chunkId.toLowerCase());

            return sourceNumber
                ? `[Source ${sourceNumber}]`
                : "";
        }
    );

    // Remove malformed or unknown citation tokens rather than exposing them.
    return answerWithCurrentCitations
        .replace(/\[\[CITE:[^\]]+\]\]/gi, "")
        .replace(/[ \t]{2,}/g, " ")
        .replace(/[ \t]+\n/g, "\n")
        .trim();
};


// Build the source list once, in the same order used by the generation prompt.
const buildSources = (chunks) => {
    const citableChunks = chunks.filter(
        (chunk) =>
            chunk &&
            chunk._id &&
            typeof chunk.text === "string" &&
            chunk.text.trim()
    );

    return citableChunks.map((chunk, index) => ({
        sourceNumber: index + 1,
        documentId: chunk.documentId,
        chunkId: chunk._id,
        documentName: chunk.documentName || "Unknown document",
        pageNumber: chunk.pageNumber ?? null,
        snippet: chunk.text.slice(0, 500),
        // `score` is the final hybrid ranking score. Keep the raw Atlas score
        // separately so clients can inspect the ranking details when needed.
        score: chunk.score ?? chunk.rerankScore ?? null,
        rerankScore: chunk.rerankScore ?? chunk.score ?? null,
        vectorScore: chunk.vectorScore ?? chunk.score ?? null,
        lexicalScore: chunk.lexicalScore ?? null,
        vectorRank: chunk.vectorRank ?? null
    }));
};


// Search the selected knowledge base and return matching document chunks.
const search = async (req, res) => {
    try {
        const { question, limit } = req.body || {};

        const retrievalResult = await retrieveRelevantChunks({
            question,
            ownerId: req.user.id,
            knowledgeBaseId: req.params.knowledgeBaseId,
            conversationHistory: [],
            limit
        });

        return res.status(200).json({
            success: true,
            message: retrievalResult.resultCount > 0
                ? "Relevant document chunks retrieved successfully."
                : "No relevant document chunks were found.",
            data: {
                question: retrievalResult.question,
                retrievalQuery: retrievalResult.retrievalQuery,
                resultCount: retrievalResult.resultCount,
                candidateCount: retrievalResult.candidateCount,
                chunks: retrievalResult.results
            }
        });

    } catch (error) {
        console.error("[RETRIEVAL] Error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to retrieve relevant document chunks."
        });

    }
};


// Retrieve relevant chunks, generate an answer, and save the conversation.
const ask = async (req, res) => {
    try {
        const { question, limit, conversationId } = req.body || {};

        const ownerId = req.user.id;
        const knowledgeBaseId = req.params.knowledgeBaseId;

        if (typeof question !== "string" || !question.trim()) {
            return res.status(400).json({
                success: false,
                message: "A valid question is required."
            });
        }

        const trimmedQuestion = question.trim();
        const simpleGreeting = isSimpleGreeting(trimmedQuestion);

        // Greetings bypass retrieval, so validate knowledge-base ownership here
        // before creating or writing to a conversation.
        if (simpleGreeting) {
            if (!mongoose.isValidObjectId(knowledgeBaseId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid knowledge base ID."
                });
            }

            const knowledgeBaseExists = await KnowledgeBase.exists({
                _id: knowledgeBaseId,
                ownerId
            });

            if (!knowledgeBaseExists) {
                return res.status(404).json({
                    success: false,
                    message: "Knowledge base not found."
                });
            }
        }

        // STEP 1: Find or create the conversation.
        let conversation;

        if (conversationId) {
            if (!mongoose.isValidObjectId(conversationId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid conversation ID."
                });
            }

            conversation = await Conversation.findOne({
                _id: conversationId,
                ownerId,
                knowledgeBaseId
            });

            if (!conversation) {
                return res.status(404).json({
                    success: false,
                    message: "Conversation not found in this knowledge base."
                });
            }
        } else {
            conversation = await Conversation.create({
                ownerId,
                knowledgeBaseId,
                // Do not title a new conversation "hi" or "hello".
                ...(simpleGreeting ? {} : { title: trimmedQuestion.slice(0, 160) })
            });
        }


        // STEP 2: Load previous messages BEFORE saving the current question.
        // A greeting does not need history. For normal questions, remove saved
        // greeting exchanges so a casual "hi" does not replace the previous
        // document topic used to resolve a later follow-up question.
        let conversationHistory = [];

        if (!simpleGreeting) {
            const previousMessages = await Message.find({
                ownerId,
                conversationId: conversation._id
            })
                .sort({ createdAt: -1 })
                .limit(10)
                .select("role content")
                .lean();

            conversationHistory = removeGreetingMessagesFromHistory(
                previousMessages.reverse()
            );
        }


        // STEP 3: Save the user's current question.
        await Message.create({
            ownerId,
            conversationId: conversation._id,
            role: "user",
            content: trimmedQuestion
        });

        // STEP 3A: Respond to a standalone greeting without invoking any RAG
        // services. Persist the reply so it appears in saved conversation history.
        if (simpleGreeting) {
            await Message.create({
                ownerId,
                conversationId: conversation._id,
                role: "assistant",
                content: GREETING_RESPONSE,
                sources: []
            });

            conversation.updatedAt = new Date();
            await conversation.save();

            return res.status(200).json({
                success: true,
                message: "Greeting response returned successfully.",
                data: {
                    conversationId: conversation._id,
                    question: trimmedQuestion,
                    retrievalQuery: null,
                    answer: GREETING_RESPONSE,
                    resultCount: 0,
                    candidateCount: 0,
                    sources: [],
                    isGreeting: true
                }
            });
        }


        // STEP 4: Retrieve relevant document chunks using conversation context.
        // This includes query rewriting, query embedding, Atlas search, and reranking.
        const retrievalResult = await retrieveRelevantChunks({
            question,
            ownerId,
            knowledgeBaseId,
            conversationHistory,
            limit
        });


        // STEP 5: Handle the case where no relevant chunks are found.
        if (retrievalResult.resultCount === 0) {
            const answer =
                "I couldn't find enough relevant information in the uploaded documents to answer this question.";

            await Message.create({
                ownerId,
                conversationId: conversation._id,
                role: "assistant",
                content: answer,
                sources: []
            });

            conversation.updatedAt = new Date();
            await conversation.save();

            return res.status(200).json({
                success: true,
                message: "No relevant information was found in this knowledge base.",
                data: {
                    conversationId: conversation._id,
                    question: retrievalResult.question,
                    answer,
                    resultCount: 0,
                    sources: []
                }
            });
        }


        // STEP 6: Build the current request's source map.
        // Its ordering matches the retrieved chunks sent to Gemini.
        const sources = buildSources(retrievalResult.results);


        // STEP 7: Generate the answer using current chunks and prior context.
        const modelAnswer = await generateGroundedAnswer({
            // Use the same standalone question that was used to retrieve the
            // evidence. This prevents generation from reinterpreting an ordinal
            // or pronoun differently from the retrieval step.
            question: retrievalResult.retrievalQuery || retrievalResult.question,
            chunks: retrievalResult.results,
            conversationHistory
        });

        // Convert valid chunk-ID tokens into current-turn [Source N] labels.
        // Any old, malformed, or unrecognized citations are discarded.
        const answer = mapCitationTokensToSourceNumbers(modelAnswer, sources);

        if (!/\[Source\s+\d+\]/i.test(answer)) {
            console.warn(
                "[RAG CITATIONS] Gemini did not return any valid current-turn citations."
            );
        }


        // STEP 8: Prepare source references for persistence.
        const savedSources = sources.map((source) => ({
            documentId: source.documentId,
            chunkId: source.chunkId,
            fileName: source.documentName,
            pageNumber: source.pageNumber,
            snippet: source.snippet,
            // Message schema stores the final ranking score.
            score: source.score
        }));


        // STEP 9: Save the assistant's final answer and its source references.
        await Message.create({
            ownerId,
            conversationId: conversation._id,
            role: "assistant",
            content: answer,
            sources: savedSources
        });

        conversation.updatedAt = new Date();
        await conversation.save();


        // STEP 10: Return the answer with citations mapped to this request only.
        return res.status(200).json({
            success: true,
            message: "Answer generated successfully from your documents.",
            data: {
                conversationId: conversation._id,
                question: retrievalResult.question,
                retrievalQuery: retrievalResult.retrievalQuery,
                answer,
                resultCount: retrievalResult.resultCount,
                candidateCount: retrievalResult.candidateCount,
                sources
            }
        });

    } catch (error) {
        console.error("[RAG ANSWER] Error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to generate an answer from the uploaded documents."
        });

    }
};


// Retrieve a conversation and its saved messages.
const getConversationHistory = async (req, res) => {
    try {
        const { knowledgeBaseId, conversationId } = req.params;
        const ownerId = req.user.id;

        if (
            !mongoose.isValidObjectId(knowledgeBaseId) ||
            !mongoose.isValidObjectId(conversationId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid knowledge base ID or conversation ID."
            });
        }

        const conversation = await Conversation.findOne({
            _id: conversationId,
            ownerId,
            knowledgeBaseId
        }).lean();

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found in this knowledge base."
            });
        }

        const messages = await Message.find({
            conversationId: conversation._id,
            ownerId
        })
            .sort({ createdAt: 1 })
            .lean();

        return res.status(200).json({
            success: true,
            message: "Conversation history retrieved successfully.",
            data: {
                conversation: {
                    id: conversation._id,
                    title: conversation.title,
                    knowledgeBaseId: conversation.knowledgeBaseId,
                    createdAt: conversation.createdAt,
                    updatedAt: conversation.updatedAt
                },
                messages
            }
        });

    } catch (error) {
        console.error("[CONVERSATION HISTORY] Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve conversation history."
        });
    }
};


// List recent conversations in the selected knowledge base.
const listConversations = async (req, res) => {
    try {
        const { knowledgeBaseId } = req.params;
        const ownerId = req.user.id;

        if (!mongoose.isValidObjectId(knowledgeBaseId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid knowledge base ID."
            });
        }

        const conversations = await Conversation.find({
            ownerId,
            knowledgeBaseId
        })
            .select("_id title createdAt updatedAt")
            .sort({ updatedAt: -1 })
            .limit(20)
            .lean();

        return res.status(200).json({
            success: true,
            message: "Conversations retrieved successfully.",
            data: {
                conversations
            }
        });

    } catch (error) {
        console.error("[CONVERSATIONS] Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve conversations."
        });
    }
};


export {
    search,
    ask,
    getConversationHistory,
    listConversations
};
