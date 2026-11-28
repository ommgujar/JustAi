import express from "express";
import multer from "multer";
import { transcribeAudio, synthesizeSpeech } from "../utils/openai.js";

const router = express.Router();
const upload = multer({ dest: "tmp/" }); // temporary uploads folder

// Whisper transcription
router.post("/transcribe", upload.single("audio"), async (req, res) => {
  try {
    const text = await transcribeAudio(req.file.path);
    res.json({ text });
  } catch (err) {
    console.error("🔊 transcribe error:", err);
    res.status(500).json({ error: "Failed to transcribe audio" });
  }
});

// Text‑to‑speech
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
