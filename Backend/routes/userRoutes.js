const express = require("express");
const router = express.Router();
const auth = require("../middleware/authMiddleware");
const {
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
} = require("../controllers/userController");

// Get all users
router.get("/", auth, getUsers);

// Get single user by ID
router.get("/:id", auth, getUserById);

// Update user
router.put("/:id", auth, updateUser);

// Delete user
router.delete("/:id", auth, deleteUser);

module.exports = router;
