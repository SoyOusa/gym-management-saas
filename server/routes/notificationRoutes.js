
const express = require("express");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const {
    getMyNotifications,
    getUnreadCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
} = require("../controllers/notificationController");

const router = express.Router();

// All notification routes require an authenticated member.
router.use(protect, authorizeRoles("member"));

router.get("/", getMyNotifications);
router.get("/unread-count", getUnreadCount);
router.patch("/read-all", markAllNotificationsAsRead);
router.patch("/:id/read", markNotificationAsRead);

module.exports = router;
