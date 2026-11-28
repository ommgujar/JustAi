import express from "express";
import "dotenv/config";
import cors from "cors";
import mongoose from "mongoose";

import chatRoutes from "./routes/chat.js";
import authRoutes from "./routes/auth.js";
import voiceRoutes from "./routes/voice.js";

const app = express();
const PORT = process.env.PORT || 8080;

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim()).filter(Boolean)
  : null;

// Middleware
app.use(express.json());
app.use(
  cors(
    allowedOrigins && allowedOrigins.length > 0
      ? { origin: allowedOrigins, credentials: true }
      : undefined
  )
);

// Health check for Render
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    db: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  });
});

// API routing
app.use("/api/auth", authRoutes);   // signup, login & Google OAuth
app.use("/api/voice", voiceRoutes); // voice transcription & TTS
app.use("/api", chatRoutes);        // chat & thread endpoints

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅ Connected with Database!");
  } catch (err) {
    console.error("❌ Failed to connect with DB", err);
  }
};

app.listen(PORT, () => {
  console.log(`🚀 server running on port ${PORT}`);
  connectDB();
});
