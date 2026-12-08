
const User = require("../models/User");
const Membership = require("../models/Membership");
const GymClass = require("../models/Class");
const Payment = require("../models/Payment");
const Attendance = require("../models/Attendance");

// Admin: Get dashboard overview
const getDashboardOverview = async (req, res) => {
    try {
        const now = new Date();
        const monthStart = new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
        );
        const nextMonthStart = new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
        );

        const [
            totalMembers,
            activeMemberships,
            totalClasses,
            revenueResult,
            monthlyRevenueResult,
            pendingPayments,
            membershipBreakdown,
            totalAttendance,
            presentAttendance,
            absentAttendance,
        ] = await Promise.all([
            User.countDocuments({ role: "member" }),
            Membership.countDocuments({ status: "active" }),
            GymClass.countDocuments(),
            Payment.aggregate([
                { $match: { status: "paid" } },
                {
                    $group: {
                        _id: null,
                        totalRevenue: { $sum: "$amount" },
                    },
                },
            ]),
            Payment.aggregate([
                {
                    $match: {
                        status: "paid",
                        paidAt: {
                            $gte: monthStart,
                            $lt: nextMonthStart,
                        },
                    },
                },
                {
                    $group: {
                        _id: null,
                        monthlyRevenue: { $sum: "$amount" },
                    },
                },
            ]),
            Payment.countDocuments({ status: "pending" }),
            Membership.aggregate([
                { $match: { status: "active" } },
                {
                    $group: {
                        _id: "$membershipType",
                        count: { $sum: 1 },
                    },
                },
            ]),
            Attendance.countDocuments(),
            Attendance.countDocuments({ status: "present" }),
            Attendance.countDocuments({ status: "absent" }),
        ]);

        const totalRevenue = revenueResult[0]?.totalRevenue || 0;
        const monthlyRevenue =
            monthlyRevenueResult[0]?.monthlyRevenue || 0;

        const attendanceRate = totalAttendance > 0
            ? Number(
                ((presentAttendance / totalAttendance) * 100).toFixed(2)
            )
            : 0;

        const membershipCounts = {
            basic: 0,
            premium: 0,
        };

        membershipBreakdown.forEach((item) => {
            membershipCounts[item._id] = item.count;
        });

        return res.status(200).json({
            totalMembers,
            activeMemberships,
            totalClasses,
            totalRevenue,
            monthlyRevenue,
            pendingPayments,
            membershipBreakdown: membershipCounts,
            currency: "USD",
            totalAttendance,
            presentAttendance,
            absentAttendance,
            attendanceRate,
        });
    } catch (error) {
        console.error("Dashboard overview error:", error);

        return res.status(500).json({
            message: "Server error",
        });
    }
};

module.exports = {
    getDashboardOverview,
};
