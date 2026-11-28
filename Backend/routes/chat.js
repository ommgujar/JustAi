import express from "express";
import crypto from "crypto";
import Thread from "../models/Thread.js";
import getOpenAIAPIResponse from "../utils/openai.js";
import { authGuard } from "../utils/auth.js";

const router = express.Router();

// Public endpoint: view a shared chat without logging in
router.get("/share/:shareId", async (req, res) => {
    const { shareId } = req.params;
    try {
        const thread = await Thread.findOne({ shareId, isShared: true });
        if (!thread) {
            return res.status(404).json({ error: "Shared chat not found or link has been revoked." });
        }
        res.json({
            title: thread.title,
            messages: thread.messages,
            updatedAt: thread.updatedAt,
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to load shared chat" });
    }
});

// Protect all chat & thread routes with JWT authentication
router.use(authGuard);

// Get all threads belonging to the authenticated user (supports ?q= search)
router.get("/thread", async (req, res) => {
    try {
        const q = (req.query.q || "").trim();
        const filter = { userId: req.user.id };

        if (q) {
            const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = new RegExp(escaped, "i");
            filter.$or = [
                { title: regex },
                { "messages.content": regex }
            ];
        }

        const threads = await Thread.find(filter)
            .select("threadId title isShared shareId updatedAt")
            .sort({ updatedAt: -1 });
        res.json(threads);
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to fetch threads" });
    }
});

// Get messages for a specific thread (authorized for owner only)
router.get("/thread/:threadId", async (req, res) => {
    const { threadId } = req.params;

    try {
        const thread = await Thread.findOne({ threadId, userId: req.user.id });

        if (!thread) {
            return res.status(404).json({ error: "Thread not found" });
        }

        res.json(thread.messages);
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to fetch chat" });
    }
});

// Create or enable a shareable link for a thread
router.post("/thread/:threadId/share", async (req, res) => {
    const { threadId } = req.params;
    try {
        const thread = await Thread.findOne({ threadId, userId: req.user.id });
        if (!thread) {
            return res.status(404).json({ error: "Thread not found" });
        }
        if (!thread.shareId) {
            thread.shareId = crypto.randomBytes(8).toString("hex");
        }
        thread.isShared = true;
        await thread.save();
        res.json({ shareId: thread.shareId, isShared: thread.isShared });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to share thread" });
    }
});

// Revoke a shareable link for a thread
router.delete("/thread/:threadId/share", async (req, res) => {
    const { threadId } = req.params;
    try {
        const thread = await Thread.findOne({ threadId, userId: req.user.id });
        if (!thread) {
            return res.status(404).json({ error: "Thread not found" });
        }
        thread.isShared = false;
        await thread.save();
        res.json({ isShared: false });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to revoke share link" });
    }
});

// Delete a thread (authorized for owner only)
router.delete("/thread/:threadId", async (req, res) => {
    const { threadId } = req.params;

    try {
        const deletedThread = await Thread.findOneAndDelete({ threadId, userId: req.user.id });

        if (!deletedThread) {
            return res.status(404).json({ error: "Thread not found" });
        }

        res.status(200).json({ success: "Thread deleted successfully" });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to delete thread" });
    }
});

// Send a chat message in a thread (creates thread owned by user or verifies ownership)
router.post("/chat", async (req, res) => {
    const { threadId, message } = req.body;

    if (!threadId || !message) {
        return res.status(400).json({ error: "missing required fields" });
    }

    try {
        let thread = await Thread.findOne({ threadId });

        if (!thread) {
            thread = new Thread({
                userId: req.user.id,
                threadId,
                title: message,
                messages: [{ role: "user", content: message }]
            });
        } else {
            if (thread.userId.toString() !== req.user.id && req.user.role !== "admin") {
                return res.status(403).json({ error: "Forbidden: you do not own this thread" });
            }
            thread.messages.push({ role: "user", content: message });
        }

        const assistantReply = (await getOpenAIAPIResponse(message)) || "Sorry, I could not generate a response.";

        thread.messages.push({ role: "assistant", content: assistantReply });
        thread.updatedAt = new Date();

        await thread.save();
        res.json({ reply: assistantReply });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "something went wrong" });
    }
});

export default router;
