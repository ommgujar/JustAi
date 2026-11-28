import express from "express";
import "dotenv/config";
import cors from "cors";
import mongoose from "mongoose";

import chatRoutes from "./routes/chat.js";
import authRoutes from "./routes/auth.js";
import voiceRoutes from "./routes/voice.js";

const app = express();
const PORT = 8080;

// Middleware
app.use(express.json());
app.use(cors());

// API routing
app.use("/api/auth", authRoutes);   // signup & login
app.use("/api/voice", voiceRoutes); // voice transcription & TTS
app.use("/api", chatRoutes);        // existing chat endpoints

app.listen(PORT, () => {
  console.log(`🚀 server running on http://localhost:${PORT}`);
  connectDB();
});

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅ Connected with Database!");
  } catch (err) {
    console.error("❌ Failed to connect with DB", err);
  }
};
