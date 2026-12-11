import express from "express";
import { connectDB } from "./utils/features.js";
import { ErrorHandler } from "./utils/utility.js";
import dotenv from "dotenv";
import { errorMiddleware, notFound } from "./middlewares/error.js";
import cookieParser from "cookie-parser";
import { Server } from "socket.io";
import { createServer } from "http";
import { v4 as uuid } from "uuid";
import cors from "cors";
import { v2 as cloudinary } from "cloudinary";
import {
  CHAT_JOINED,
  CHAT_LEAVED,
  NEW_MESSAGE,
  NEW_MESSAGE_ALERT,
  ONLINE_USERS,
  START_TYPING,
  STOP_TYPING,
} from "./constants/events.js";
import { getSockets } from "./lib/helper.js";
import { Message } from "./models/message.js";
import { corsOptions } from "./constants/config.js";
import { socketAuthenticator } from "./middlewares/auth.js";
import {Resend} from "resend"

import userRoute from "./routes/user.js";
import chatRoute from "./routes/chat.js";
import adminRoute from "./routes/admin.js";
import rideRoute from "./routes/ride.js";
import roommateRoute from "./routes/roommate.js";
import learnerRoute from "./routes/learner.js";
import ProjectRoute from "./routes/project.js";
import GoalRoute from "./routes/goals.js";
import morgan from "morgan";
import mongoose from "mongoose";

dotenv.config({
  path: "./.env",
});

// MONGODB_URI is the name Vercel's MongoDB Atlas integration uses
const mongoURI = process.env.MONGO_URI || process.env.MONGODB_URI;
const port = process.env.PORT || 3000;
const envMode = (process.env.NODE_ENV || "PRODUCTION").trim().toUpperCase();
const adminSecretKey = process.env.ADMIN_SECRET_KEY || "adsasdsdfsdfsdfd";
const userSocketIDs = new Map();
const onlineUsers = new Set();
// Email is optional: without RESEND_KEY, signups are verified immediately and other emails are only logged.
export const resend = process.env.RESEND_KEY ? new Resend(process.env.RESEND_KEY) : null;


// Tests connect to their own in-memory database (see tests/setup.js)
if (envMode !== "TEST") connectDB(mongoURI);

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: corsOptions,
});

app.set("io", io);

// Using Middlewares Here
// Serverless cold starts can fail to reach the DB; retry once per request instead of crashing
app.use(async (req, res, next) => {
  if (envMode === "TEST" || mongoose.connection.readyState !== 0) return next();
  await connectDB(mongoURI);
  if (mongoose.connection.readyState !== 1)
    return next(new ErrorHandler("Database temporarily unavailable, please try again", 503));
  next();
});

app.use(express.json());
if (envMode !== "TEST") app.use(morgan("dev"));
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.use(cors(corsOptions));
// Files saved locally when Cloudinary isn't configured (see utils/features.js)
app.use("/uploads", express.static("uploads"));

app.use("/api/v1/user", userRoute);
app.use("/api/v1/chat", chatRoute);
app.use("/api/v1/admin", adminRoute);
app.use("/api/v1/ride", rideRoute);
app.use("/api/v1/roommate", roommateRoute);
app.use("/api/v1/learner", learnerRoute);
app.use("/api/v1/project", ProjectRoute);
app.use("/api/v1/goal", GoalRoute);

app.get("/", (req, res) => {
  res.send("PeerPal API is running");
});

// Lightweight health check used by tests and uptime monitors
app.get("/api/v1/health", async (req, res) => {
  // On a cold start the connection may still be opening; wait for it so the report is accurate
  if (mongoose.connection.readyState === 2) await mongoose.connection.asPromise().catch(() => {});
  res.status(200).json({ success: true, status: "ok", db: mongoose.connection.readyState === 1 ? "connected" : "disconnected" });
});

io.use((socket, next) => {
  cookieParser()(
    socket.request,
    socket.request.res,
    async (err) => await socketAuthenticator(err, socket, next)
  );
});

io.on("connection", (socket) => {
  const user = socket.user;
  userSocketIDs.set(user._id.toString(), socket.id);

  socket.on(NEW_MESSAGE, async ({ chatId, members, message }) => {
    const messageForRealTime = {
      content: message,
      _id: uuid(),
      sender: {
        _id: user._id,
        name: user.name,
      },
      chat: chatId,
      createdAt: new Date().toISOString(),
    };

    const messageForDB = {
      content: message,
      sender: user._id,
      chat: chatId,
    };

    const membersSocket = getSockets(members);
    io.to(membersSocket).emit(NEW_MESSAGE, {
      chatId,
      message: messageForRealTime,
    });
    io.to(membersSocket).emit(NEW_MESSAGE_ALERT, { chatId });

    // Throwing inside a socket handler would crash the process (unhandled rejection), so log instead
    try {
      await Message.create(messageForDB);
    } catch (error) {
      console.error("Failed to save message:", error.message);
    }
  });

  socket.on(START_TYPING, ({ members, chatId }) => {
    const membersSockets = getSockets(members);
    socket.to(membersSockets).emit(START_TYPING, { chatId });
  });

  socket.on(STOP_TYPING, ({ members, chatId }) => {
    const membersSockets = getSockets(members);
    socket.to(membersSockets).emit(STOP_TYPING, { chatId });
  });

  socket.on(CHAT_JOINED, ({ userId, members }) => {
    onlineUsers.add(userId.toString());

    const membersSocket = getSockets(members);
    io.to(membersSocket).emit(ONLINE_USERS, Array.from(onlineUsers));
  });

  socket.on(CHAT_LEAVED, ({ userId, members }) => {
    onlineUsers.delete(userId.toString());

    const membersSocket = getSockets(members);
    io.to(membersSocket).emit(ONLINE_USERS, Array.from(onlineUsers));
  });

  socket.on("disconnect", () => {
    userSocketIDs.delete(user._id.toString());
    onlineUsers.delete(user._id.toString());
    socket.broadcast.emit(ONLINE_USERS, Array.from(onlineUsers));
  });
});

app.use(notFound);
app.use(errorMiddleware);

// On Vercel the app runs as a serverless function; in tests supertest drives the app directly.
if (!process.env.VERCEL && envMode !== "TEST") {
  server.listen(port, () => {
    console.log(`Server is running on port ${port} in ${envMode} Mode`);
  });
}

export { envMode, adminSecretKey, userSocketIDs };
export default app;
