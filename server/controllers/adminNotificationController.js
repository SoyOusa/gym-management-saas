const Membership = require("../models/Membership");
const Payment = require("../models/Payment");
const User = require("../models/User");

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_CANDIDATES = 10000;

function parsePositiveInteger(value, fallback) {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^\d+$/.test(value)) return null;

    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function memberSummary(user) {
    if (!user) return null;

    return {
        id: String(user._id),
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
    };
}

function daysBetween(laterDate, earlierDate) {
    const laterDay = Date.UTC(
        laterDate.getUTCFullYear(),
        laterDate.getUTCMonth(),
        laterDate.getUTCDate()
    );
    const earlierDay = Date.UTC(
        earlierDate.getUTCFullYear(),
        earlierDate.getUTCMonth(),
        earlierDate.getUTCDate()
    );
    return Math.max(0, Math.round((laterDay - earlierDay) / DAY_IN_MS));
}

function mapExpiringMembership(membership, now) {
    const endDate = new Date(membership.endDate);
    const daysRemaining = daysBetween(endDate, now);
    const member = memberSummary(membership.user);
    const name = member ? `${member.firstName} ${member.lastName}`.trim() : "A member";

    return {
        id: `membership_expiring:${membership._id}`,
        type: "membership_expiring",
        title: "Membership Expiring Soon",
        message: `${name}'s ${membership.membershipType} membership expires in ${daysRemaining} day${daysRemaining === 1 ? "" : "s"}.`,
        severity: "warning",
        createdAt: new Date(endDate.getTime() - 7 * DAY_IN_MS),
        member,
        metadata: {
            membershipId: String(membership._id),
            membershipType: membership.membershipType,
            expirationDate: endDate,
            daysRemaining,
        },
    };
}

function mapExpiredMembership(membership, now) {
    const endDate = new Date(membership.endDate);
    const daysOverdue = daysBetween(now, endDate);
    const member = memberSummary(membership.user);
    const name = member ? `${member.firstName} ${member.lastName}`.trim() : "A member";

    return {
        id: `membership_expired:${membership._id}`,
        type: "membership_expired",
        title: "Membership Expired",
        message: `${name}'s ${membership.membershipType} membership has expired${daysOverdue ? ` ${daysOverdue} day${daysOverdue === 1 ? "" : "s"} ago` : ""}.`,
        severity: "critical",
        createdAt: endDate,
        member,
        metadata: {
            membershipId: String(membership._id),
            membershipType: membership.membershipType,
            expirationDate: endDate,
            daysOverdue,
        },
    };
}

function mapPendingPayment(payment) {
    const member = memberSummary(payment.member);
    const name = member ? `${member.firstName} ${member.lastName}`.trim() : "A member";
    const createdAt = new Date(payment.createdAt);

    return {
        id: `pending_payment:${payment._id}`,
        type: "pending_payment",
        title: "Payment Pending",
        message: `${name} has a ${payment.currency} ${Number(payment.amount).toFixed(2)} ${payment.purpose} payment awaiting confirmation.`,
        severity: "warning",
        createdAt,
        member,
        metadata: {
            paymentId: String(payment._id),
            membershipId: payment.membership ? String(payment.membership) : null,
            amount: payment.amount,
            currency: payment.currency,
            paymentMethod: payment.paymentMethod,
            purpose: payment.purpose,
        },
    };
}

function mapNewMember(user) {
    const member = memberSummary(user);
    const createdAt = new Date(user.createdAt);
    const name = member ? `${member.firstName} ${member.lastName}`.trim() : "A new member";

    return {
        id: `new_member:${user._id}`,
        type: "new_member",
        title: "New Member Registration",
        message: `${name} joined RISEN GYM.`,
        severity: "info",
        createdAt,
        member,
        metadata: {
            userId: String(user._id),
            email: user.email,
            registeredAt: createdAt,
        },
    };
}

