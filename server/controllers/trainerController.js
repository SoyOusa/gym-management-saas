const bcrypt = require("bcryptjs");
const User = require("../models/User");

// Create trainer
const createTrainer = async (req, res) => {
    try {
        const {
            firstName,
            lastName,
            email,
            password,
            phone,
        } = req.body;

        if (!firstName || !lastName || !email || !password) {
            return res.status(400).json({
                message: "Please provide first name, last name, email, and password",
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must be at least 6 characters",
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await User.findOne({
            email: normalizedEmail,
        });

        if (existingUser) {
            return res.status(409).json({
                message: "Email is already in use",
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const trainer = await User.create({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            phone,
            role: "trainer",
        });

        const trainerData = trainer.toObject();
        delete trainerData.password;

        res.status(201).json({
            message: "Trainer created successfully",
            trainer: trainerData,
        });

    } catch (error) {
        console.error("Error creating trainer:", error);

        res.status(500).json({
            message: "Server error",
        });
    }
};


// Get all trainers
const getAllTrainers = async (req, res) => {
    try {
        const trainers = await User.find({
            role: "trainer",
        })
        .select("-password")
        .sort({ createdAt: -1 });

        res.status(200).json({
            trainers,
        });

    } catch (error) {
        console.error("Error fetching trainers:", error);

        res.status(500).json({
            message: "Server error",
        });
    }
};

// Get trainer by ID
const getTrainerById = async (req, res) => {
    try {
        if (!require("mongoose").Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid trainer ID",
            });
        }

        const trainer = await User.findOne({
            _id: req.params.id,
            role: "trainer",
        }).select("-password");

        if (!trainer) {
            return res.status(404).json({
                message: "Trainer not found",
            });
        }

        res.status(200).json({
            trainer,
        });

    } catch (error) {
        console.error("Error fetching trainer:", error);

        res.status(500).json({
            message: "Server error",
        });
    }
};

// Update trainer
const updateTrainer = async (req, res) => {
    try {
        const mongoose = require("mongoose");

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid trainer ID",
            });
        }

        const { firstName, lastName, email, phone } = req.body;

        const trainer = await User.findOne({
            _id: req.params.id,
            role: "trainer",
        });

        if (!trainer) {
            return res.status(404).json({
                message: "Trainer not found",
            });
        }

        if (email) {
            const normalizedEmail = email.trim().toLowerCase();

            const existingUser = await User.findOne({
                email: normalizedEmail,
                _id: { $ne: trainer._id },
            });

            if (existingUser) {
                return res.status(409).json({
                    message: "Email is already in use",
                });
            }

            trainer.email = normalizedEmail;
        }

        if (firstName !== undefined) trainer.firstName = firstName.trim();
        if (lastName !== undefined) trainer.lastName = lastName.trim();
        if (phone !== undefined) trainer.phone = phone;

        await trainer.save();

        const trainerData = trainer.toObject();
        delete trainerData.password;

        res.status(200).json({
            message: "Trainer updated successfully",
            trainer: trainerData,
        });

    } catch (error) {
        console.error("Error updating trainer:", error);

        res.status(500).json({
            message: "Server error",
        });
    }
};

// Toggle trainer active status
const toggleTrainerStatus = async (req, res) => {
    try {
        const mongoose = require("mongoose");

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid trainer ID",
            });
        }

        const trainer = await User.findOne({
            _id: req.params.id,
            role: "trainer",
        });

        if (!trainer) {
            return res.status(404).json({
                message: "Trainer not found",
            });
        }

        trainer.isActive = !trainer.isActive;

        await trainer.save();

        res.status(200).json({
            message: `Trainer ${trainer.isActive ? "activated" : "deactivated"} successfully`,
            trainer: {
                _id: trainer._id,
                firstName: trainer.firstName,
                lastName: trainer.lastName,
                email: trainer.email,
                isActive: trainer.isActive,
            },
        });

    } catch (error) {
        console.error("Error changing trainer status:", error);

        res.status(500).json({
            message: "Server error",
        });
    }
};
module.exports = {
    createTrainer,
    getAllTrainers,
    getTrainerById,
    updateTrainer,
    toggleTrainerStatus,
};