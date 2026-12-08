const User = require("../models/User");
const { sendEmail } = require("../services/emailService");
const mongoose = require("mongoose");
const Payment = require("../models/Payment");
const Membership = require("../models/Membership");
const calculateRenewalEndDate = require("../utils/membershipRenewal");
const membershipPlans = require("../config/membershipPlans");



const createPayment = async (req, res) => {
    try {
        const {
            membershipId,
            paymentMethod,
            transactionId,
        } = req.body || {};

        // Validate required fields
        if (!membershipId || !paymentMethod) {
            return res.status(400).json({
                message: "Membership ID and payment method are required",
            });
        }

        // Validate membership ID
        if (!mongoose.Types.ObjectId.isValid(membershipId)) {
            return res.status(400).json({
                message: "Invalid membership ID",
            });
        }

        // Validate payment method
        const allowedMethods = [
            "cash",
            "card",
            "bank_transfer",
        ];

        if (!allowedMethods.includes(paymentMethod)) {
            return res.status(400).json({
                message: "Invalid payment method",
            });
        }

        // Find membership belonging to the logged-in member
        const membership = await Membership.findOne({
            _id: membershipId,
            user: req.user.id,
        });

        if (!membership) {
            return res.status(404).json({
                message: "Membership not found",
            });
        }

        // Only pending memberships can receive an initial payment
        if (membership.status !== "pending") {
            return res.status(400).json({
                message: "Only pending memberships can receive an initial payment",
            });
        }

        // Calculate the price on the server
        const plan = membershipPlans[membership.membershipType];

        if (!plan) {
            return res.status(400).json({
                message: "Invalid membership plan",
            });
        }

        // Create a pending payment
        const payment = await Payment.create({
            member: membership.user,
            membership: membership._id,
            purpose: "membership",
            amount: plan.monthlyPrice,
            currency: plan.currency,
            paymentMethod,
            transactionId,
            status: "pending",
        });

        return res.status(201).json({
            message: "Payment created successfully",
            payment,
        });
    } catch (error) {
        console.error("Error creating payment:", error);

        return res.status(500).json({
            message: "Server error",
        });
    }
};


// Admin: Get all payments
const getAllPayments = async (req, res) => {
    try {
        const payments = await Payment.find()
            .populate("member", "firstName lastName email")
            .populate("membership", "membershipType status")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            count: payments.length,
            payments,
        });
    } catch (error) {
        console.error("Error fetching payments:", error);

        return res.status(500).json({
            message: "Server error",
        });
    }
};


// Admin: Export payments as CSV
const exportPaymentsCSV = async (req, res) => {
    try {
        const { startDate, endDate } = req.query || {};

        const parseDate = (value) => {
            if (
                typeof value !== "string" ||
                !/^\d{4}-\d{2}-\d{2}$/.test(value)
            ) {
                return null;
            }

            const date = new Date(`${value}T00:00:00.000Z`);

            if (
                Number.isNaN(date.getTime()) ||
                date.toISOString().slice(0, 10) !== value
            ) {
                return null;
            }

            return date;
        };

        const start = startDate ? parseDate(startDate) : null;
        const end = endDate ? parseDate(endDate) : null;

        if ((startDate && !start) || (endDate && !end)) {
            return res.status(400).json({
                message: "Dates must be valid and use YYYY-MM-DD format",
            });
        }

        if (start && end && start > end) {
            return res.status(400).json({
                message: "startDate cannot be after endDate",
            });
        }

        const filter = {};

        if (start || end) {
            filter.createdAt = {};

            if (start) {
                filter.createdAt.$gte = start;
            }

            if (end) {
                const dayAfterEnd = new Date(end);
                dayAfterEnd.setUTCDate(dayAfterEnd.getUTCDate() + 1);
                filter.createdAt.$lt = dayAfterEnd;
            }
        }

        const payments = await Payment.find(filter)
            .populate("member", "firstName lastName email")
            .populate("membership", "membershipType status")
            .sort({ createdAt: -1 });

        const headers = [
            "Payment ID",
            "Member Name",
            "Member Email",
            "Membership Type",
            "Membership Status",
            "Purpose",
            "Amount",
            "Currency",
            "Payment Method",
            "Payment Status",
            "Transaction ID",
            "Created At",
            "Paid At",
        ];

        // Escape CSV values and guard against spreadsheet formula injection.
        const escapeCSV = (value) => {
            let text = value == null ? "" : String(value);

            if (/^[\s]*[=+\-@]/.test(text)) {
                text = `'${text}`;
            }

            return `"${text.replace(/"/g, '""')}"`;
        };

        const rows = payments.map((payment) => {
            const memberName = payment.member
                ? `${payment.member.firstName || ""} ${payment.member.lastName || ""}`.trim()
                : "";

            return [
                payment._id,
                memberName,
                payment.member?.email,
                payment.membership?.membershipType,
                payment.membership?.status,
                payment.purpose,
                payment.amount,
                payment.currency,
                payment.paymentMethod,
                payment.status,
                payment.transactionId,
                payment.createdAt?.toISOString(),
                payment.paidAt?.toISOString(),
            ];
        });

        const csv = [
            headers.map(escapeCSV).join(","),
            ...rows.map((row) => row.map(escapeCSV).join(",")),
        ].join("\r\n");

        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
            "Content-Disposition",
            'attachment; filename="payments.csv"'
        );

        return res.status(200).send(csv);
    } catch (error) {
        console.error("Error exporting payments:", error);

        return res.status(500).json({
            message: "Server error",
        });
    }
};