const getAdminNotifications = async (req, res) => {
    try {
        const query = req.query || {};
        const unknownParameters = Object.keys(query).filter(
            (key) => key !== "page" && key !== "limit"
        );

        if (unknownParameters.length) {
            return res.status(400).json({
                message: `Unsupported query parameter: ${unknownParameters[0]}`,
            });
        }

        const page = parsePositiveInteger(query.page, 1);
        const limit = parsePositiveInteger(query.limit, DEFAULT_LIMIT);

        if (!page || !limit || limit > MAX_LIMIT) {
            return res.status(400).json({
                message: `Page must be a positive integer and limit must be between 1 and ${MAX_LIMIT}`,
            });
        }

        const skip = (page - 1) * limit;
        const candidateLimit = skip + limit;

        if (!Number.isSafeInteger(candidateLimit) || candidateLimit > MAX_CANDIDATES) {
            return res.status(400).json({
                message: `Requested page exceeds the maximum of ${MAX_CANDIDATES} notifications`,
            });
        }

        const now = new Date();
        const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
        const afterNextWeek = new Date(today.getTime() + 8 * DAY_IN_MS);
        const expiringFilter = {
            status: "active",
            endDate: { $gte: today, $lt: afterNextWeek },
        };
        const expiredFilter = {
            $or: [
                { status: "expired" },
                { status: "active", endDate: { $lt: today } },
            ],
        };
        const pendingPaymentFilter = { status: "pending" };
        const newMemberFilter = {
            role: "member",
            createdAt: { $gte: new Date(now.getTime() - 7 * DAY_IN_MS) },
        };

        const [
            expiringMemberships,
            expiredMemberships,
            pendingPayments,
            newMembers,
            expiringCount,
            expiredCount,
            pendingPaymentCount,
            newMemberCount,
        ] = await Promise.all([
            Membership.find(expiringFilter)
                .select("membershipType endDate user createdAt updatedAt")
                .populate("user", "firstName lastName email")
                .sort({ endDate: -1, _id: -1 })
                .limit(candidateLimit),
            Membership.find(expiredFilter)
                .select("membershipType endDate status user createdAt updatedAt")
                .populate("user", "firstName lastName email")
                .sort({ endDate: -1, _id: -1 })
                .limit(candidateLimit),
            Payment.find(pendingPaymentFilter)
                .select("member membership amount currency paymentMethod purpose createdAt")
                .populate("member", "firstName lastName email")
                .sort({ createdAt: -1, _id: -1 })
                .limit(candidateLimit),
            User.find(newMemberFilter)
                .select("firstName lastName email createdAt")
                .sort({ createdAt: -1, _id: -1 })
                .limit(candidateLimit),
            Membership.countDocuments(expiringFilter),
            Membership.countDocuments(expiredFilter),
            Payment.countDocuments(pendingPaymentFilter),
            User.countDocuments(newMemberFilter),
        ]);

        const notifications = [
            ...expiringMemberships.map((membership) => mapExpiringMembership(membership, now)),
            ...expiredMemberships.map((membership) => mapExpiredMembership(membership, now)),
            ...pendingPayments.map(mapPendingPayment),
            ...newMembers.map(mapNewMember),
        ].sort((a, b) => {
            const dateDifference = new Date(b.createdAt) - new Date(a.createdAt);
            return dateDifference || b.id.localeCompare(a.id);
        });

        const summary = {
            expiringMemberships: expiringCount,
            expiredMemberships: expiredCount,
            pendingPayments: pendingPaymentCount,
            newMembers: newMemberCount,
        };
        summary.total = Object.values(summary).reduce((total, count) => total + count, 0);

        const pageNotifications = notifications.slice(skip, skip + limit);

        return res.status(200).json({
            summary,
            count: pageNotifications.length,
            total: summary.total,
            page,
            limit,
            totalPages: Math.ceil(summary.total / limit),
            notifications: pageNotifications,
        });
    } catch (error) {
        console.error("Get admin notifications error:", error);
        return res.status(500).json({ message: "Server error" });
    }
};

module.exports = { getAdminNotifications };
