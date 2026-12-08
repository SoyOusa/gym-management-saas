require("dotenv").config();

const { sendEmail } = require("./services/emailService");

const testEmail = async () => {
    try {
        const result = await sendEmail({
            to: process.env.SMTP_USER,
            subject: "Gym Management SaaS - Email Test",
            text: "Your Gmail SMTP configuration is working!",
            html: "<h2>Email configuration successful!</h2><p>Your Gym Management SaaS email service is working.</p>",
        });

        console.log("Email sent successfully:", result.messageId);
    } catch (error) {
        console.error("Email sending failed:", error.message);
    }
};

testEmail();