// Admin: Get payment by ID
const getPaymentById = async (req, res) => {
    try {
        const { id } = req.params;

        // Validate payment ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid payment ID",
            });
        }

        // Find payment
        const payment = await Payment.findById(id)
            .populate("member", "firstName lastName email")
            .populate("membership", "membershipType status");

        if (!payment) {
            return res.status(404).json({
                message: "Payment not found",
            });
        }

        return res.status(200).json({
            payment,
        });
    } catch (error) {
        console.error("Error fetching payment:", error);

        return res.status(500).json({
            message: "Server error",
        });
    }
};

// Admin: Update payment status
const updatePaymentStatus = async (req, res) => {
    const {id} = req.params;
    const {status} = req.body || {};


    // Validate payment ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
            message: "Invalid payment ID",
        });
    }

    // Validate new status
    if (!["paid", "failed"].includes(status)) {
        return res.status(400).json({
            message: "Status must be paid or failed",
        });
    }

    const session = await mongoose.startSession();

    try {
        let updatedPayment;

        await session.withTransaction(async () =>{
            //Atoming claim the pending payment.
            //Concurrent confirmatipns cannot both succeed.
            const payment = await Payment.findOneAndUpdate(
                {
                    _id: id,
                    status: "pending",
                },
                {
                    $set: {
                        status,
                        paidAt: status ==="paid" ? new Date() : null,
                    },
                },
                {
                    returnDocument: "after",
                    session,
                }
            );

            if (!payment) {
                const error = new Error(
                    "Payment not found or already finalized"
                );
                error.statusCode = 400;
                throw error;
            }
            
            // Apply membership changes only after payment is confirmed as paid.
            if (status === "paid") {

                if (!["membership", "renewal"].includes(payment.purpose)) {
                    const error = new Error("Invalid payment purpose");
                    error.statusCode = 400;
                    throw error;
}

                const membership = await Membership.findById(
                    payment.membership
                ).session(session);

                if (!membership) {
                    const error = new Error("Membership not found");
                    error.statusCode = 404;
                    throw error;
                }

                // Ensure the payment belongs to the membership owner.
                if (payment.member.toString() !== membership.user.toString()) {
                    const error = new Error(
                        payment.purpose === "renewal"
                            ? "Renewal payment member does not match membership owner"
                            : "Payment member does not match membership owner"
                    );
                    error.statusCode = 400;
                    throw error;
                }

                // Verify the membership plan.
                const plan = membershipPlans[membership.membershipType];

                if (!plan) {
                    const error = new Error("Invalid membership plan");
                    error.statusCode = 400;
                    throw error;
                }

                // Handle initial membership payment.
                if (payment.purpose === "membership") {
                    if (membership.status !== "pending") {
                        const error = new Error(
                            "Only pending memberships can be activated by an initial payment"
                        );
                        error.statusCode = 400;
                        throw error;
                    }

                    if (
                        payment.amount !== plan.monthlyPrice ||
                        payment.currency !== plan.currency
                    ) {
                        const error = new Error(
                            "Membership payment amount or currency does not match the membership plan"
                        );
                        error.statusCode = 400;
                        throw error;
                    }

                    membership.status = "active";

                    await membership.save({ session });
                }

                // Handle renewal payment.
                if (payment.purpose === "renewal") {
                    if (
                        !Number.isInteger(payment.renewalMonths) ||
                        payment.renewalMonths < 1 ||
                        payment.renewalMonths > 12
                    ) {
                        const error = new Error("Invalid renewal months");
                        error.statusCode = 400;
                        throw error;
                    }

                    if (membership.status === "inactive") {
                        const error = new Error(
                            "Inactive membership cannot be renewed"
                        );
                        error.statusCode = 400;
                        throw error;
                    }

                    const expectedAmount =
                        plan.monthlyPrice * payment.renewalMonths;

                    if (
                        payment.amount !== expectedAmount ||
                        payment.currency !== plan.currency
                    ) {
                        const error = new Error(
                            "Renewal payment amount or currency does not match the membership plan"
                        );
                        error.statusCode = 400;
                        throw error;
                    }

                    membership.endDate = calculateRenewalEndDate(
                        membership.endDate,
                        payment.renewalMonths
                    );

                    membership.status = "active";

                    await membership.save({ session });

                    payment.renewalAppliedAt = new Date();
                    await payment.save({ session });
                }
            }
            updatedPayment = payment;

        });

        // Send confirmation email only after a successful payment transaction.
        if (status === "paid") {
            try {
                const member = await User.findById(updatedPayment.member);

                if (member && member.email) {


                    const purposeText =
                        updatedPayment.purpose === "renewal"
                            ? "membership renewal"
                            : "membership";

                    const message =
                        `Your ${purposeText} payment of ` +
                        ` ${updatedPayment.currency} ${updatedPayment.amount} was successful`;
                        

                    await sendEmail({
                        to: member.email,
                        subject: "Gym membership payment confirmation",
                        text: message,
                        html: `
                            <h2>Payment Successful!</h2>
                            <p>Hello ${member.firstName},</p>
                            <p>${message}</p>
                            <p>Thank you for being a member of our gym!</p>
                        `,
                    });
                }
            } catch (emailError) {
                console.error(
                    "Payment confirmation email failed:",
                    emailError.message
                );
            }
        }
        return res.status(200).json({
            message: "Payment status updated successfully",
            payment: updatedPayment,

        });
        
    } catch (error) {
        if (!error.statusCode) {
            console.error("Error updating payment status:", error);
        }
        

        return res.status(error.statusCode || 500).json({
            message: error.statusCode 
            ? error.message 
            : "Server error",
        });
    } finally {
        await session.endSession();
    }
};

