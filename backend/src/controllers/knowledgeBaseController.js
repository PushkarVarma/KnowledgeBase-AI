
import {
    createKnowledgeBase,
    getKnowledgeBases,
    getKnowledgeBase,
    updateKnowledgeBase,
    deleteKnowledgeBase
} from "../services/knowledgeBaseService.js";


// Create
const create = async (req, res) => {
    try {

        const { name, description } = req.body;

        if (!name || typeof name !== "string") {
            return res.status(400).json({
                success: false,
                message: "Knowledge base name is required"
            });
        }

        if (name.trim().length < 2 || name.trim().length > 100) {
            return res.status(400).json({
                success: false,
                message: "Name must contain between 2 and 100 characters"
            });
        }

        if (description && typeof description !== "string") {
            return res.status(400).json({
                success: false,
                message: "Description must be a string"
            });
        }

        if (description && description.length > 500) {
            return res.status(400).json({
                success: false,
                message: "Description cannot exceed 500 characters"
            });
        }

        const knowledgeBase = await createKnowledgeBase(
            req.user.id,
            name,
            description
        );

        return res.status(201).json({
            success: true,
            message: "Knowledge base created successfully",
            data: {
                knowledgeBase
            }
        });

    } catch (error) {

        console.error(error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to create knowledge base"
        });
    }
};


// Get all
const getAll = async (req, res) => {
    try {

        const knowledgeBases = await getKnowledgeBases(req.user.id);

        return res.status(200).json({
            success: true,
            data: {
                knowledgeBases
            }
        });

    } catch (error) {

        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch knowledge bases"
        });
    }
};


// Get one
const getOne = async (req, res) => {
    try {

        const knowledgeBase = await getKnowledgeBase(
            req.user.id,
            req.params.knowledgeBaseId
        );

        return res.status(200).json({
            success: true,
            data: {
                knowledgeBase
            }
        });

    } catch (error) {

        console.error(error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to fetch knowledge base"
        });
    }
};


// Update
const update = async (req, res) => {
    try {

        const { name, description } = req.body;

        const updateData = {};

        if (name !== undefined) {

            if (
                typeof name !== "string" ||
                name.trim().length < 2 ||
                name.trim().length > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid knowledge base name"
                });
            }

            updateData.name = name.trim();
        }

        if (description !== undefined) {

            if (
                typeof description !== "string" ||
                description.length > 500
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid description"
                });
            }

            updateData.description = description.trim();
        }

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update"
            });
        }

        const knowledgeBase = await updateKnowledgeBase(
            req.user.id,
            req.params.knowledgeBaseId,
            updateData
        );

        return res.status(200).json({
            success: true,
            message: "Knowledge base updated successfully",
            data: {
                knowledgeBase
            }
        });

    } catch (error) {

        console.error(error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to update knowledge base"
        });
    }
};


// Delete
const remove = async (req, res) => {
    try {

        await deleteKnowledgeBase(
            req.user.id,
            req.params.knowledgeBaseId
        );

        return res.status(200).json({
            success: true,
            message: "Knowledge base deleted successfully"
        });

    } catch (error) {

        console.error(error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to delete knowledge base"
        });
    }
};


export {
    create,
    getAll,
    getOne,
    update,
    remove
};
