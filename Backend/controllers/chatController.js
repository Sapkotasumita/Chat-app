const Chat = require("../models/Chat");
const User = require("../models/User");

// Get all chat messages
exports.getChats = async (req, res) => {
  try {
    const chats = await Chat.find()
      .populate("sender", "name email")
      .sort({ createdAt: 1 });
    res.json(chats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Send a new message
exports.sendChat = async (req, res) => {
  try {
    const { message } = req.body;
    const chat = await Chat.create({ sender: req.user, message });
    res.status(201).json(chat);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get chat statistics
exports.getChatStats = async (req, res) => {
  try {
    const totalChats = await Chat.countDocuments();
    const totalUsers = await User.countDocuments();
    res.json({ totalChats, totalUsers });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
