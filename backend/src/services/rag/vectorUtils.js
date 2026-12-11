
import { Binary } from "mongodb";
import { env } from "../../config/env.js";


const convertEmbeddingToBinary = (embedding) => {

    // Validate embedding input
    if (!Array.isArray(embedding)) {
        throw new Error("Embedding must be an array.");
    }

    // Validate embedding dimensions
    if (embedding.length !== env.EMBEDDING_DIMENSIONS) {
        throw new Error(
            `Expected ${env.EMBEDDING_DIMENSIONS} dimensions, received ${embedding.length}.`
        );
    }

    // Validate numerical values
    const validValues = embedding.every(
        (value) => Number.isFinite(value)
    );

    if (!validValues) {
        throw new Error("Embedding contains invalid numerical values.");
    }

    // Convert JavaScript numbers into Float32 values
    const float32Embedding = new Float32Array(embedding);

    // Check values after Float32 conversion
    const validFloat32Values = Array.from(float32Embedding).every(
        (value) => Number.isFinite(value)
    );

    if (!validFloat32Values) {
        throw new Error("Invalid values found after Float32 conversion.");
    }

    // Convert Float32 array into BSON Binary Vector
    const binaryEmbedding = Binary.fromFloat32Array(
        float32Embedding
    );

    return binaryEmbedding;

};


export { convertEmbeddingToBinary };
