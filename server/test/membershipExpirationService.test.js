
jest.mock("../models/Membership");
jest.mock("../models/Notification");

const Membership = require("../models/Membership");
const Notification = require("../models/Notification");

const {
    expireMemberships,
    notifyExpiringMemberships,
} = require("../services/membershipExpirationService");

describe("membershipExpirationService", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe("notifyExpiringMemberships", () => {
        test("creates notifications for memberships expiring in 7 days", async () => {
            jest.useFakeTimers().setSystemTime(
                new Date("2027-01-01T12:00:00.000Z")
            );

            const membership = {
                _id: "membership123",
                user: "user123",
                membershipType: "premium",
            };

            Membership.find.mockResolvedValue([membership]);
            Notification.create.mockResolvedValue({});

            const result = await notifyExpiringMemberships();

            expect(Membership.find).toHaveBeenCalledWith({
                status: "active",
                endDate: {
                    $gte: new Date("2027-01-08T00:00:00.000Z"),
                    $lt: new Date("2027-01-09T00:00:00.000Z"),
                },
            });

            expect(Notification.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    user: "user123",
                    membership: "membership123",
                    type: "membership_expiring",
                })
            );

            expect(result).toBe(1);
        });

        test("does not create duplicate notifications", async () => {
            Membership.find.mockResolvedValue([
                {
                    _id: "membership123",
                    user: "user123",
                    membershipType: "basic",
                },
            ]);

            Notification.create.mockRejectedValue({ code: 11000 });

            const result = await notifyExpiringMemberships();

            expect(result).toBe(0);
        });

        test("returns zero when no memberships are expiring", async () => {
            Membership.find.mockResolvedValue([]);

            const result = await notifyExpiringMemberships();

            expect(Notification.create).not.toHaveBeenCalled();
            expect(result).toBe(0);
        });
    });

    describe("expireMemberships", () => {
        test("creates expired notifications and marks memberships expired", async () => {
            const membership = {
                _id: "membership456",
                user: "user456",
                membershipType: "basic",
            };

            Membership.find.mockResolvedValue([membership]);
            Notification.create.mockResolvedValue({});
            Membership.updateMany.mockResolvedValue({
                modifiedCount: 1,
            });

            const result = await expireMemberships();

            expect(Notification.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    user: "user456",
                    membership: "membership456",
                    type: "membership_expired",
                })
            );

            expect(Membership.updateMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    status: "active",
                    endDate: expect.objectContaining({
                        $lt: expect.any(Date),
                    }),
                }),
                {
                    $set: { status: "expired" },
                }
            );

            expect(result).toBe(1);
        });

        test("does not fail when an expired notification already exists", async () => {
            Membership.find.mockResolvedValue([
                {
                    _id: "membership456",
                    user: "user456",
                    membershipType: "basic",
                },
            ]);

            Notification.create.mockRejectedValue({ code: 11000 });
            Membership.updateMany.mockResolvedValue({
                modifiedCount: 1,
            });

            const result = await expireMemberships();

            expect(result).toBe(1);
            expect(Membership.updateMany).toHaveBeenCalled();
        });

        test("rethrows unexpected database errors", async () => {
            Membership.find.mockRejectedValue(
                new Error("Database unavailable")
            );

            await expect(expireMemberships()).rejects.toThrow(
                "Database unavailable"
            );
        });
    });
});

afterEach(() => {
    jest.useRealTimers();
});
