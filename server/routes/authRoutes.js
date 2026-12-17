const express = require("express");

const {
    registerUser,
    loginUser,
    getProfile,
    changePassword,
    requestPasswordReset,
    resetPassword,
} = require("../controllers/authController");
const {protect, authorizeRoles} = require("../middleware/authMiddleware");
const router = express.Router();
const { loginLimiter, passwordResetLimiter } = require("../middleware/rateLimiter");

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/forgot-password", passwordResetLimiter, requestPasswordReset);
router.post("/reset-password", passwordResetLimiter, resetPassword);
router.get("/profile", protect, getProfile);
router.get("/admin-test", protect, authorizeRoles("admin"), (req, res) => {
    res.status(200).json({
        message: "Welcome, admin!",
    });
});
router.patch("/change-password", protect, changePassword);

module.exports = router;
