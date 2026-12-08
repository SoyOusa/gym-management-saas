
const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        membership: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Membership",
            required: true,
        },
        type: {
            type: String,
            enum: ["membership_expiring", "membership_expired"],
            required: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
        },
        message: {
            type: String,
            required: true,
            trim: true,
        },
        isRead: {
            type: Boolean,
            default: false,
        },
        readAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// A membership can generate each notification type only once.
notificationSchema.index(
    { membership: 1, type: 1 },
    { unique: true }
);

// Retrieve a member's notifications, newest first.
notificationSchema.index({ user: 1, createdAt: -1 });

const Notification = mongoose.model("Notification", notificationSchema);

module.exports = Notification;
