const express = require("express");
const router = express.Router();
const auth = require("../middleware/authMiddleware");
const {
  getChats,
  sendChat,
  getChatStats,
} = require("../controllers/chatController");
const Chat = require("../models/Chat");
const { io } = require("../server"); // Make sure you export `io` from server.js

// Get all chats
router.get("/", auth, getChats);

// Send new chat message
router.post("/", auth, sendChat);

// Get total chat and user count
router.get("/stats", getChatStats);

// Delete chat message by id
router.delete("/:id", auth, async (req, res) => {
  try {
    const chat = await Chat.findById(req.params.id);
    if (!chat) return res.status(404).json({ message: "Message not found" });

    // Only sender or admin can delete
    if (chat.sender.toString() !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json({ message: "Not authorized" });
    }

    await chat.remove();

    // Emit event to all connected clients so they remove the message
    io.emit("messageDeleted", { messageId: chat._id });

    res.status(200).json({ message: "Message deleted successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
