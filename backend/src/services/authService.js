
import User from "../models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

// Generate JWT token
const generateToken = (userId) => {

    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is missing in environment variables");
    }

    const token = jwt.sign(
        { id: userId },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
    );

    return token;
};


// Register user
const registerUser = async (name, email, password) => {

    email = email.trim().toLowerCase();

    // Check whether user already exists
    const existingUser = await User.findOne({ email });

    if (existingUser) {
        const error = new Error("Email is already registered");
        error.statusCode = 409;
        throw error;
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create user
    const user = await User.create({
        name,
        email,
        passwordHash
    });

    // Generate token
    const token = generateToken(user._id.toString());

    return { user, token };
};


// Login user
const loginUser = async (email, password) => {

    email = email.trim().toLowerCase();

    // Find user and include passwordHash
    const user = await User.findOne({ email }).select("+passwordHash");

    if (!user) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
    }

    // Compare passwords
    const isPasswordCorrect = await bcrypt.compare(
        password,
        user.passwordHash
    );

    if (!isPasswordCorrect) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
    }

    const token = generateToken(user._id.toString());

    return { user, token };
};


// Get current user
const getCurrentUser = async (userId) => {

    const user = await User.findById(userId);

    if (!user) {
        const error = new Error("User not found");
        error.statusCode = 404;
        throw error;
    }

    return user;
};


export {
    registerUser,
    loginUser,
    getCurrentUser
};