//Member: Get own payment history 
const getMyPayments = async(req,res) => {
    try{
        const payments = await Payment.find({
            member: req.user.id,
        })
            .populate("membership", "membershipType stats startDate endDate")
            .sort({createdAt: -1});
        
        return res.status(200).json({
            count: payments.length,
            payments,
        });
    } catch (error) {
        console.error("Error fetching member payments", error);

        return res.status(500).json({
            message:"Server error",
        });
    }
};

// Admin: Get revenue summary

const getRevenueSummary = async (req, res) => {
    try {
        const { startDate, endDate} = req.query || {};

        //validate YYYY-MM-DD dates and ensure they are real calendar dates.
        const parseDate = (value) =>{
            if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
                return null;

            }

            const date = new Date(`${value}T00:00:00.000Z`);

            if (
                Number.isNaN(date.getTime()) ||
                date.toISOString().slice(0, 10) !== value
            ) {
                return null;
            }
            return date;
        };

        const start = startDate ? parseDate(startDate) : null;
        const end = endDate ? parseDate(endDate) : null;

        if((startDate && !start) || (endDate && !end)) {
            return res.status(400).json({
                message: "Dates must be valid and use YYYY-MM-DD format"
            });
        }

        if (start && end && start > end) {
            return res.status(400).json({
                message:"startDate cannot be after endDate"
            });
        }
        //Build an inclusive date range using UTC boundaries
        const dateFilter = {};
        
        if (start) {
            dateFilter.$gte = start;
        }

        if (end) {
            const dayAfterEnd = new Date(end);
            dayAfterEnd.setUTCDate(dayAfterEnd.getUTCDate() + 1);
            dateFilter.$lt = dayAfterEnd;
        }
        const pipeline = [];

        if (start || end) {
            pipeline.push({
                $match: {
                    createdAt: dateFilter
                }
            });
        }

        pipeline.push(
            {
                $group: {
                    _id: null,

                    totalPayments: {$sum: 1},

                    paidPayments: {
                        $sum: {
                            $cond: [{ $eq: ["$status", "paid"] }, 1, 0]
                        }
                    },

                    pendingPayments: {
                        $sum: {
                            $cond: [{ $eq: ["$status", "pending"] }, 1, 0]
                        }
                    },
                    failedPayments: {
                        $sum: {
                            $cond: [{ $eq: ["$status", "failed"] }, 1, 0]
                        }
                    },

                    refundedPayments: {
                        $sum: {
                            $cond: [{ $eq: ["$status", "refunded"] }, 1, 0]
                        }
                    },

                    grossRevenue: {
                        $sum: {
                            $cond: [
                                { $eq: ["$status", "paid"] },
                                "$amount",
                                0
                            ]
                        }
                    },

                    refundedAmount: {
                        $sum: {
                            $cond: [
                                { $eq: ["$status", "refunded"] },
                                "$amount",
                                0
                            ]
                        }
                    }
                }
            },
            {
                $project: {
                    _id: 0,
                    totalPayments: 1,
                    paidPayments: 1,
                    pendingPayments: 1,
                    failedPayments: 1,
                    refundedPayments: 1,
                    grossRevenue: 1,
                    refundedAmount: 1,
                    netRevenue: {
                        $subtract: ["$grossRevenue", "$refundedAmount"]
                    }
                }
            }
        );


        const summary = await Payment.aggregate(pipeline);

        const result = summary[0] || {
            totalPayments: 0,
            paidPayments: 0,
            pendingPayments: 0,
            failedPayments: 0,
            refundedPayments: 0,
            grossRevenue: 0,
            refundedAmount: 0,
            netRevenue: 0
        };

        return res.status(200).json({
            currency: "USD",
            totalPayments: result.totalPayments,
            paidPayments: result.paidPayments,
            pendingPayments: result.pendingPayments,
            failedPayments: result.failedPayments,
            refundedPayments: result.refundedPayments,

            // Backward compatibility
            totalRevenue: result.grossRevenue,

            grossRevenue: result.grossRevenue,
            refundedAmount: result.refundedAmount,
            netRevenue: result.netRevenue
        });

    } catch (error) {
        console.error("Revenue summary error:", error);

        return res.status(500).json({
            message: "Server error"
        });
    }
};


