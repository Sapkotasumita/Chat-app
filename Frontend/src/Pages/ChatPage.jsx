import { useEffect, useRef, useState, useCallback } from "react";
import { io } from "socket.io-client";
import { useNavigate } from "react-router-dom";

export default function ChatPage() {
  const navigate = useNavigate();

  const getStoredData = useCallback(() => {
    try {
      const user = localStorage.getItem("user");
      const token = localStorage.getItem("token");
      return {
        user: user ? JSON.parse(user) : null,
        token: token || null,
      };
    } catch (error) {
      console.error("Error reading localStorage:", error);
      return { user: null, token: null };
    }
  }, []);

  const { user, token } = getStoredData();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [onlineCount, setOnlineCount] = useState(0);
  const [stats, setStats] = useState({ totalChats: 0, totalUsers: 0 });
  const [isConnected, setIsConnected] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);

  const socketRef = useRef(null);
  const bottomRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const navigateRef = useRef(navigate);

  // Update navigate ref
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  // Connect to Socket.IO server
  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }

    const socket = io("http://localhost:5000", {
      auth: { token },
      transports: ["websocket", "polling"],
    });

    socketRef.current = socket;

    // Connection events
    socket.on("connect", () => {
      console.log("Connected to Socket.IO");
      setIsConnected(true);
    });

    socket.on("disconnect", () => {
      console.log("Disconnected from Socket.IO");
      setIsConnected(false);
    });

    // Receive chat history when joining
    socket.on("chatHistory", (history) => {
      setMessages(Array.isArray(history) ? history : []);
      scrollToBottom();
    });

    // Receive new messages
    socket.on("message", (msg) => {
      if (msg && typeof msg === "object") {
        setMessages((prev) => [
          ...prev,
          { ...msg, id: Date.now() + Math.random() },
        ]);
        scrollToBottom();
      }
    });

    // When new user joins
    socket.on("userJoin", (payload) => {
      if (payload && typeof payload.onlineCount === "number") {
        setOnlineCount(payload.onlineCount);
        setMessages((prev) => [
          ...prev,
          {
            system: true,
            message: `🎉 ${payload.user?.name || "A user"} joined the chat`,
            id: Date.now() + Math.random(),
          },
        ]);
      }
    });

    // When user leaves
    socket.on("userLeft", (payload) => {
      if (payload && typeof payload.onlineCount === "number") {
        setOnlineCount(payload.onlineCount);
        setMessages((prev) => [
          ...prev,
          {
            system: true,
            message: `👋 A user left the chat`,
            id: Date.now() + Math.random(),
          },
        ]);
      }
    });

    // Update stats (total chats, users)
    socket.on("stats", (s) => {
      if (s && typeof s === "object") {
        setStats({
          totalChats: s.totalChats ?? 0,
          totalUsers: s.totalUsers ?? 0,
        });
      }
    });

    // Typing indicators
    socket.on("userTyping", (data) => {
      if (data.userId !== user?.id) {
        setTypingUsers((prev) => {
          const filtered = prev.filter((u) => u.userId !== data.userId);
          return [
            ...filtered,
            { userId: data.userId, userName: data.userName },
          ];
        });
      }
    });

    socket.on("userStopTyping", (data) => {
      setTypingUsers((prev) => prev.filter((u) => u.userId !== data.userId));
    });

    // Listen for message deletion events
    socket.on("messageDeleted", (data) => {
      setMessages((prev) => prev.filter((msg) => msg._id !== data.messageId));
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [token, user?.id]);

  // Scroll to bottom automatically
  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  }, []);

  // Send a message
  const sendMessage = (e) => {
    e.preventDefault();
    if (!input.trim() || !socketRef.current) return;

    socketRef.current.emit("message", { message: input.trim() });
    setInput("");
    stopTyping();
  };

  // Handle typing events
  const handleInputChange = (e) => {
    const value = e.target.value;
    setInput(value);

    if (socketRef.current) {
      // Emit typing start
      socketRef.current.emit("typingStart");

      // Clear existing timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      // Set new timeout for typing stop
      typingTimeoutRef.current = setTimeout(() => {
        if (socketRef.current) {
          socketRef.current.emit("typingStop");
        }
      }, 1000);
    }
  };

  const stopTyping = () => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (socketRef.current) {
      socketRef.current.emit("typingStop");
    }
  };

  // Delete message
  const deleteMessage = async (messageId) => {
    try {
      const response = await fetch(
        `http://localhost:5000/api/chats/${messageId}`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete message");
      }

      // The message will be removed via socket event
      setShowDeleteConfirm(null);
    } catch (error) {
      console.error("Error deleting message:", error);
      alert("Failed to delete message");
    }
  };

  // Show delete confirmation
  const handleDeleteClick = (messageId) => {
    setShowDeleteConfirm(messageId);
  };

  // Cancel delete
  const handleCancelDelete = () => {
    setShowDeleteConfirm(null);
  };

  // Confirm delete
  const handleConfirmDelete = (messageId) => {
    deleteMessage(messageId);
  };

  // Show logout confirmation
  const handleLogoutClick = () => {
    setShowLogoutConfirm(true);
  };

  // Cancel logout
  const handleCancelLogout = () => {
    setShowLogoutConfirm(false);
  };

  // Confirm and execute logout
  const handleConfirmLogout = useCallback(() => {
    // Clear typing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    // Disconnect socket
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }

    // Clear localStorage
    localStorage.removeItem("user");
    localStorage.removeItem("token");

    navigateRef.current("/login");
  }, []);

  // Format message time
  const formatTime = (timestamp) => {
    if (!timestamp)
      return new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="h-screen flex flex-col bg-gradient-to-br from-gray-50 to-blue-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Left side - Logo and user info */}
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3">
                <div className="bg-gradient-to-r from-blue-500 to-purple-600 p-2 rounded-lg">
                  <span className="text-white text-lg">💬</span>
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-900">Chat Room</h1>
                  <p className="text-sm text-gray-500">
                    Welcome,{" "}
                    <span className="font-semibold text-blue-600">
                      {user?.name || "User"}
                    </span>
                  </p>
                </div>
              </div>

              {/* Connection status */}
              <div
                className={`flex items-center space-x-2 px-3 py-1 rounded-full text-sm ${
                  isConnected
                    ? "bg-green-100 text-green-800"
                    : "bg-red-100 text-red-800"
                }`}
              >
                <div
                  className={`w-2 h-2 rounded-full ${
                    isConnected ? "bg-green-500" : "bg-red-500"
                  }`}
                ></div>
                <span>{isConnected ? "Connected" : "Disconnected"}</span>
              </div>
            </div>

            {/* Right side - Stats and logout */}
            <div className="flex items-center space-x-6">
              {/* Stats */}
              <div className="hidden md:flex items-center space-x-4 text-sm">
                <div className="text-center">
                  <div className="flex items-center space-x-1 text-gray-600">
                    <span>👥</span>
                    <span className="font-semibold">{onlineCount}</span>
                  </div>
                  <span className="text-xs text-gray-500">Online</span>
                </div>
                <div className="text-center">
                  <div className="flex items-center space-x-1 text-gray-600">
                    <span>💭</span>
                    <span className="font-semibold">{stats.totalChats}</span>
                  </div>
                  <span className="text-xs text-gray-500">Messages</span>
                </div>
                <div className="text-center">
                  <div className="flex items-center space-x-1 text-gray-600">
                    <span>🙎</span>
                    <span className="font-semibold">{stats.totalUsers}</span>
                  </div>
                  <span className="text-xs text-gray-500">Users</span>
                </div>
              </div>

              {/* Logout button */}
              {!showLogoutConfirm ? (
                <button
                  onClick={handleLogoutClick}
                  className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg font-medium transition-all duration-200 hover:shadow-lg"
                >
                  Logout
                </button>
              ) : (
                <div className="bg-white border border-gray-300 rounded-lg shadow-lg p-3 flex items-center space-x-2">
                  <span className="text-sm text-gray-700 whitespace-nowrap">
                    Logout?
                  </span>
                  <button
                    onClick={handleConfirmLogout}
                    className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded text-sm font-medium transition-colors duration-200"
                  >
                    Yes
                  </button>
                  <button
                    onClick={handleCancelLogout}
                    className="bg-gray-300 hover:bg-gray-400 text-gray-700 px-3 py-1 rounded text-sm font-medium transition-colors duration-200"
                  >
                    No
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Messages Area */}
      <main className="flex-1 overflow-hidden flex flex-col">
        {/* Messages List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <div className="text-6xl mb-4">💬</div>
              <h3 className="text-xl font-semibold mb-2">No messages yet</h3>
              <p className="text-gray-400">
                Be the first to start the conversation!
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.system
                    ? "justify-center"
                    : msg.sender?._id === user?.id
                    ? "justify-end"
                    : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[70%] p-3 rounded-2xl transition-all duration-200 group relative ${
                    msg.system
                      ? "bg-yellow-100 text-yellow-800 text-sm italic px-4 py-2 rounded-full"
                      : msg.sender?._id === user?.id
                      ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-br-none shadow-lg"
                      : "bg-white border border-gray-200 rounded-bl-none shadow-sm"
                  }`}
                >
                  {/* Delete button for user's own messages */}
                  {!msg.system && msg.sender?._id === user?.id && (
                    <button
                      onClick={() => handleDeleteClick(msg._id)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity duration-200 hover:bg-red-600"
                      title="Delete message"
                    >
                      ×
                    </button>
                  )}

                  {/* Delete confirmation */}
                  {showDeleteConfirm === msg._id && (
                    <div className="absolute -top-12 -right-2 bg-white border border-gray-300 rounded-lg shadow-lg p-2 flex items-center space-x-2 z-10">
                      <span className="text-xs text-gray-700 whitespace-nowrap">
                        Delete?
                      </span>
                      <button
                        onClick={() => handleConfirmDelete(msg._id)}
                        className="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-xs font-medium transition-colors duration-200"
                      >
                        Yes
                      </button>
                      <button
                        onClick={handleCancelDelete}
                        className="bg-gray-300 hover:bg-gray-400 text-gray-700 px-2 py-1 rounded text-xs font-medium transition-colors duration-200"
                      >
                        No
                      </button>
                    </div>
                  )}

                  {/* Message header - sender name */}
                  {!msg.system && msg.sender?._id !== user?.id && (
                    <p className="text-xs font-semibold text-gray-600 mb-1">
                      {msg.sender?.name || "Anonymous"}
                    </p>
                  )}

                  {/* Message content */}
                  <p className={msg.system ? "text-center" : ""}>
                    {msg.message}
                  </p>

                  {/* Message time */}
                  {!msg.system && (
                    <p
                      className={`text-xs mt-1 ${
                        msg.sender?._id === user?.id
                          ? "text-blue-200 text-right"
                          : "text-gray-500"
                      }`}
                    >
                      {formatTime(msg.timestamp)}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}

          {/* Typing indicators */}
          {typingUsers.length > 0 && (
            <div className="flex justify-start">
              <div className="max-w-[70%] p-3 rounded-2xl bg-gray-100 border border-gray-200 rounded-bl-none">
                <div className="flex items-center space-x-2">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div
                      className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                      style={{ animationDelay: "0.1s" }}
                    ></div>
                    <div
                      className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                      style={{ animationDelay: "0.2s" }}
                    ></div>
                  </div>
                  <span className="text-xs text-gray-600">
                    {typingUsers.map((u) => u.userName).join(", ")}{" "}
                    {typingUsers.length === 1 ? "is" : "are"} typing...
                  </span>
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Area */}
        <div className="border-t border-gray-200 bg-white p-4">
          <form onSubmit={sendMessage} className="flex space-x-3">
            <div className="flex-1 relative">
              <input
                type="text"
                value={input}
                onChange={handleInputChange}
                placeholder="Type your message..."
                className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                maxLength={500}
              />
              {input.length > 0 && (
                <div className="absolute bottom-1 right-2 text-xs text-gray-400">
                  {input.length}/500
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={!input.trim()}
              className="bg-gradient-to-r from-blue-500 to-purple-600 text-white px-6 py-3 rounded-xl font-semibold transition-all duration-200 hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Send
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
