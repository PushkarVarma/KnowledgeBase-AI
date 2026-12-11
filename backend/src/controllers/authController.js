
import {
    registerUser,
    loginUser,
    getCurrentUser
} from "../services/authService.js";


// Register
const register = async (req, res) => {
    try {

        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required fields"
            });
        }

        if (name.trim().length < 2 || name.trim().length > 80) {
            return res.status(400).json({
                success: false,
                message: "Name must contain between 2 and 80 characters"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters"
            });
        }

        const result = await registerUser(
            name.trim(),
            email,
            password
        );

        const user = result.user.toObject();
        delete user.passwordHash;

        res.cookie("token", result.token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        return res.status(201).json({
            success: true,
            message: "Registration successful",
            data: {
                user
            }
        });

    } catch (error) {

        console.error(error);

        const statusCode = error.statusCode || 500;

        return res.status(statusCode).json({
            success: false,
            message: statusCode === 500
                ? "Registration failed"
                : error.message
        });
    }
};


// Login
const login = async (req, res) => {
    try {

        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const result = await loginUser(email, password);

        const user = result.user.toObject();
        delete user.passwordHash;

        res.cookie("token", result.token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                user
            }
        });

    } catch (error) {

        console.error(error);

        const statusCode = error.statusCode || 500;

        return res.status(statusCode).json({
            success: false,
            message: statusCode === 500
                ? "Login failed"
                : error.message
        });
    }
};


// Get logged-in user
const getMe = async (req, res) => {
    try {

        const user = await getCurrentUser(req.user.id);

        return res.status(200).json({
            success: true,
            data: {
                user
            }
        });

    } catch (error) {

        console.error(error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to get user details"
        });
    }
};


// Logout
const logout = async (req, res) => {
    try {

        res.clearCookie("token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax"
        });

        return res.status(200).json({
            success: true,
            message: "Logged out successfully"
        });

    } catch (error) {

        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Logout failed"
        });
    }
};


export {
    register,
    login,
    getMe,
    logout
};
