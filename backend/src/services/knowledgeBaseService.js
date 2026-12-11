
import mongoose from "mongoose";
import KnowledgeBase from "../models/KnowledgeBase.js";


const createError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};


// Validate ID
const validateId = (id) => {

    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw createError("Invalid knowledge base ID", 400);
    }
};


// Create knowledge base
const createKnowledgeBase = async (ownerId, name, description) => {

    const knowledgeBase = await KnowledgeBase.create({
        ownerId,
        name: name.trim(),
        description: description?.trim() || ""
    });

    return knowledgeBase;
};


// Get all knowledge bases of logged-in user
const getKnowledgeBases = async (ownerId) => {

    const knowledgeBases = await KnowledgeBase.find({
        ownerId
    }).sort({
        updatedAt: -1
    });

    return knowledgeBases;
};


// Get one knowledge base
const getKnowledgeBase = async (ownerId, knowledgeBaseId) => {

    validateId(knowledgeBaseId);

    const knowledgeBase = await KnowledgeBase.findOne({
        _id: knowledgeBaseId,
        ownerId
    });

    if (!knowledgeBase) {
        throw createError("Knowledge base not found", 404);
    }

    return knowledgeBase;
};


// Update knowledge base
const updateKnowledgeBase = async (
    ownerId,
    knowledgeBaseId,
    updateData
) => {

    validateId(knowledgeBaseId);

    const knowledgeBase = await KnowledgeBase.findOneAndUpdate(
        {
            _id: knowledgeBaseId,
            ownerId
        },
        updateData,
        {
            new: true,
            runValidators: true
        }
    );

    if (!knowledgeBase) {
        throw createError("Knowledge base not found", 404);
    }

    return knowledgeBase;
};


// Delete knowledge base
const deleteKnowledgeBase = async (ownerId, knowledgeBaseId) => {

    const knowledgeBase = await getKnowledgeBase(
        ownerId,
        knowledgeBaseId
    );

    await knowledgeBase.deleteOne();

    return true;
};


export {
    createKnowledgeBase,
    getKnowledgeBases,
    getKnowledgeBase,
    updateKnowledgeBase,
    deleteKnowledgeBase
};
