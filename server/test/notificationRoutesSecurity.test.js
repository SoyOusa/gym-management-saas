
const request = require("supertest");
const jwt = require("jsonwebtoken");

jest.mock("../models/User", () => ({
    findById: jest.fn(),
}));

jest.mock("../controllers/notificationController", () => ({
    getMyNotifications: jest.fn((req, res) => {
        res.status(200).json({ notifications: [] });
    }),

    getUnreadCount: jest.fn((req, res) => {
        res.status(200).json({ unreadCount: 0 });
    }),

    markNotificationAsRead: jest.fn((req, res) => {
        res.status(200).json({ message: "Notification marked as read" });
    }),

    markAllNotificationsAsRead: jest.fn((req, res) => {
        res.status(200).json({ message: "All notifications marked as read" });
    }),
}));

const User = require("../models/User");
const app = require("../app");

const secret = "test-jwt-secret";
const userId = "507f1f77bcf86cd799439011";

function createToken(id = userId) {
    return jwt.sign({ id }, secret);
}

function mockUser(role, isActive = true) {
    User.findById.mockReturnValue({
        select: jest.fn().mockResolvedValue({
            _id: userId,
            role,
            isActive,
        }),
    });
}

describe("Notification route security", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    test("Unauthenticated user cannot access notifications", async () => {
        const response = await request(app)
            .get("/api/notifications");

        expect(response.statusCode).toBe(401);
    });

    test("Admin cannot access member notification routes", async () => {
        mockUser("admin");

        const response = await request(app)
            .get("/api/notifications")
            .set("Authorization", `Bearer ${createToken()}`);

        expect(response.statusCode).toBe(403);
    });

    test("Trainer cannot access member notification routes", async () => {
        mockUser("trainer");

        const response = await request(app)
            .get("/api/notifications")
            .set("Authorization", `Bearer ${createToken()}`);

        expect(response.statusCode).toBe(403);
    });

    test("Active member can access notifications", async () => {
        mockUser("member");

        const response = await request(app)
            .get("/api/notifications")
            .set("Authorization", `Bearer ${createToken()}`);

        expect(response.statusCode).toBe(200);
        expect(response.body).toEqual({
            notifications: [],
        });
    });

    test("Inactive member cannot access notifications", async () => {
        mockUser("member", false);

        const response = await request(app)
            .get("/api/notifications")
            .set("Authorization", `Bearer ${createToken()}`);

        expect(response.statusCode).toBe(403);
        expect(response.body).toEqual({
            message: "Account is inactive",
        });
    });
});
