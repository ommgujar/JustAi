import express from "express";
import fs from "fs";
import multer from "multer";
import { transcribeAudio, synthesizeSpeech } from "../utils/openai.js";
import { authGuard } from "../utils/auth.js";

const router = express.Router();
fs.mkdirSync("tmp", { recursive: true });
const upload = multer({ dest: "tmp/" }); // temporary uploads folder

router.use(authGuard);

// Whisper transcription
router.post("/transcribe", upload.single("audio"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No audio file uploaded" });
  }
  try {
    const text = await transcribeAudio(req.file.path, req.file.originalname || "recording.webm");
    res.json({ text });
  } catch (err) {
    console.error("🔊 transcribe error:", err);
    res.status(500).json({ error: err.message || "Failed to transcribe audio" });
  } finally {
    fs.unlink(req.file.path, () => {});
  }
});

// Text-to-speech placeholder
router.post("/synthesize", async (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: "Missing `text` field" });
  try {
    const audioBase64 = await synthesizeSpeech(text);
    res.json({ audio: audioBase64 });
  } catch (err) {
    console.error("🔊 synthesize error:", err);
    res.status(500).json({ error: "Failed to synthesize speech" });
  }
});

export default router;
