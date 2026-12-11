import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { search, ask, getConversationHistory, listConversations } from "../controllers/retrievalController.js";

const router = express.Router();

// Both retrieval endpoints require an authenticated user.
router.post("/:knowledgeBaseId/search", protect, search);
router.post("/:knowledgeBaseId/ask", protect, ask);

// Retrieve a saved conversation and its messages.
router.get(
  "/:knowledgeBaseId/conversations/:conversationId",
  protect,
  getConversationHistory
);

router.get(
    "/:knowledgeBaseId/conversations",
    protect,
    listConversations
);

export default router; 