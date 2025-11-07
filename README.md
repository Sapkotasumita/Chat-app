Overview:
A real-time chat application with authentication, built using:
Backend: Node.js, Express, MongoDB, Socket.IO
Frontend: React, Vite, TailwindCSS

Features:
User registration and login
Real-time messaging with Socket.IO
Typing indicators
Online users count
Chat stats (total messages and users)
Delete messages
Logout functionality
Delete Users

Folder Structure:
chat-app/
Backend/ (Node.js + Express backend)
Frontend/ (React + Vite frontend)

Prerequisites:
Node.js 
npm
MongoDB instance (local or cloud)
Backend Setup
Install dependencies:
npm install

Create .env file:
cp .env.example .env

Fill .env with your environment variables:
PORT=5000
MONGO_URI=your_mongodb_connection_string_here
JWT_SECRET=your_jwt_secret_here

Start the backend server:
npm run dev

The backend server will run at http://localhost:5000
Socket.IO handles real-time messaging events
Frontend Setup

Install dependencies:
npm install

Start the frontend development server:
npm run dev

The Vite dev server will run at http://localhost:5173
 (default).
Make sure backend is running for API requests and Socket.IO.

Features & Usage
Register/Login
Users can register and login
JWT token is stored in localStorage
Chat Page
Real-time chat messages
Shows online users count
Typing indicator for active users
Delete your own messages
Logout button with confirmation
Stats
Shows total users and total messages
Delete Users
