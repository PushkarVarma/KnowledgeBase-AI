import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    knowledgeBaseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "KnowledgeBase",
      required: true,
      index: true,
    },
    originalName: { type: String, required: true, trim: true, maxlength: 255 },
    storageKey: { type: String, required: true, unique: true },
    mimeType: { type: String, required: true, enum: ["application/pdf"] },
    sizeBytes: { type: Number, required: true, min: 1 },
    checksum: { type: String, required: true, lowercase: true, minlength: 64, maxlength: 64 },
    status: {
      type: String,
      enum: ["UPLOADED", "PROCESSING", "READY", "FAILED"],
      default: "UPLOADED",
      index: true,
    },
    pageCount: { type: Number, min: 0, default: 0 },
    chunkCount: { type: Number, min: 0, default: 0 },
    errorMessage: { type: String, default: "", maxlength: 1000 },
    processedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

documentSchema.index({ ownerId: 1, knowledgeBaseId: 1, createdAt: -1 });
documentSchema.index({ ownerId: 1, knowledgeBaseId: 1, checksum: 1 });

const Document = mongoose.models.Document || mongoose.model("Document", documentSchema);
export default Document;
