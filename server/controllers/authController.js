const bcrypt = require("bcryptjs");
const User = require("../models/User");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { sendEmail } = require("../services/emailService");

const requestPasswordReset = async (req, res) => {
    const genericResponse = {
        message: "If an admin account exists for that email, password reset instructions will be sent.",
    };

    try {
        const normalizedEmail = String(req.body.email || "").trim().toLowerCase();
        if (!normalizedEmail) {
            return res.status(400).json({ message: "Please provide your email address." });
        }

        const user = await User.findOne({
            email: normalizedEmail,
            role: "admin",
            isActive: true,
        });
        if (!user) {
            return res.status(200).json(genericResponse);
        }

        const resetToken = crypto.randomBytes(32).toString("hex");
        const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");
        user.passwordResetToken = hashedToken;
        user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
        await user.save();

        const frontendUrl = (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/+$/, "");
        const resetUrl = `${frontendUrl}/#resetToken=${encodeURIComponent(resetToken)}`;

        try {
            await sendEmail({
                to: user.email,
                subject: "Reset your RISEN GYM password",
                text: `A password reset was requested for your RISEN GYM account. Use this link within 15 minutes: ${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
                html: `<p>A password reset was requested for your RISEN GYM account.</p><p><a href="${resetUrl}">Reset your password</a></p><p>This link expires in 15 minutes. If you did not request this, you can ignore this email.</p>`,
            });
        } catch (emailError) {
            await User.updateOne(
                { _id: user._id, passwordResetToken: hashedToken },
                { $unset: { passwordResetToken: 1, passwordResetExpires: 1 } }
            );
            console.error("Password reset email failed:", emailError.message);
        }

        return res.status(200).json(genericResponse);
    } catch (error) {
        console.error("Password reset request error:", error);
        return res.status(500).json({
            message: "Unable to process the password reset request. Please try again.",
        });
    }
};

const resetPassword = async (req, res) => {
    try {
        const { token, password, confirmPassword } = req.body;
        if (
            typeof token !== "string" ||
            typeof password !== "string" ||
            typeof confirmPassword !== "string" ||
            !token ||
            !password ||
            !confirmPassword
        ) {
            return res.status(400).json({ message: "Please provide the reset token and both password fields." });
        }

        if (password.length < 6) {
            return res.status(400).json({ message: "Password must be at least 6 characters." });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({ message: "Passwords do not match." });
        }

        const hashedToken = crypto.createHash("sha256").update(String(token)).digest("hex");
        const hashedPassword = await bcrypt.hash(password, 12);
        const user = await User.findOneAndUpdate(
            {
                passwordResetToken: hashedToken,
                passwordResetExpires: { $gt: new Date() },
                role: "admin",
                isActive: true,
            },
            {
                $set: { password: hashedPassword },
                $unset: { passwordResetToken: 1, passwordResetExpires: 1 },
            },
            { new: true }
        );

        if (!user) {
            return res.status(400).json({
                message: "This password reset link is invalid or has expired. Request a new one.",
            });
        }

        return res.status(200).json({ message: "Password reset successfully. You can now sign in." });
    } catch (error) {
        console.error("Password reset error:", error);
        return res.status(500).json({ message: "Unable to reset password. Please try again." });
    }
};

const registerUser = async(req, res)=> {
    try {
        const {firstName, lastName, email, password, phone} = req.body;

        //Validate required fields 
        if (!firstName || !lastName || !email || !password) {
            return res.status(400).json({
                message: "Please provide first name, last name, email, and password",
            });
        }
        //Check whether user already exists 
        const existingUser = await User.findOne({email});

        if(existingUser) {
            return res.status(400).json({
                message: "a user with this email already exists",
            });
        }
        //Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        //Create user
        const user = await User.create({
            firstName, 
            lastName,
            email,
            password: hashedPassword,
            phone,
        });
        res.status(201).json({
            message: "User registered successfully",
            user: {
                id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                role: user.role,
            },
        });

    } catch (error) {
        console.error("Registration error:", error);

        res.status(500).json({
            message: "Server error"
        });
    }       
}

const loginUser = async (req, res)=> {
    try {
        const {email, password} = req.body;
        // validate required fields 
        if (!email || !password) {
            return res.status(400).json({
                message: "Please provide email and password",
            });
        }
         //find user by email 
        const user = await User.findOne({email});

        if(!user) {
            return res.status(401).json({
                message: "Invalid email or password",
            });
        }
        //compare password with hashed password 
        const isPasswordCorrect = await bcrypt.compare(
            password, 
            user.password
        );
        if (!isPasswordCorrect) {
            return res.status(401).json({
                message: "Invalid email or password",
            });
        }

        const token = jwt.sign(
            {id: user._id, role: user.role},
            process.env.JWT_SECRET,
            {expiresIn: "24h"}
        );
        //login successful 
        res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                role: user.role,
            },
        });
        
    } catch (error) {
        console.error("login error:", error);

        res.status(500).json({
            message: "Server error",
        });
    } 
};

const getProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select("-password");
        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }
        res.status(200).json({
            user,
        });
    } catch (error) {
        console.error("Get profile error:", error);
        res.status(500).json({
            message: "Server error",
        });
    }
};

const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword, confirmPassword } = req.body;

        if (!currentPassword || !newPassword || !confirmPassword) {
            return res.status(400).json({
                message: "Please provide all password fields.",
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                message: "New password must be at least 6 characters.",
            });
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({
                message: "New passwords do not match.",
            });
        }

        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found.",
            });
        }

        const isPasswordCorrect = await bcrypt.compare(
            currentPassword,
            user.password
        );

        if (!isPasswordCorrect) {
            return res.status(400).json({
                message: "Current password is incorrect.",
            });
        }

        const isSamePassword = await bcrypt.compare(
            newPassword,
            user.password
        );

        if (isSamePassword) {
            return res.status(400).json({
                message: "New password must be different from current password.",
            });
        }

        user.password = await bcrypt.hash(newPassword, 12);
        await user.save();

        res.status(200).json({
            message: "Password changed successfully.",
        });

    } catch (error) {
        console.error("Change password error:", error);

        res.status(500).json({
            message: "Server error while changing password.",
        });
    }
};
module.exports = {
    registerUser,
    loginUser,
    getProfile,
    changePassword,
    requestPasswordReset,
    resetPassword,
};
