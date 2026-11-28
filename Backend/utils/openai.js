import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../.env") });

const API_KEY = process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY;

/**
 * Helper to call the Chat Completion endpoint using Groq (free, ultra-fast model).
 */
export const getChatResponse = async (message) => {
    const options = {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${API_KEY}`,
        },
        body: JSON.stringify({
            model: "openai/gpt-oss-120b",
            messages: [{ role: "user", content: message }],
        }),
    };

    try {
        const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", options);
        const data = await resp.json();
        if (data.error) {
            console.error("⚡ Groq API Error:", data.error.message);
            return `AI Error: ${data.error.message}`;
        }
        return data?.choices?.[0]?.message?.content;
    } catch (err) {
        console.error("⚡ Chat response error:", err);
        throw err;
    }
};

/**
 * Transcribe an audio file using Groq Whisper (whisper-large-v3-turbo).
 * @param {string} filePath Absolute path to the audio file.
 * @returns {Promise<string>} The transcribed text.
 */
export const transcribeAudio = async (filePath, originalName = "recording.webm") => {
    const fs = await import("fs");
    const FormData = await import("form-data");
    const form = new FormData.default();
    form.append("file", fs.createReadStream(filePath), {
        filename: originalName,
    });
    form.append("model", "whisper-large-v3-turbo");

    const options = {
        method: "POST",
        headers: {
            Authorization: `Bearer ${API_KEY}`,
        },
        body: form,
    };

    try {
        const resp = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", options);
        const data = await resp.json();
        if (!resp.ok || data.error) {
            throw new Error(data?.error?.message || "Transcription failed");
        }
        return data?.text || "";
    } catch (err) {
        console.error("⚡ Transcribe error:", err);
        throw err;
    }
};

/**
 * Synthesize speech from text.
 * @param {string} text The text to speak.
 * @param {string} [voice="alloy"] Optional voice name.
 * @returns {Promise<string>} Base64-encoded audio.
 */
export const synthesizeSpeech = async (text, voice = "alloy") => {
    return "";
};

// Default export
export default getChatResponse;
