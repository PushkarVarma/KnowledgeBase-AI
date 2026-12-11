
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { Binary } from "mongodb";

const expectedVectorBytes =
    2 + (env.EMBEDDING_DIMENSIONS * 4);


const documentChunkSchema = new mongoose.Schema({

    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    knowledgeBaseId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "KnowledgeBase",
        required: true
    },

    documentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Document",
        required: true
    },

    chunkIndex: {
        type: Number,
        required: true,
        min: 0
    },

    pageNumber: {
        type: Number,
        min: 1,
        default: null
    },

    text: {
        type: String,
        required: true,
        minlength: 1
    },

    // BSON Binary Float32 Vector
    embedding: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      select: false,

      validate: {
          validator: (value) => {
              return (
                  value instanceof Binary &&
                  value.sub_type === 9 &&
                  value.buffer.length === expectedVectorBytes
              );
          },
          message: "Embedding must be a valid BSON Binary Float32 vector."
      }
    },

    embeddingModel: {
        type: String,
        required: true,
        trim: true
    },

    embeddingDimensions: {
        type: Number,
        required: true,
        default: env.EMBEDDING_DIMENSIONS
    }

}, {
    timestamps: true
});


// Prevent duplicate chunks within a document
documentChunkSchema.index(
    {
        ownerId: 1,
        knowledgeBaseId: 1,
        documentId: 1,
        chunkIndex: 1
    },
    {
        unique: true
    }
);


export default mongoose.model(
    "DocumentChunk",
    documentChunkSchema
);
