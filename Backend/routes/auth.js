import express from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { sign } from "../utils/jwt.js";
import { authGuard } from "../utils/auth.js";

const router = express.Router();

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatar: user.avatar || "",
    provider: user.provider,
    role: user.role,
  };
}

// Public Google Client ID config for frontend
router.get("/google-config", (req, res) => {
  res.json({ clientId: process.env.GOOGLE_CLIENT_ID || "" });
});

// Sign-up with email & password
router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const displayName = (name && name.trim()) || normalizedEmail.split("@")[0];

    const user = await User.create({
      name: displayName,
      email: normalizedEmail,
      passwordHash,
      provider: "local",
      role: "user",
    });

    const accessToken = sign({ id: user._id.toString(), email: user.email, role: user.role });
    res.status(201).json({ accessToken, user: sanitizeUser(user) });
  } catch (err) {
    console.error("Signup error:", err);
    res.status(500).json({ error: "Failed to create account." });
  }
});

// Login with email & password
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    if (!user.passwordHash) {
      return res.status(401).json({
        error: "This account uses Google Sign-In. Please continue with Google.",
      });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const accessToken = sign({ id: user._id.toString(), email: user.email, role: user.role });
    res.json({ accessToken, user: sanitizeUser(user) });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Failed to log in." });
  }
});

// Sign-up or Login with Google (supports GIS ID token `credential` or OAuth2 `accessToken`)
router.post("/google", async (req, res) => {
  try {
    const { credential, accessToken: googleAccessToken } = req.body;
    if (!credential && !googleAccessToken) {
      return res.status(400).json({ error: "Google credential or access token is required." });
    }

    let googleProfile = null;

    if (credential) {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
      );
      if (!verifyRes.ok) {
        return res.status(401).json({ error: "Invalid Google ID token." });
      }
      const data = await verifyRes.json();
      if (process.env.GOOGLE_CLIENT_ID && data.aud !== process.env.GOOGLE_CLIENT_ID) {
        return res.status(401).json({ error: "Google token audience mismatch." });
      }
      if (data.email_verified !== "true" && data.email_verified !== true) {
        return res.status(401).json({ error: "Google email is not verified." });
      }
      googleProfile = {
        googleId: data.sub,
        email: data.email,
        name: data.name || data.email.split("@")[0],
        avatar: data.picture || "",
      };
    } else {
      const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${googleAccessToken}` },
      });
      if (!userInfoRes.ok) {
        return res.status(401).json({ error: "Invalid Google access token." });
      }
      const data = await userInfoRes.json();
      if (!data.email || !data.email_verified) {
        return res.status(401).json({ error: "Google email is not verified." });
      }
      googleProfile = {
        googleId: data.sub,
        email: data.email,
        name: data.name || data.email.split("@")[0],
        avatar: data.picture || "",
      };
    }

    const normalizedEmail = googleProfile.email.trim().toLowerCase();
    let user = await User.findOne({
      $or: [{ googleId: googleProfile.googleId }, { email: normalizedEmail }],
    });

    if (!user) {
      user = await User.create({
        name: googleProfile.name,
        email: normalizedEmail,
        googleId: googleProfile.googleId,
        avatar: googleProfile.avatar,
        provider: "google",
        role: "user",
      });
    } else {
      let dirty = false;
      if (!user.googleId) {
        user.googleId = googleProfile.googleId;
        dirty = true;
      }
      if (!user.avatar && googleProfile.avatar) {
        user.avatar = googleProfile.avatar;
        dirty = true;
      }
      if (dirty) await user.save();
    }

    const accessToken = sign({ id: user._id.toString(), email: user.email, role: user.role });
    res.json({ accessToken, user: sanitizeUser(user) });
  } catch (err) {
    console.error("Google auth error:", err);
    res.status(500).json({ error: "Google authentication failed." });
  }
});

// Get current authenticated user
router.get("/me", authGuard, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-passwordHash");
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }
    res.json({ user: sanitizeUser(user) });
  } catch (err) {
    console.error("Fetch profile error:", err);
    res.status(500).json({ error: "Failed to fetch user profile." });
  }
});

export default router;
