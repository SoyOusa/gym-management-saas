const express = require("express");

const {
    createTrainer,
    getAllTrainers,
    getTrainerById,
    updateTrainer,
    toggleTrainerStatus,
} = require("../controllers/trainerController");

const {
    protect,
    authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

// All trainer routes require admin authentication
router.use(protect, authorizeRoles("admin"));

// Create trainer
router.post("/", createTrainer);

// Get all trainers
router.get("/", getAllTrainers);
// Get trainer by ID
router.get("/:id", getTrainerById);

// Update trainer
router.patch("/:id", updateTrainer);

// Activate / Deactivate trainer
router.patch("/:id/status", toggleTrainerStatus);

module.exports = router;
