const Membership = require("../models/Membership");
const Notification = require("../models/Notification");
const User = require("../models/User");
const {sendEmail} = require("./emailService");

const EXPIRY_WARNING_DAYS = 7;

//Create a notification once, even if the scheduler runs repeatedly
const createNotification = async(data) => {
    try {
        await Notification.create(data);
        return true;
    } catch (error) {
        //Duplicate notificatin already created for this membership/type
        if(error.code === 11000) {
            return false;
        }

        throw error;
    };
}

// Send membership notification email
const sendMembershipEmail = async (membership, subject, message) => {
    try {
        const user = await User.findById(membership.user);

        if (!user || !user.email) {
            console.log("Email skipped: member email not found");
            return;
        }

        await sendEmail({
            to: user.email,
            subject,
            text: message,
            html: `
                <h2>${subject}</h2>
                <p>Hello ${user.firstName},</p>
                <p>${message}</p>
                <p>Thank you for being a member of our gym!</p>
            `,
        });

        console.log(`Membership email sent to ${user.email}`);
    } catch (error) {
        // Email failure should not stop membership processing.
        console.error("Membership email failed:", error.message);
    }
};
//Notify members whose active memberships expire in exactly 7 days 

const notifyExpiringMemberships = async () => {
    const now = new Date();

    const startOfToday = new Date(now);
    startOfToday.setUTCHours(0, 0, 0, 0);

    const startOfTargetDay = new Date(startOfToday);
    startOfTargetDay.setUTCDate(
        startOfTargetDay.getUTCDate() + EXPIRY_WARNING_DAYS
    );

    const startOfNextDay = new Date(startOfTargetDay);
    startOfNextDay.setUTCDate(
        startOfNextDay.getUTCDate() + 1
    );

    const memberships = await Membership.find({
        status: "active",
        endDate: {
            $gte: startOfTargetDay,
            $lt: startOfNextDay,
        },
    });

    let notificationsCreated = 0;

    for (const membership of memberships) {
        const created = await createNotification({
            user: membership.user,
            membership: membership._id,
            type: "membership_expiring",
            title: "Membership expiring soon",
            message: `Your ${membership.membershipType} membership expires in 7 days. Renew it to continue enjoying your gym access.`,
        });

        // if (created) notificationsCreated++;

        if (created) {
            const message = `Your ${membership.membershipType} membership expires in 7 days. Renew it to continue enjoying your gym access.`
            
            await sendMembershipEmail(
                membership,
                "Your gym membership expires in 7 days",
                message
            );

            notificationsCreated++;
        }
        
        
    }

    return notificationsCreated;
};

// Mark expired memberships and notify their members.
const expireMemberships = async () => {
    try {
        const now = new Date();

        const expiredMemberships = await Membership.find({
            status: "active",
            endDate: { $lt: now },
        });

        let notificationsCreated = 0;

        for (const membership of expiredMemberships) {
            const created = await createNotification({
                user: membership.user,
                membership: membership._id,
                type: "membership_expired",
                title: "Membership expired",
                message: `Your ${membership.membershipType} membership has expired. Renew your membership to regain gym access.`,
            });

            if (created) {
                const message = `Your ${membership.membershipType} membership has expired. Renew your membership to regain gym access.`;

                await sendMembershipEmail(
                    membership,
                    "Your gym membership has expired",
                    message
                );
                notificationsCreated++;
            }

        }

        const result = await Membership.updateMany(
            {
                status: "active",
                endDate: { $lt: now },
            },
            {
                $set: { status: "expired" },
            }
        );

        console.log(
            `Membership expiration check: ${result.modifiedCount} memberships expired, ${notificationsCreated} notifications created`
        );

        return result.modifiedCount;
    } catch (error) {
        console.error("Membership expiration error:", error);
        throw error;
    }
};

module.exports = {
    expireMemberships,
    notifyExpiringMemberships
};