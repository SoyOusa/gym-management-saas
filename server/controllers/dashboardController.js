
const User = require("../models/User");
const Membership = require("../models/Membership");
const GymClass = require("../models/Class");
const Payment = require("../models/Payment");
const Attendance = require("../models/Attendance");



const getDateRange = (query, now = new Date()) => {
    const range = query.range || "month";

    const todayStart = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
    ));

    let startDate;
    let endDate;

    if (range === "today") {
        startDate = todayStart;
        endDate = new Date(todayStart);
        endDate.setUTCDate(endDate.getUTCDate() + 1);

    } else if (range === "week") {
        startDate = new Date(todayStart);
        const daysSinceMonday = (startDate.getUTCDay() + 6) % 7;
        startDate.setUTCDate(startDate.getUTCDate() - daysSinceMonday);

        endDate = new Date(startDate);
        endDate.setUTCDate(endDate.getUTCDate() + 7);
    } else if ( range === "month") {
        startDate = new Date(Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            1
        ));
        endDate = new Date(Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth() + 1,
            1
        ));
    } else if (range === "custom") {
        const { startDate: start, endDate: end } = query;

        if (
            !start ||
            !end ||
            !/^\d{4}-\d{2}-\d{2}$/.test(start) ||
            !/^\d{4}-\d{2}-\d{2}$/.test(end)
        ) {
            return { error: "Custom range requires valid startDate and endDate (YYYY-MM-DD)."};
        }
        startDate = new Date(`${start}T00:00:00.000Z`);
        const inclusiveEnd = new Date(`${end}T00:00:00.000Z`);

        if (
            Number.isNaN(startDate.getTime()) ||
            Number.isNaN(inclusiveEnd.getTime()) ||
            startDate.toISOString().slice(0, 10) !== start ||
            inclusiveEnd.toISOString().slice(0,10) !== end ||
            startDate > inclusiveEnd 
        ) {
            return { error: "Invalid custom date range."};
        }

        endDate = new Date(inclusiveEnd);
        endDate.setUTCDate(endDate.getUTCDate() + 1);

    } else {
        return { error: "Invalid range. Use today, week, month, or custom."};
    }
    return { range, startDate, endDate};
};

// Admin: Get dashboard overview
const getDashboardOverview = async (req, res) => {
    try {

        const now = new Date();
        const selectedRange = getDateRange(req.query || {}, now);

        if (selectedRange.error) {
            return res.status(400).json({
                message: selectedRange.error,
            });
        }

        const { startDate, endDate, range } = selectedRange;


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
            periodRevenueResult,
            revenueTrendResult,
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
                { 
                    $match: { 
                        status: "paid",

                    }, 
                },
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

            Payment.aggregate([
                {
                    $match: {
                        status: "paid",
                        paidAt: {
                            $gte: startDate,
                            $lt: endDate,
                        },
                    },
                },
                {
                    $group: {
                        _id: null,
                        periodRevenue: { $sum: "$amount" },
                    },
                },
            ]),

            Payment.aggregate([
                {
                    $match: {
                        status: "paid",
                        paidAt: {
                            $gte: startDate,
                            $lt: endDate,
                        },
                    },
                },
                {
                    $group: {
                        _id: {
                            $dateToString: {
                                format: "%Y-%m-%d",
                                date: "$paidAt",
                                timezone: "UTC",
                            },
                        },
                        revenue: { $sum: "$amount" },
                    },
                },
                {
                    $sort: { _id: 1 },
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
            Attendance.countDocuments({
                createdAt: { $gte: startDate, $lt: endDate },
            }),
            Attendance.countDocuments({ 
                status: "present",
                createdAt: {$gte: startDate, $lt: endDate },
            }),
            Attendance.countDocuments({ 
                status: "absent",
                createdAt: { $gte: startDate, $lt: endDate },  
            }),
        ]);

        const totalRevenue = revenueResult[0]?.totalRevenue || 0;
        const monthlyRevenue =
            monthlyRevenueResult[0]?.monthlyRevenue || 0;
        
        const periodRevenue = 
            periodRevenueResult[0]?.periodRevenue || 0;

        const revenueTrend = revenueTrendResult.map((item) => ({
            date: item._id,
            revenue: item.revenue,
        }));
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
            periodRevenue, 
            revenueTrend,
            dateRange: {
                range,
                startDate,
                endDate: new Date(endDate.getTime() - 1),
            }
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
    getDateRange,
};
