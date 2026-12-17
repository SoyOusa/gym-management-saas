
jest.mock("../models/User", () => ({
    countDocuments: jest.fn(),
}));

jest.mock("../models/Membership", () => ({
    countDocuments: jest.fn(),
    aggregate: jest.fn(),
}));

jest.mock("../models/Class", () => ({
    countDocuments: jest.fn(),
}));

jest.mock("../models/Payment", () => ({
    aggregate: jest.fn(),
    countDocuments: jest.fn(),
}));

jest.mock("../models/Attendance", () => ({
    countDocuments: jest.fn(),
}));

const User = require("../models/User");
const Membership = require("../models/Membership");
const GymClass = require("../models/Class");
const Payment = require("../models/Payment");
const Attendance = require("../models/Attendance");

const {
    getDashboardOverview,
    getDateRange,
} = require("../controllers/dashboardController");

function mockResponse() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

beforeEach(() => {
    jest.resetAllMocks();

    User.countDocuments.mockResolvedValue(100);
    Membership.countDocuments.mockResolvedValue(40);
    GymClass.countDocuments.mockResolvedValue(12);

    Payment.aggregate
        .mockResolvedValueOnce([{ totalRevenue: 5000 }])
        .mockResolvedValueOnce([{ monthlyRevenue: 750 }])
        .mockResolvedValueOnce([{ periodRevenue: 750 }])
        .mockResolvedValueOnce([]);
    Payment.countDocuments.mockResolvedValue(6);

    Membership.aggregate.mockResolvedValue([
        { _id: "basic", count: 25 },
        { _id: "premium", count: 15 },
    ]);

    Attendance.countDocuments
        .mockResolvedValueOnce(200)
        .mockResolvedValueOnce(160)
        .mockResolvedValueOnce(40);
});

describe("Dashboard controller - getDashboardOverview", () => {
    test("Returns dashboard analytics successfully", async () => {
        const res = mockResponse();

        await getDashboardOverview({}, res);

        expect(User.countDocuments).toHaveBeenCalledWith({
            role: "member",
        });

        expect(Membership.countDocuments).toHaveBeenCalledWith({
            status: "active",
        });

        expect(Payment.countDocuments).toHaveBeenCalledWith({
            status: "pending",
        });

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                totalMembers: 100,
                activeMemberships: 40,
                totalClasses: 12,
                totalRevenue: 5000,
                monthlyRevenue: 750,
                pendingPayments: 6,
                membershipBreakdown: {
                    basic: 25,
                    premium: 15,
                },
                currency: "USD",
                totalAttendance: 200,
                presentAttendance: 160,
                absentAttendance: 40,
                attendanceRate: 80,
            })
        );
    });

    test("Returns zero revenue and membership counts when no data exists", async () => {
        Payment.aggregate
            .mockReset()
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([]);

        Membership.aggregate.mockResolvedValue([]);

        const res = mockResponse();

        await getDashboardOverview({}, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                totalRevenue: 0,
                monthlyRevenue: 0,
                membershipBreakdown: {
                    basic: 0,
                    premium: 0,
                },
            })
        );
    });

    test("Returns zero attendance rate when there is no attendance", async () => {
        Attendance.countDocuments
            .mockReset()
            .mockResolvedValueOnce(0)
            .mockResolvedValueOnce(0)
            .mockResolvedValueOnce(0);

        const res = mockResponse();

        await getDashboardOverview({}, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                totalAttendance: 0,
                presentAttendance: 0,
                absentAttendance: 0,
                attendanceRate: 0,
            })
        );
    });

    test("Returns server error when dashboard query fails", async () => {
        User.countDocuments.mockRejectedValue(
            new Error("Database error")
        );

        const errorSpy = jest
            .spyOn(console, "error")
            .mockImplementation(() => {});

        try {
            const res = mockResponse();

            await getDashboardOverview({}, res);

            expect(res.status).toHaveBeenCalledWith(500);
            expect(res.json).toHaveBeenCalledWith({
                message: "Server error",
            });
        } finally {
            errorSpy.mockRestore();
        }
    });

    test("Returns 400 for an invalid date range", async () => {
        const res = mockResponse();

        await getDashboardOverview({
            query: { range: "year" },
        }, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({
            message: "Invalid range. Use today, week, month, or custom.",
        });

        expect(User.countDocuments).not.toHaveBeenCalled();
        expect(Payment.aggregate).not.toHaveBeenCalled();
        expect(Attendance.countDocuments).not.toHaveBeenCalled();
    });
     
        test("Applies custom date range to revenue and attendance queries", async () => {
        const res = mockResponse();

        await getDashboardOverview({
            query: {
                range: "custom",
                startDate: "2026-12-01",
                endDate: "2026-12-05",
            },
        }, res);

        const expectedStart = new Date("2026-12-01T00:00:00.000Z");
        const expectedEnd = new Date("2026-12-06T00:00:00.000Z");

        expect(Payment.aggregate).toHaveBeenNthCalledWith(
            3,
            expect.arrayContaining([
                {
                    $match: {
                        status: "paid",
                        paidAt: {
                            $gte: expectedStart,
                            $lt: expectedEnd,
                        },
                    },
                },
            ])
        );

        expect(Attendance.countDocuments).toHaveBeenNthCalledWith(1, {
            createdAt: {
                $gte: expectedStart,
                $lt: expectedEnd,
            },
        });

        expect(Attendance.countDocuments).toHaveBeenNthCalledWith(2, {
            status: "present",
            createdAt: {
                $gte: expectedStart,
                $lt: expectedEnd,
            },
        });

        expect(Attendance.countDocuments).toHaveBeenNthCalledWith(3, {
            status: "absent",
            createdAt: {
                $gte: expectedStart,
                $lt: expectedEnd,
            },
        });

        expect(res.status).toHaveBeenCalledWith(200);
    });

});

        
    
