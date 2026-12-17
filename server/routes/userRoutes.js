const express = require("express");

const {
    protect,
    authorizeRoles,
} = require("../middleware/authMiddleware");

const {
    getAllUsers,
    getUserById,
    updateUser,
    getMyAdminProfile,
    updateMyAdminProfile
} = require("../controllers/userController");

const router = express.Router();

router.get(
    "/",
    protect,
    authorizeRoles("admin"),
    getAllUsers
);
// Admin profile routes
router.get(
    "/admin/profile",
    protect,
    authorizeRoles("admin"),
    getMyAdminProfile
);

router.patch(
    "/admin/profile",
    protect,
    authorizeRoles("admin"),
    updateMyAdminProfile
);


router.get(
    "/:id",
    protect,
    authorizeRoles("admin"),
    getUserById
);

router.patch(
    "/:id",
    protect,
    authorizeRoles("admin"),
    updateUser
);



module.exports = router;