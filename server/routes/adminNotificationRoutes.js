const express = require("express");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const { getAdminNotifications } = require("../controllers/adminNotificationController");

const router = express.Router();

router.get("/notifications", protect, authorizeRoles("admin"), getAdminNotifications);

module.exports = router;