const refundPayment = async(req, res) => {
    const { id } = req.params;

    if(!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
            message: "Invalid payment ID",
        });
    }
    
    const session = await mongoose.startSession();

    try{
        let refundedPayment;

        await session.withTransaction(async()=>{
            //only paid payments can be refunded.
            const payment = await Payment.findOneAndUpdate(
                {
                    _id: id,
                    status: "paid",
                },
                {
                    $set: {
                        status: "refunded",
                    },
                },
                {
                    returnDocument: "after",
                    session,
                }   
            );
            if(!payment) {
                const error = new Error(
                    "Payment not found or is not eligible for a refund"
                );
                error.statusCode = 400;
                throw error;
            }

            if(payment.purpose === "membership") {
                //check whether another paid payment supports this membership.
                const otherPaidPayment = await Payment.exists({
                    membership: payment.membership,
                    _id: {$ne: payment._id},
                    status: "paid",
                }).session(session);

                if(!otherPaidPayment) {
                    await Membership.updateOne(
                        {
                            _id: payment.membership,
                            user: payment.member,
                            status: "active"
                        },
                        {
                            $set: {
                                status: "inactive",
                            },
                        },
                        { session}
                    );
                }
            }
            
            //Renewal refunds do not change membership dates or status
            refundedPayment = payment;
        });
        return res.status(200).json({
            message: "Payment refunded successfully",
            payment: refundedPayment,
        });
    } catch(error) {
        if(!error.statusCode) {
            console.error("Error refunding payment:", error);
        }

        return res.status(error.statusCode || 500).json({
            message: error.statusCode
                ? error.message
                : "Server error",
        });
    
    } finally {
        await session.endSession();
    }
}


module.exports = {
    createPayment,
    getAllPayments,
    getPaymentById,
    updatePaymentStatus,
    getMyPayments,
    getRevenueSummary,
    refundPayment,
    exportPaymentsCSV,
};