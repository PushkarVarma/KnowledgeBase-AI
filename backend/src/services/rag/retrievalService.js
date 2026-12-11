import mongoose from "mongoose";

import KnowledgeBase from "../../models/KnowledgeBase.js";
import Document from "../../models/Document.js";
import DocumentChunk from "../../models/DocumentChunk.js";

import {
    generateQueryEmbedding,
    EMBEDDING_DIMENSIONS
} from "./embeddingService.js";

import {
    rewriteRetrievalQuery
} from "./answerGenerationService.js";

import { rerankCandidates } from "./retrievalRanking.js";


// This must match the Vector Search index name created in MongoDB Atlas.
const VECTOR_INDEX_NAME = "vector_index";

const DEFAULT_RESULT_LIMIT = 5;
const MAX_RESULT_LIMIT = 20;

const createError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};


// Keep a wider vector candidate pool so the local hybrid reranker can compare
// more than the first few semantically similar chunks.
const CANDIDATE_MULTIPLIER = 6;
const MIN_CANDIDATE_LIMIT = 30;
const MAX_CANDIDATE_LIMIT = 100;


const retrieveRelevantChunks = async ({
    question,
    ownerId,
    knowledgeBaseId,
    conversationHistory = [],
    limit = DEFAULT_RESULT_LIMIT
}) => {
    if (typeof question !== "string" || !question.trim()) {
        throw createError("A question is required.", 400);
    }

    if (
        !mongoose.isValidObjectId(ownerId) ||
        !mongoose.isValidObjectId(knowledgeBaseId)
    ) {
        throw createError("Invalid user or knowledge base ID.", 400);
    }

    if (
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > MAX_RESULT_LIMIT
    ) {
        throw createError(
            `Result limit must be between 1 and ${MAX_RESULT_LIMIT}.`,
            400
        );
    }

    const authenticatedOwnerId = new mongoose.Types.ObjectId(ownerId);
    const requestedKnowledgeBaseId = new mongoose.Types.ObjectId(knowledgeBaseId);
    const originalQuestion = question.trim();


    // Stage 1: Confirm that the selected knowledge base belongs to the user.
    const knowledgeBase = await KnowledgeBase.findOne({
        _id: requestedKnowledgeBaseId,
        ownerId: authenticatedOwnerId
    })
        .select("_id")
        .lean();

    if (!knowledgeBase) {
        throw createError("Knowledge base not found.", 404);
    }


    // Stage 2: Rewrite contextual follow-up questions when necessary.
    const retrievalQuery = await rewriteRetrievalQuery({
        question: originalQuestion,
        conversationHistory
    });


    // Stage 3: Generate the embedding for the search query.
    const queryVector = await generateQueryEmbedding(retrievalQuery);

    if (
        !Array.isArray(queryVector) ||
        queryVector.length !== EMBEDDING_DIMENSIONS ||
        !queryVector.every(Number.isFinite)
    ) {
        throw new Error("The query embedding has an invalid format.");
    }


    const candidateLimit = Math.min(
        Math.max(limit * CANDIDATE_MULTIPLIER, MIN_CANDIDATE_LIMIT),
        MAX_CANDIDATE_LIMIT
    );

    const numCandidates = Math.min(
        Math.max(candidateLimit * 20, 100),
        10000
    );


    // Stage 4: Run Atlas Vector Search and fetch the matching document metadata.
    const candidates = await DocumentChunk.aggregate([
        {
            $vectorSearch: {
                index: VECTOR_INDEX_NAME,
                path: "embedding",
                queryVector,
                numCandidates,
                limit: candidateLimit,
                filter: {
                    $and: [
                        { ownerId: authenticatedOwnerId },
                        { knowledgeBaseId: requestedKnowledgeBaseId }
                    ]
                }
            }
        },
        {
            $lookup: {
                from: Document.collection.name,
                localField: "documentId",
                foreignField: "_id",
                as: "document"
            }
        },
        {
            $unwind: "$document"
        },
        {
            $match: {
                "document.ownerId": authenticatedOwnerId,
                "document.knowledgeBaseId": requestedKnowledgeBaseId
            }
        },
        {
            $project: {
                _id: 1,
                text: 1,
                pageNumber: 1,
                chunkIndex: 1,
                documentId: 1,
                documentName: "$document.originalName",
                score: { $meta: "vectorSearchScore" }
            }
        }
    ]);


    // Stage 5: Apply the existing local hybrid reranker.
    const results = rerankCandidates(
        candidates,
        retrievalQuery,
        limit
    );

    return {
        question: originalQuestion,
        retrievalQuery,
        resultCount: results.length,
        candidateCount: candidates.length,
        results
    };
};


export {
    retrieveRelevantChunks
};
