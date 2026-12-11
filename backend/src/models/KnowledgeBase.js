
import mongoose from "mongoose";

const knowledgeBaseSchema = new mongoose.Schema(
    {
        ownerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 100
        },

        description: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        }
    },
    { timestamps: true }
);


knowledgeBaseSchema.index({
    ownerId: 1,
    updatedAt: -1
});


const KnowledgeBase =
    mongoose.models.KnowledgeBase ||
    mongoose.model("KnowledgeBase", knowledgeBaseSchema);

export default KnowledgeBase;
