
import express from "express";

import {
    register,
    login,
    getMe,
    logout
} from "../controllers/authController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();


// Public routes
router.post("/register", register);
router.post("/login", login);


// Protected route
router.get("/me", protect, getMe);

// Logout is allowed even when the token has expired
router.post("/logout", logout);


export default router;
