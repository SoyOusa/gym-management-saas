
const mongoose = require("mongoose");
const Notification = require("../models/Notification");

// Get logged-in member's notifications with pagination
const getMyNotifications = async (req, res) => {
    try {
        let page = parseInt(req.query.page, 10) || 1;
        let limit = parseInt(req.query.limit, 10) || 10;

        // Validate pagination values
        page = Math.max(1, page);
        limit = Math.min(Math.max(1, limit), 50);

        const skip = (page - 1) * limit;

        const filter = {
            user: req.user.id,
        };

        const [notifications, total] = await Promise.all([
            Notification.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),

            Notification.countDocuments(filter),
        ]);

        return res.status(200).json({
            count: notifications.length,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            notifications,
        });
    } catch (error) {
        console.error("Get notifications error:", error);
        return res.status(500).json({
            message: "Server error",
        });
    }
};

// Get unread notification count
const getUnreadCount = async (req, res) => {
    try {
        const count = await Notification.countDocuments({
            user: req.user.id,
            isRead: false,
        });

        return res.status(200).json({ unreadCount: count });
    } catch (error) {
        console.error("Unread notification count error:", error);
        return res.status(500).json({
            message: "Server error",
        });
    }
};

// Mark one notification as read
const markNotificationAsRead = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid notification ID",
            });
        }

        const notification = await Notification.findOneAndUpdate(
            {
                _id: id,
                user: req.user.id,
            },
            {
                $set: {
                    isRead: true,
                    readAt: new Date(),
                },
            },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({
                message: "Notification not found",
            });
        }

        return res.status(200).json({
            message: "Notification marked as read",
            notification,
        });
    } catch (error) {
        console.error("Mark notification as read error:", error);
        return res.status(500).json({
            message: "Server error",
        });
    }
};

// Mark all notifications as read
const markAllNotificationsAsRead = async (req, res) => {
    try {
        await Notification.updateMany(
            {
                user: req.user.id,
                isRead: false,
            },
            {
                $set: {
                    isRead: true,
                    readAt: new Date(),
                },
            }
        );

        return res.status(200).json({
            message: "All notifications marked as read",
        });
    } catch (error) {
        console.error("Mark all notifications as read error:", error);
        return res.status(500).json({
            message: "Server error",
        });
    }
};

module.exports = {
    getMyNotifications,
    getUnreadCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
};
