jest.mock("../models/Membership", () => ({
    find: jest.fn(),
    countDocuments: jest.fn(),
}));
jest.mock("../models/Payment", () => ({
    find: jest.fn(),
    countDocuments: jest.fn(),
}));
jest.mock("../models/User", () => ({
    find: jest.fn(),
    countDocuments: jest.fn(),
}));

const Membership = require("../models/Membership");
const Payment = require("../models/Payment");
const User = require("../models/User");
const { getAdminNotifications } = require("../controllers/adminNotificationController");

const now = new Date("2026-12-16T12:00:00.000Z");
const day = 24 * 60 * 60 * 1000;

function mockResponse() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

function mockQuery(results) {
    const query = {
        select: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue(results),
    };
    return query;
}

function queueQueries({ expiring = [], expired = [], payments = [], users = [] } = {}) {
    const expiringQuery = mockQuery(expiring);
    const expiredQuery = mockQuery(expired);
    const paymentQuery = mockQuery(payments);
    const userQuery = mockQuery(users);

    Membership.find
        .mockReturnValueOnce(expiringQuery)
        .mockReturnValueOnce(expiredQuery);
    Payment.find.mockReturnValueOnce(paymentQuery);
    User.find.mockReturnValueOnce(userQuery);

    return { expiringQuery, expiredQuery, paymentQuery, userQuery };
}

function member(id, firstName = "Alex", lastName = "Member") {
    return {
        _id: id,
        firstName,
        lastName,
        email: `${firstName.toLowerCase()}@example.com`,
        password: "must-not-be-returned",
    };
}

beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers().setSystemTime(now);
    Membership.countDocuments
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);
    Payment.countDocuments.mockResolvedValue(0);
    User.countDocuments.mockResolvedValue(0);
});

afterEach(() => {
    jest.useRealTimers();
});

