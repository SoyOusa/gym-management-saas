
const mongoose = require("mongoose");

jest.mock("../models/Notification", () => ({
    find: jest.fn(),
    countDocuments: jest.fn(),
    findOneAndUpdate: jest.fn(),
    updateMany: jest.fn(),
}));

const Notification = require("../models/Notification");

const {
    getMyNotifications,
    getUnreadCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
} = require("../controllers/notificationController");

const memberId = "507f1f77bcf86cd799439091";
const notificationId = "507f1f77bcf86cd799439092";

function mockRequest(id = notificationId, query ={}) {
    return {
        params: { id },
        query,
        user: { id: memberId, role: "member" },
    };
}

function mockResponse() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

beforeEach(() => {
    jest.resetAllMocks();
});


describe("Notification controller - getMyNotifications", () => {
    const notifications = [
        { _id: notificationId, isRead: false },
    ];

    function mockFindChain(results = notifications) {
        const limit = jest.fn().mockResolvedValue(results);
        const skip = jest.fn().mockReturnValue({ limit });
        const sort = jest.fn().mockReturnValue({ skip });

        Notification.find.mockReturnValue({ sort });

        return { sort, skip, limit };
    }

    test("Returns the logged-in member's notifications with default pagination", async () => {
        const { sort, skip, limit } = mockFindChain();
        Notification.countDocuments.mockResolvedValue(1);

        const res = mockResponse();

        await getMyNotifications(mockRequest(), res);

        expect(Notification.find).toHaveBeenCalledWith({
            user: memberId,
        });
        expect(sort).toHaveBeenCalledWith({ createdAt: -1 });
        expect(skip).toHaveBeenCalledWith(0);
        expect(limit).toHaveBeenCalledWith(10);

        expect(Notification.countDocuments).toHaveBeenCalledWith({
            user: memberId,
        });

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            count: 1,
            total: 1,
            page: 1,
            limit: 10,
            totalPages: 1,
            notifications,
        });
    });

    test("Uses the requested page and limit", async () => {
        const { skip, limit } = mockFindChain();
        Notification.countDocuments.mockResolvedValue(25);

        const res = mockResponse();

        await getMyNotifications(
            mockRequest(notificationId, { page: "2", limit: "5" }),
            res
        );

        expect(skip).toHaveBeenCalledWith(5);
        expect(limit).toHaveBeenCalledWith(5);

        expect(res.json).toHaveBeenCalledWith({
            count: 1,
            total: 25,
            page: 2,
            limit: 5,
            totalPages: 5,
            notifications,
        });
    });

    test("Does not allow a limit greater than 50", async () => {
        const { limit } = mockFindChain();
        Notification.countDocuments.mockResolvedValue(100);

        const res = mockResponse();

        await getMyNotifications(
            mockRequest(notificationId, { page: "1", limit: "100" }),
            res
        );

        expect(limit).toHaveBeenCalledWith(50);

        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                limit: 50,
                totalPages: 2,
            })
        );
    });

    test("Returns an empty list when the requested page has no notifications", async () => {
        mockFindChain([]);
        Notification.countDocuments.mockResolvedValue(10);

        const res = mockResponse();

        await getMyNotifications(
            mockRequest(notificationId, { page: "3", limit: "5" }),
            res
        );

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            count: 0,
            total: 10,
            page: 3,
            limit: 5,
            totalPages: 2,
            notifications: [],
        });
    });

    test("Returns 500 when fetching notifications fails", async () => {
        Notification.find.mockImplementation(() => {
            throw new Error("Database error");
        });

        const res = mockResponse();

        await getMyNotifications(mockRequest(), res);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({
            message: "Server error",
        });
    });

    test("Returns 500 when counting notifications fails", async () => {
        mockFindChain();
        Notification.countDocuments.mockRejectedValue(
            new Error("Database error")
        );

        const res = mockResponse();

        await getMyNotifications(mockRequest(), res);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({
            message: "Server error",
        });
    });
});


describe("Notification controller - getUnreadCount", () => {
    test("Returns the unread notification count", async () => {
        Notification.countDocuments.mockResolvedValue(3);

        const res = mockResponse();

        await getUnreadCount(mockRequest(), res)   ;

        expect(Notification.countDocuments).toHaveBeenCalledWith({
            user: memberId,
            isRead: false,
        });
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            unreadCount: 3,
        });
    });

    test("Returns 500 when counting notifications fails", async () => {
        Notification.countDocuments.mockRejectedValue(
            new Error("Database error")
        );

        const res = mockResponse();

        await getUnreadCount(mockRequest(), res);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({
            message: "Server error",
        });
    });
});

describe("Notification controller - markNotificationAsRead", () => {
    test("Rejects an invalid notification ID", async () => {
        const res = mockResponse();

        await markNotificationAsRead(mockRequest("invalid-id"), res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({
            message: "Invalid notification ID",
        });
        expect(Notification.findOneAndUpdate).not.toHaveBeenCalled();
    });

    test("Marks a notification as read when it belongs to the member", async () => {
        const notification = {
            _id: notificationId,
            isRead: true,
        };

        Notification.findOneAndUpdate.mockResolvedValue(notification);

        const res = mockResponse();

        await markNotificationAsRead(mockRequest(), res);

        expect(Notification.findOneAndUpdate).toHaveBeenCalledWith(
            {
                _id: notificationId,
                user: memberId,
            },
            {
                $set: expect.objectContaining({
                    isRead: true,
                    readAt: expect.any(Date),
                }),
            },
            { new: true }
        );

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            message: "Notification marked as read",
            notification,
        });
    });

    test("Returns 404 when the notification does not belong to the member", async () => {
        Notification.findOneAndUpdate.mockResolvedValue(null);

        const res = mockResponse();

        await markNotificationAsRead(mockRequest(), res);

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith({
            message: "Notification not found",
        });
    });

    test("Returns 500 when updating a notification fails", async () => {
        Notification.findOneAndUpdate.mockRejectedValue(
            new Error("Database error")
        );

        const res = mockResponse();

        await markNotificationAsRead(mockRequest(), res);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({
            message: "Server error",
        });
    });
});

describe("Notification controller - markAllNotificationsAsRead", () => {
    test("Marks all unread notifications belonging to the member as read", async () => {
        Notification.updateMany.mockResolvedValue({ modifiedCount: 2 });

        const res = mockResponse();

        await markAllNotificationsAsRead(mockRequest(), res);

        expect(Notification.updateMany).toHaveBeenCalledWith(
            {
                user: memberId,
                isRead: false,
            },
            {
                $set: expect.objectContaining({
                    isRead: true,
                    readAt: expect.any(Date),
                }),
            }
        );

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            message: "All notifications marked as read",
        });
    });

    test("Returns 500 when updating all notifications fails", async () => {
        Notification.updateMany.mockRejectedValue(
            new Error("Database error")
        );

        const res = mockResponse();

        await markAllNotificationsAsRead(mockRequest(), res);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({
            message: "Server error",
        });
    });
});