describe("Dashboard date range helper", () => {
    const now = new Date("2026-12-09T12:00:00.000Z");

    test("returns today's UTC date range", () => {
        const result = getDateRange({ range: "today" }, now);

        expect(result.startDate.toISOString()).toBe(
            "2026-12-09T00:00:00.000Z"
        );
        expect(result.endDate.toISOString()).toBe(
            "2026-12-10T00:00:00.000Z"
        );
    });

    test("returns Monday to Monday for the current week", () => {
        const result = getDateRange({ range: "week" }, now);

        expect(result.startDate.toISOString()).toBe(
            "2026-12-07T00:00:00.000Z"
        );
        expect(result.endDate.toISOString()).toBe(
            "2026-12-14T00:00:00.000Z"
        );
    });

    test("returns the current calendar month", () => {
        const result = getDateRange({ range: "month" }, now);

        expect(result.startDate.toISOString()).toBe(
            "2026-12-01T00:00:00.000Z"
        );
        expect(result.endDate.toISOString()).toBe(
            "2027-01-01T00:00:00.000Z"
        );
    });

    test("returns an inclusive custom date range", () => {
        const result = getDateRange({
            range: "custom",
            startDate: "2026-12-01",
            endDate: "2026-12-05",
        }, now);

        expect(result.startDate.toISOString()).toBe(
            "2026-12-01T00:00:00.000Z"
        );
        expect(result.endDate.toISOString()).toBe(
            "2026-12-06T00:00:00.000Z"
        );
    });

    test("rejects invalid custom dates", () => {
        const result = getDateRange({
            range: "custom",
            startDate: "2026-02-30",
            endDate: "2026-03-05",
        }, now);

        expect(result.error).toBe("Invalid custom date range.");
    });

    test("rejects unsupported ranges", () => {
        const result = getDateRange({ range: "year" }, now);

        expect(result.error).toBe(
            "Invalid range. Use today, week, month, or custom."
        );
    });
});