describe("Admin notification controller", () => {
    test("returns expiring and expired membership alerts with date metadata", async () => {
        const expiring = {
            _id: "membership-soon",
            membershipType: "premium",
            endDate: new Date(now.getTime() + 4 * day),
            user: member("user-soon", "Rae"),
        };
        const expired = {
            _id: "membership-late",
            membershipType: "basic",
            endDate: new Date(now.getTime() - 3 * day),
            status: "active",
            user: member("user-late", "Sam"),
        };
        queueQueries({ expiring: [expiring], expired: [expired] });
        Membership.countDocuments
            .mockReset()
            .mockResolvedValueOnce(1)
            .mockResolvedValueOnce(1);

        const res = mockResponse();
        await getAdminNotifications({ query: {} }, res);

        const body = res.json.mock.calls[0][0];
        expect(res.status).toHaveBeenCalledWith(200);
        expect(body.summary).toEqual({
            total: 2,
            expiringMemberships: 1,
            expiredMemberships: 1,
            pendingPayments: 0,
            newMembers: 0,
        });
        expect(body.notifications).toEqual(expect.arrayContaining([
            expect.objectContaining({
                type: "membership_expiring",
                severity: "warning",
                member: expect.objectContaining({ id: "user-soon" }),
                metadata: expect.objectContaining({ daysRemaining: 4 }),
            }),
            expect.objectContaining({
                type: "membership_expired",
                severity: "critical",
                member: expect.objectContaining({ id: "user-late" }),
                metadata: expect.objectContaining({ daysOverdue: 3 }),
            }),
        ]));
        expect(JSON.stringify(body)).not.toContain("must-not-be-returned");
    });

    test("uses active, expired and end-date filters without changing membership status", async () => {
        queueQueries();
        const res = mockResponse();

        await getAdminNotifications({ query: {} }, res);

        const [expiringFilter] = Membership.find.mock.calls[0];
        const [expiredFilter] = Membership.find.mock.calls[1];
        expect(expiringFilter.status).toBe("active");
        const today = new Date("2026-12-16T00:00:00.000Z");
        expect(expiringFilter.endDate.$gte).toEqual(today);
        expect(expiringFilter.endDate.$lt.getTime()).toBe(today.getTime() + 8 * day);
        expect(expiredFilter.$or).toEqual([
            { status: "expired" },
            { status: "active", endDate: { $lt: today } },
        ]);
    });

    test("returns pending payment details", async () => {
        const payment = {
            _id: "payment-id",
            member: member("payer-id", "Taylor"),
            membership: "membership-id",
            amount: 25,
            currency: "USD",
            paymentMethod: "card",
            purpose: "renewal",
            createdAt: now,
        };
        queueQueries({ payments: [payment] });
        Payment.countDocuments.mockResolvedValue(1);

        const res = mockResponse();
        await getAdminNotifications({ query: {} }, res);

        expect(Payment.find).toHaveBeenCalledWith({ status: "pending" });
        expect(res.json.mock.calls[0][0].notifications[0]).toEqual(
            expect.objectContaining({
                type: "pending_payment",
                severity: "warning",
                metadata: expect.objectContaining({
                    paymentId: "payment-id",
                    membershipId: "membership-id",
                    amount: 25,
                    currency: "USD",
                    paymentMethod: "card",
                    purpose: "renewal",
                }),
            })
        );
    });

    test("returns only recent member registrations, excluding admin and trainer roles", async () => {
        const newMember = {
            ...member("new-user", "Jordan"),
            createdAt: now,
            role: "member",
        };
        queueQueries({ users: [newMember] });
        User.countDocuments.mockResolvedValue(1);

        const res = mockResponse();
        await getAdminNotifications({ query: {} }, res);

        expect(User.find).toHaveBeenCalledWith({
            role: "member",
            createdAt: { $gte: new Date(now.getTime() - 7 * day) },
        });
        expect(res.json.mock.calls[0][0].notifications[0]).toEqual(
            expect.objectContaining({
                type: "new_member",
                severity: "info",
                member: expect.objectContaining({ email: "jordan@example.com" }),
                metadata: expect.objectContaining({ userId: "new-user" }),
            })
        );
    });

    test("sorts all categories newest first and paginates the combined list", async () => {
        const users = [1, 2, 3, 4, 5].map((id) => ({
            ...member(`user-${id}`, `User${id}`),
            createdAt: new Date(now.getTime() - id * 60 * 1000),
        }));
        const { userQuery } = queueQueries({ users });
        User.countDocuments.mockResolvedValue(5);

        const res = mockResponse();
        await getAdminNotifications({ query: { page: "2", limit: "2" } }, res);

        expect(Membership.find.mock.results[0].value.limit).toHaveBeenCalledWith(4);
        expect(userQuery.limit).toHaveBeenCalledWith(4);
        expect(res.json.mock.calls[0][0]).toEqual(expect.objectContaining({
            count: 2,
            total: 5,
            page: 2,
            limit: 2,
            totalPages: 3,
        }));
        expect(res.json.mock.calls[0][0].notifications.map((item) => item.member.id)).toEqual([
            "user-3",
            "user-4",
        ]);
    });

    test("returns a valid empty summary when there are no alerts", async () => {
        queueQueries();
        const res = mockResponse();
        await getAdminNotifications({ query: {} }, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json.mock.calls[0][0]).toEqual(expect.objectContaining({
            summary: {
                total: 0,
                expiringMemberships: 0,
                expiredMemberships: 0,
                pendingPayments: 0,
                newMembers: 0,
            },
            count: 0,
            total: 0,
            notifications: [],
        }));
    });

    test.each([
        { page: "0" },
        { page: "1.5" },
        { page: "abc" },
        { limit: "101" },
        { limit: "0" },
        { other: "value" },
    ])("rejects invalid query parameters: %j", async (query) => {
        const res = mockResponse();
        await getAdminNotifications({ query }, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(Membership.find).not.toHaveBeenCalled();
        expect(Payment.find).not.toHaveBeenCalled();
        expect(User.find).not.toHaveBeenCalled();
    });

    test("returns a consistent server error when a data source fails", async () => {
        Membership.find.mockImplementation(() => {
            throw new Error("database unavailable");
        });

        const res = mockResponse();
        await getAdminNotifications({ query: {} }, res);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({ message: "Server error" });
    });
});
