const express = require("express");

const {
  protect,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const {
  getGymSettings,
  updateGymSettings,
} = require("../controllers/gymSettingsController");

const router = express.Router();

// Get gym settings
router.get("/", protect, authorizeRoles("admin"), getGymSettings);

// Update gym settings
router.patch("/", protect, authorizeRoles("admin"), updateGymSettings);

module.exports = router;