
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
        .mockResolvedValueOnce([{ monthlyRevenue: 750 }]);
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
});
