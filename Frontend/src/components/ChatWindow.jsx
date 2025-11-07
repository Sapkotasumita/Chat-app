import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import API from "../api/api";

export default function ChatWindow() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [onlineCount, setOnlineCount] = useState(0);
  const [stats, setStats] = useState({ totalChats: 0, totalUsers: 0 });
  const messagesRef = useRef(null);
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const token = localStorage.getItem("token");

  // Create socket connection once
  const socketRef = useRef(null);
  useEffect(() => {
    if (!token) return;
    // pass token in auth for server to validate
    const socket = io("http://localhost:5000", { auth: { token } });
    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("Socket connected:", socket.id);
    });

    socket.on("chatHistory", (history) => {
      setMessages(history || []);
      scrollToBottom();
    });

    socket.on("message", (msg) => {
      setMessages((prev) => [...prev, msg]);
      scrollToBottom();
    });

    socket.on("userJoin", (payload) => {
      setOnlineCount(payload.onlineCount ?? ((prev) => prev + 1));
    });

    socket.on("userLeft", (payload) => {
      setOnlineCount(payload.onlineCount ?? ((prev) => Math.max(prev - 1, 0)));
    });

    socket.on("stats", (s) => {
      setStats((prev) => ({
        totalChats: s.totalChats ?? prev.totalChats,
        totalUsers: s.totalUsers ?? prev.totalUsers,
      }));
    });

    // cleanup
    return () => {
      socket.disconnect();
    };
  }, [token]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, 50);
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!input.trim()) return;

    socketRef.current?.emit("message", { message: input });

    setInput("");
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      <header className="flex items-center justify-between p-4 bg-white shadow">
        <div>
          <div className="text-lg font-bold">Chat Room</div>
          <div className="text-xs text-gray-600">User: {user?.name}</div>
        </div>
        <div className="text-sm text-gray-600">
          Online: {onlineCount} • Chats: {stats.totalChats} • Users:{" "}
          {stats.totalUsers}
        </div>
      </header>

      <main className="flex-1 overflow-auto p-4">
        <div className="space-y-2">
          {messages.map((m) => (
            <div
              key={m._id || Math.random()}
              className={`p-2 rounded ${
                (m.sender && m.sender._id === user.id) ||
                (m.sender && m.sender.id === user.id)
                  ? "bg-blue-100 self-end text-right"
                  : "bg-white"
              }`}
            >
              <div className="text-sm font-semibold">
                {m.sender?.name || "Unknown"}
              </div>
              <div className="text-base">{m.message}</div>
              <div className="text-xs text-gray-400">
                {new Date(m.createdAt).toLocaleString()}
              </div>
            </div>
          ))}
          <div ref={messagesRef} />
        </div>
      </main>

      <form onSubmit={handleSend} className="p-3 bg-white flex gap-2">
        <input
          className="flex-1 border rounded p-2"
          placeholder="Type a message..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button className="bg-blue-600 text-white px-4 py-2 rounded">
          Send
        </button>
      </form>
    </div>
  );
}
