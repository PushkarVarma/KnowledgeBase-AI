
import express from "express";

import {
    create,
    getAll,
    getOne,
    update,
    remove
} from "../controllers/knowledgeBaseController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();


// All knowledge-base routes require login
router.use(protect);

router.post("/", create);
router.get("/", getAll);
router.get("/:knowledgeBaseId", getOne);
router.patch("/:knowledgeBaseId", update);
router.delete("/:knowledgeBaseId", remove);


export default router;

