const request = require("supertest");
const jwt = require("jsonwebtoken");

jest.mock("../models/User", () => ({ findById: jest.fn() }));
jest.mock("../controllers/adminNotificationController", () => ({
    getAdminNotifications: jest.fn((req, res) => {
        res.status(200).json({ notifications: [] });
    }),
}));

const User = require("../models/User");
const app = require("../app");

const secret = "test-jwt-secret";
const userId = "507f1f77bcf86cd799439011";

function createToken() {
    return jwt.sign({ id: userId }, secret);
}

function mockUser(role) {
    User.findById.mockReturnValue({
        select: jest.fn().mockResolvedValue({
            _id: userId,
            role,
            isActive: true,
        }),
    });
}

describe("Admin notification route security", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    test("rejects unauthenticated requests", async () => {
        const response = await request(app).get("/api/admin/notifications");
        expect(response.statusCode).toBe(401);
    });

    test.each(["member", "trainer"])("rejects %s users", async (role) => {
        mockUser(role);

        const response = await request(app)
            .get("/api/admin/notifications")
            .set("Authorization", `Bearer ${createToken()}`);

        expect(response.statusCode).toBe(403);
    });

    test("allows an authenticated admin", async () => {
        mockUser("admin");

        const response = await request(app)
            .get("/api/admin/notifications")
            .set("Authorization", `Bearer ${createToken()}`);

        expect(response.statusCode).toBe(200);
        expect(response.body).toEqual({ notifications: [] });
    });
});
