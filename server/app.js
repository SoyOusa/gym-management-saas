const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const membershipRoutes = require("./routes/membershipRoutes");
const userRoutes = require("./routes/userRoutes");
const adminMembershipRoutes = require("./routes/adminMembershipRoutes");
const adminRoutes = require("./routes/adminRoutes");
const classRoutes = require("./routes/classRoutes");
const enrollmentRoutes = require("./routes/enrollmentRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const gymSettingsRoutes = require("./routes/gymSettingsRoutes");
const adminNotificationRoutes = require("./routes/adminNotificationRoutes");
const trainerRoutes = require("./routes/trainerRoutes");

const app = express();

app.use(
    cors({
        origin: process.env.CLIENT_URL || "http://localhost:5173",
    })
);
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/memberships", membershipRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminMembershipRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/classes", classRoutes);
app.use("/api/enrollments", enrollmentRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/gym-settings", gymSettingsRoutes);
app.use("/api/admin", adminNotificationRoutes);
app.use("/api/trainers", trainerRoutes);

app.get("/", (req, res) => {
    res.json({
        message: "GYM Management API is running",
    });
});

module.exports = app;
