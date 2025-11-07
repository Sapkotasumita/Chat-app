const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const { createServer } = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const connectDB = require("./config/db");
const Chat = require("./models/Chat");
const User = require("./models/User");

dotenv.config();
connectDB();

const app = express();
const server = createServer(app);

// Configure Socket.IO with CORS
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

app.use(cors());
app.use(express.json());

// API Routes
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/chats", require("./routes/chatRoutes"));

// In-memory map to track online users
const onlineUsers = new Map();

// Socket.IO logic
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error("No token provided"));

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "secretkey");
    socket.user = decoded; // store user data in socket
    next();
  } catch (err) {
    console.error("Socket auth error:", err.message);
    next(new Error("Authentication failed"));
  }
});

io.on("connection", async (socket) => {
  const userId = socket.user?.id;
  const userName = socket.user?.name;

  if (userId) {
    onlineUsers.set(userId, socket.id);
    console.log(` ${userName} connected (${socket.id})`);

    // Send chat history to the newly connected user
    const history = await Chat.find()
      .populate("sender", "name")
      .sort({ createdAt: 1 });
    socket.emit("chatHistory", history);

    // Broadcast that a new user joined
    io.emit("userJoin", { user: userName, onlineCount: onlineUsers.size });

    // Send stats to all clients
    const totalChats = await Chat.countDocuments();
    const totalUsers = await User.countDocuments();
    io.emit("stats", { totalChats, totalUsers, onlineCount: onlineUsers.size });
  }

  // Handle new chat messages
  socket.on("message", async (data) => {
    try {
      const chat = await Chat.create({
        sender: userId,
        message: data.message,
      });

      const populatedChat = await chat.populate("sender", "name");

      // Broadcast the new message to everyone
      io.emit("message", populatedChat);

      // Update stats (total chats)
      const totalChats = await Chat.countDocuments();
      io.emit("stats", { totalChats, onlineCount: onlineUsers.size });
    } catch (err) {
      console.error("Message save error:", err.message);
    }
  });

  //  Handle user disconnect
  socket.on("disconnect", () => {
    if (userId) {
      onlineUsers.delete(userId);
      io.emit("userLeft", { user: userName, onlineCount: onlineUsers.size });
      console.log(`${userName} disconnected`);
    }
  });
});

// Stats endpoint for frontend dashboard
app.get("/api/stats", async (req, res) => {
  const totalChats = await Chat.countDocuments();
  const totalUsers = await User.countDocuments();
  const onlineCount = onlineUsers.size;
  res.json({ totalChats, totalUsers, onlineCount });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
