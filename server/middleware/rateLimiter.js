const { rateLimit } = require("express-rate-limit");

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    message: {
        message: "Too many login attempts. Please try again after 15 minutes.",
    },
    standardHeaders: "draft-7",
    legacyHeaders: false,
});

const passwordResetLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    message: {
        message: "Too many password reset attempts. Please try again after 15 minutes.",
    },
    standardHeaders: "draft-7",
    legacyHeaders: false,
});

module.exports = {
    loginLimiter,
    passwordResetLimiter,
};