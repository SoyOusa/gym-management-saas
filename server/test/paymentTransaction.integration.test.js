const os = require("os");
jest.setTimeout(30000);

jest.mock("../services/emailService", () => ({
    sendEmail: jest.fn().mockResolvedValue({ messageId: "test-message" }),
}));

const mongoose = require("mongoose");

const User = require("../models/User");
const Membership = require("../models/Membership");
const Payment = require("../models/Payment");

const {
    updatePaymentStatus,
    renewMembership,
    refundPayment,
} = require("../controllers/paymentController");

const TEST_DB_URI =
    "mongodb://127.0.0.1:27017/gym_management_test?replicaSet=rs0";

let testUser;
let testMembership;
let testPayment;

function mockResponse() {
    const res = {};

    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);

    return res;
}

describe("Payment transaction integration tests", () => {
    beforeAll(async () => {
        console.log("1. Connecting to MongoDB...");

        await mongoose.connect(TEST_DB_URI, {
            serverSelectionTimeoutMS: 5000,
            runtimeAdapters: {
                os: os,
            }
        });

        console.log("2. MongoDB connected.");

        console.log("3. Initializing User model...");
        await User.init();

        console.log("4. Initializing Membership model...");
        await Membership.init();

        console.log("5. Initializing Payment model...");
        await Payment.init();

        console.log("6. All models initialized.");
    });

    afterAll(async () => {
        try {
            if (mongoose.connection.readyState === 1) {
                await mongoose.connection.dropDatabase();
            }
        } finally {
            if (mongoose.connection.readyState !== 0) {
                await mongoose.disconnect();
            }
        }
    });

    beforeEach(async () => {
        await Promise.all([
            Payment.deleteMany({}),
            Membership.deleteMany({}),
            User.deleteMany({}),
        ]);

        testUser = await User.create({
            firstName: "Integration",
            lastName: "Tester",
            email: "integration-test@example.com",
            password: "testpassword123",
            role: "member",
        });

        testMembership = await Membership.create({
            user: testUser._id,
            membershipType: "basic",
            startDate: new Date("2026-01-01"),
            endDate: new Date("2027-01-01"),
            status: "inactive",
        });

        testPayment = await Payment.create({
            member: testUser._id,
            membership: testMembership._id,
            purpose: "renewal",
            renewalMonths: 3,
            amount: 90,
            currency: "USD",
            paymentMethod: "cash",
            status: "pending",
        });
    });

    test("Rolls back payment approval when membership is inactive", async () => {
        const originalEndDate = testMembership.endDate;

        const req = {
            params: {
                id: testPayment._id.toString(),
            },
            body: {
                status: "paid",
            },
        };

        const res = mockResponse();

        await updatePaymentStatus(req, res);

        // Controller should reject the approval.
        expect(res.status).toHaveBeenCalledWith(400);

        expect(res.json).toHaveBeenCalledWith({
            message: "Inactive membership cannot be renewed",
        });

        // Read fresh documents directly from MongoDB.
        const savedPayment = await Payment.findById(testPayment._id);
        const savedMembership = await Membership.findById(
            testMembership._id
        );

        // The transaction must have rolled back.
        expect(savedPayment.status).toBe("pending");
        expect(savedPayment.paidAt).toBeNull();
        expect(savedPayment.renewalAppliedAt).toBeNull();

        expect(savedMembership.status).toBe("inactive");
        expect(savedMembership.endDate.getTime()).toBe(
            originalEndDate.getTime()
        );
    });

    test("Commits renewal payment and extends active membership", async () => {
        // Create an active membership with a future end date.
        testMembership.status = "active";
        testMembership.endDate = new Date("2027-01-15T00:00:00.000Z");
        await testMembership.save();

        const originalEndDate = testMembership.endDate;

        const req = {
            params: {
                id: testPayment._id.toString(),
            },
            body: {
                status: "paid",
            },
        };

        const res = mockResponse();

        await updatePaymentStatus(req, res);

        // Verify successful payment approval.
        expect(res.status).toHaveBeenCalledWith(200);

        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "Payment status updated successfully",
            })
        );

        // Read fresh documents from MongoDB.
        const savedPayment = await Payment.findById(testPayment._id);
        const savedMembership = await Membership.findById(
            testMembership._id
        );

        // Verify payment was committed.
        expect(savedPayment.status).toBe("paid");
        expect(savedPayment.paidAt).toBeInstanceOf(Date);
        expect(savedPayment.renewalAppliedAt).toBeInstanceOf(Date);

        // Verify membership was renewed.
        expect(savedMembership.status).toBe("active");
        expect(savedMembership.endDate.toISOString()).toBe(
            "2027-04-15T00:00:00.000Z"
        );

        expect(savedMembership.endDate.getTime()).toBeGreaterThan(
            originalEndDate.getTime()
        );
    });


    test("Prevents two admins from approving the same payment twice", async () => {
        // Prepare an active membership.
        testMembership.status = "active";
        testMembership.endDate = new Date("2027-01-15T00:00:00.000Z");
        await testMembership.save();

        const originalEndDate = testMembership.endDate;

        // Both admins attempt to approve the same payment.
        const createRequest = () => ({
            params: {
                id: testPayment._id.toString(),
            },
            body: {
                status: "paid",
            },
        });

        const firstResponse = mockResponse();
        const secondResponse = mockResponse();

        await Promise.all([
            updatePaymentStatus(createRequest(), firstResponse),
            updatePaymentStatus(createRequest(), secondResponse),
        ]);

        // Exactly one request should succeed.
        const statuses = [
            firstResponse.status.mock.calls[0][0],
            secondResponse.status.mock.calls[0][0],
        ];

        expect(statuses.filter(status => status === 200)).toHaveLength(1);
        expect(statuses.filter(status => status === 400)).toHaveLength(1);

        // Verify the payment was finalized only once.
        const savedPayment = await Payment.findById(testPayment._id);
        const savedMembership = await Membership.findById(
            testMembership._id
        );

        expect(savedPayment.status).toBe("paid");
        expect(savedPayment.renewalAppliedAt).toBeInstanceOf(Date);

        // The membership must receive exactly one three-month extension.
        expect(savedMembership.status).toBe("active");
        expect(savedMembership.endDate.toISOString()).toBe(
            "2027-04-15T00:00:00.000Z"
        );
    });



    test("Prevents duplicate pending renewal payments for the same membership", async () => {
        // beforeEach already created this pending renewal payment.
        expect(testPayment.status).toBe("pending");

        // Attempt to create a second pending renewal for the same membership.
        await expect(
            Payment.create({
                member: testUser._id,
                membership: testMembership._id,
                purpose: "renewal",
                renewalMonths: 3,
                amount: 90,
                currency: "USD",
                paymentMethod: "bank_transfer",
                status: "pending",
            })
        ).rejects.toMatchObject({
            code: 11000,
        });

        const pendingPayments = await Payment.find({
            membership: testMembership._id,
            purpose: "renewal",
            status: "pending",
        });

        expect(pendingPayments).toHaveLength(1);
        expect(pendingPayments[0]._id.toString()).toBe(
            testPayment._id.toString()
        );
    });
 

    test("Rejects renewal payment with an incorrect amount", async () => {
        testMembership.status = "active";
        await testMembership.save();

        testPayment.amount = 1;
        await testPayment.save();

        const req = {
            params: {
                id: testPayment._id.toString(),
            },
            body: {
                status: "paid",
            },
        };

        const res = mockResponse();

        await updatePaymentStatus(req, res);

        expect(res.status).toHaveBeenCalledWith(400);

        const savedPayment = await Payment.findById(testPayment._id);
        const savedMembership = await Membership.findById(
            testMembership._id
        );

        expect(savedPayment.status).toBe("pending");
        expect(savedMembership.status).toBe("active");
        expect(savedMembership.endDate.toISOString()).toBe(
            "2027-01-01T00:00:00.000Z"
        );
    });


    test("Rejects renewal payment when payment member does not own the membership", async () => {
        testMembership.status = "active";
        await testMembership.save();

        const anotherUser = await User.create({
            firstName: "Another",
            lastName: "Member",
            email: "another-member@example.com",
            password: "testpassword123",
            role: "member",
        });

        testPayment.member = anotherUser._id;
        await testPayment.save();

        const req = {
            params: {
                id: testPayment._id.toString(),
            },
            body: {
                status: "paid",
            },
        };

        const res = mockResponse();

        await updatePaymentStatus(req, res);

        expect(res.status).toHaveBeenCalledWith(400);

        const savedPayment = await Payment.findById(testPayment._id);
        const savedMembership = await Membership.findById(
            testMembership._id
        );

        expect(savedPayment.status).toBe("pending");
        expect(savedMembership.status).toBe("active");
        expect(savedMembership.endDate.toISOString()).toBe(
            "2027-01-01T00:00:00.000Z"
        );
    });


    test("Failed renewal payment does not extend membership", async () => {
        testMembership.status = "active";
        testMembership.endDate = new Date("2027-01-15T00:00:00.000Z");
        await testMembership.save();

        const originalEndDate = testMembership.endDate.toISOString();

        const req = {
            params: {
                id: testPayment._id.toString(),
            },
            body: {
                status: "failed",
            },
        };

        const res = mockResponse();

        await updatePaymentStatus(req, res);

        expect(res.status).toHaveBeenCalledWith(200);

        const savedPayment = await Payment.findById(testPayment._id);
        const savedMembership = await Membership.findById(
            testMembership._id
        );

        expect(savedPayment.status).toBe("failed");
        expect(savedPayment.paidAt).toBeNull();
        expect(savedPayment.renewalAppliedAt).toBeNull();

        expect(savedMembership.status).toBe("active");
        expect(savedMembership.endDate.toISOString()).toBe(originalEndDate);
    });



    test.each([0, -1, 13, 1.5])(
        "Rejects invalid renewal duration: %s months",
        async (months) => {
            const { renewMembership } = require("../controllers/membershipController");

            const req = {
                params: {
                    id: testMembership._id.toString(),
                },
                body: {
                    months,
                },
                user: {
                    id: testUser._id.toString(),
                },
            };

            const res = mockResponse();

            await renewMembership(req, res);

            expect(res.status).toHaveBeenCalledWith(400);

            const pendingPayments = await Payment.find({
                membership: testMembership._id,
                purpose: "renewal",
                status: "pending",
            });

            expect(pendingPayments).toHaveLength(1);
        }
    );



    test.each([1, 12])(
        "Accepts valid renewal duration: %s months",
        async (months) => {
            const { renewMembership } = require("../controllers/membershipController");

            testMembership.status = "active";
            await testMembership.save();

            await Payment.deleteMany({
                membership: testMembership._id,
                purpose: "renewal",
                status: "pending",
            });

            const req = {
                params: {
                    id: testMembership._id.toString(),
                },
                body: { months },
                user: {
                    id: testUser._id.toString(),
                },
            };

            const res = mockResponse();

            await renewMembership(req, res);

            expect(res.status).toHaveBeenCalledWith(201);

            const pendingPayments = await Payment.find({
                membership: testMembership._id,
                purpose: "renewal",
                status: "pending",
            });

            expect(pendingPayments).toHaveLength(1);
            expect(pendingPayments[0].renewalMonths).toBe(months);
        }
    );


    test("Failed initial membership payment does not activate membership", async () => {
        const pendingMembership = await Membership.create({
            user: testUser._id,
            membershipType: "basic",
            startDate: new Date("2027-01-01T00:00:00.000Z"),
            endDate: new Date("2027-02-01T00:00:00.000Z"),
            status: "pending",
        });

        const initialPayment = await Payment.create({
            member: testUser._id,
            membership: pendingMembership._id,
            purpose: "membership",
            amount: 30,
            currency: "USD",
            paymentMethod: "cash",
            status: "pending",
        });

        const req = {
            params: {
                id: initialPayment._id.toString(),
            },
            body: {
                status: "failed",
            },
        };

        const res = mockResponse();

        await updatePaymentStatus(req, res);

        expect(res.status).toHaveBeenCalledWith(200);

        const savedPayment = await Payment.findById(initialPayment._id);
        const savedMembership = await Membership.findById(
            pendingMembership._id
        );

        expect(savedPayment.status).toBe("failed");
        expect(savedPayment.paidAt).toBeNull();
        expect(savedMembership.status).toBe("pending");
    });


    test("Rejects renewal request for cancelled membership", async () => {
        const { renewMembership } = require("../controllers/membershipController");

        testMembership.status = "inactive";
        await testMembership.save();

        const req = {
            params: {
                id: testMembership._id.toString(),
            },
            body: {
                months: 3,
            },
            user: {
                id: testUser._id.toString(),
            },
        };

        const res = mockResponse();

        await renewMembership(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({
            message: "Cancelled memberships cannot be renewed",
        });

        const pendingPayments = await Payment.find({
            membership: testMembership._id,
            purpose: "renewal",
            status: "pending",
        });

        expect(pendingPayments).toHaveLength(1);
    });


    test("Allows a new renewal after the previous renewal is paid", async () => {
        const { renewMembership } = require("../controllers/membershipController");

        testMembership.status = "active";
        await testMembership.save();

        // Finalize the existing pending renewal.
        testPayment.status = "paid";
        testPayment.paidAt = new Date();
        testPayment.renewalAppliedAt = new Date();
        await testPayment.save();

        const req = {
            params: {
                id: testMembership._id.toString(),
            },
            body: {
                months: 2,
            },
            user: {
                id: testUser._id.toString(),
            },
        };

        const res = mockResponse();

        await renewMembership(req, res);

        expect(res.status).toHaveBeenCalledWith(201);

        const pendingPayments = await Payment.find({
            membership: testMembership._id,
            purpose: "renewal",
            status: "pending",
        });

        expect(pendingPayments).toHaveLength(1);
        expect(pendingPayments[0].renewalMonths).toBe(2);
    });


    test("Prevents changing a paid payment to failed", async () => {
        testMembership.status = "active";
        await testMembership.save();

        const paidAt = new Date();

        testPayment.status = "paid";
        testPayment.paidAt = paidAt;
        testPayment.renewalAppliedAt = new Date();
        await testPayment.save();

        const req = {
            params: {
                id: testPayment._id.toString(),
            },
            body: {
                status: "failed",
            },
        };

        const res = mockResponse();

        await updatePaymentStatus(req, res);

        expect(res.status).toHaveBeenCalledWith(400);

        const savedPayment = await Payment.findById(testPayment._id);

        expect(savedPayment.status).toBe("paid");
        expect(savedPayment.paidAt.toISOString()).toBe(
            paidAt.toISOString()
        );
    });

    
    test("Successfully refunds an initial membership payment and deactivates membership", async () => {
        testMembership.status = "active";
        await testMembership.save();

        const initialPayment = await Payment.create({
            member: testUser._id,
            membership: testMembership._id,
            purpose: "membership",
            amount: 30,
            currency: "USD",
            paymentMethod: "cash",
            status: "paid",
            paidAt: new Date(),
        });

        const req = {
            params: { id: initialPayment._id.toString() },
        };
        const res = mockResponse();

        await refundPayment(req, res);

        expect(res.status).toHaveBeenCalledWith(200);

        const savedPayment = await Payment.findById(initialPayment._id);
        const savedMembership = await Membership.findById(testMembership._id);

        expect(savedPayment.status).toBe("refunded");
        expect(savedMembership.status).toBe("inactive");
    });

    test("Refunding a renewal does not change membership status or dates", async () => {
        testMembership.status = "active";
        await testMembership.save();

        const originalEndDate = testMembership.endDate.getTime();

        testPayment.status = "paid";
        testPayment.paidAt = new Date();
        testPayment.renewalAppliedAt = new Date();
        await testPayment.save();

        const req = {
            params: { id: testPayment._id.toString() },
        };
        const res = mockResponse();

        await refundPayment(req, res);

        expect(res.status).toHaveBeenCalledWith(200);

        const savedPayment = await Payment.findById(testPayment._id);
        const savedMembership = await Membership.findById(testMembership._id);

        expect(savedPayment.status).toBe("refunded");
        expect(savedMembership.status).toBe("active");
        expect(savedMembership.endDate.getTime()).toBe(originalEndDate);
    });

    test("Prevents refunding the same payment twice", async () => {
        testPayment.status = "paid";
        testPayment.paidAt = new Date();
        await testPayment.save();

        const req = {
            params: { id: testPayment._id.toString() },
        };

        const firstRes = mockResponse();
        await refundPayment(req, firstRes);

        expect(firstRes.status).toHaveBeenCalledWith(200);

        const secondRes = mockResponse();
        await refundPayment(req, secondRes);

        expect(secondRes.status).toHaveBeenCalledWith(400);

        const savedPayment = await Payment.findById(testPayment._id);
        expect(savedPayment.status).toBe("refunded");
    });

    test("Rejects refunding a pending payment", async () => {
        const req = {
            params: { id: testPayment._id.toString() },
        };
        const res = mockResponse();

        await refundPayment(req, res);

        expect(res.status).toHaveBeenCalledWith(400);

        const savedPayment = await Payment.findById(testPayment._id);
        expect(savedPayment.status).toBe("pending");
    });

    test("Rejects refunding a failed payment", async () => {
        testPayment.status = "failed";
        await testPayment.save();

        const req = {
            params: { id: testPayment._id.toString() },
        };
        const res = mockResponse();

        await refundPayment(req, res);

        expect(res.status).toHaveBeenCalledWith(400);

        const savedPayment = await Payment.findById(testPayment._id);
        expect(savedPayment.status).toBe("failed");
    });


    test("Rolls back refund when membership processing fails", async () => {
        testMembership.status = "active";
        await testMembership.save();

        const initialPayment = await Payment.create({
            member: testUser._id,
            membership: testMembership._id,
            purpose: "membership",
            amount: 30,
            currency: "USD",
            paymentMethod: "cash",
            status: "paid",
            paidAt: new Date(),
        });

        // Remove the membership to simulate a missing membership.
        await Membership.deleteOne({ _id: testMembership._id });

        const req = {
            params: { id: initialPayment._id.toString() },
        };
        const res = mockResponse();

        await refundPayment(req, res);

        expect(res.status).toHaveBeenCalledWith(200);

        const savedPayment = await Payment.findById(initialPayment._id);
        expect(savedPayment.status).toBe("refunded");
    });


});
