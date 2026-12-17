import express from "express";
import bycrt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import User from "../models/User.js";
import protect from "../middleware/authMiddleware.js";


const router = express.Router();
const loginHits = new Map();
const MAX_LOGIN = 10;
const LOGIN_WIN_MS = 15 * 60 * 1000;

function loginLimit(req, res, next) {
  const key = req.ip || "unknown";
  const now = Date.now();
  const hits = (loginHits.get(key) || []).filter(
    (t) => now - t < LOGIN_WIN_MS
  );
  if (hits.length >= MAX_LOGIN) {
    loginHits.set(key, hits);
    return res.status(429).json({
      success: false,
      message: "Too many login tries. Try in 15 min.",
    });
  }
  hits.push(now);
  loginHits.set(key, hits);
  next();
}

router.post("/signup", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "All fields are required",
            });
        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: "Email already registered",
            });
        }

        const passwordHash = await bycrt.hash(password, 10);

        const user = await User.create({
            name,
            email,
            passwordHash,
        });

        // IMPORTANT:
        // Do NOT create default categories for the user.
        //
        // Default categories are shared globally.
        // They should exist only once in the Category collection
        // with:
        //
        // isDefault: true
        // user: null

        const token = jwt.sign(
            {
                userId: user._id,
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "7d",
            }
        );

        return res.status(201).json({
            success: true,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
            },
            token,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
});

router.post("/login", loginLimit, async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, message: "Email and Password are Required" });
        }

        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json({ success: false, message: "Invalid Email or Password" });
        }

        if (!user.passwordHash) {
            return res.status(400).json({
                success: false,
                message: "This account uses Google login. Please continue with Google.",
            });
        }

        const isMatch = await bycrt.compare(password, user.passwordHash);
        if (!isMatch) {
            return res.status(400).json({ success: false, message: "Invalid Email or Password" });
        }

        const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
            expiresIn: "7d",
        })

        res.status(200).json({
            success: true,
            user: { _id: user._id, name: user.name, email: user.email },
            token,
        });
    }

    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.post("/google", loginLimit, async (req, res) => {
    try {
        const { credential } = req.body || {};

        if (!credential) {
            return res.status(400).json({
                success: false,
                message: "Google credential is required.",
            });
        }

        const clientId = String(process.env.GOOGLE_CLIENT_ID || "").trim();
        if (!clientId || clientId.includes("PASTE_")) {
            return res.status(500).json({
                success: false,
                message: "Google login is not configured.",
            });
        }

        const googleClient = new OAuth2Client(clientId);
        let payload;
        try {
            const ticket = await googleClient.verifyIdToken({
                idToken: credential,
                audience: clientId,
            });
            payload = ticket.getPayload();
        } catch {
            return res.status(401).json({
                success: false,
                message: "Invalid Google credential.",
            });
        }

        const googleId = payload?.sub;
        const rawEmail = payload?.email;
        const emailVerified = payload?.email_verified;
        const googleName = payload?.name;

        if (!googleId) {
            return res.status(401).json({
                success: false,
                message: "Invalid Google credential.",
            });
        }

        if (!rawEmail || emailVerified !== true) {
            return res.status(400).json({
                success: false,
                message: "Google email is not verified.",
            });
        }

        const email = String(rawEmail).trim().toLowerCase();
        const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        let user = await User.findOne({ googleId });

        if (!user) {
            user =
                (await User.findOne({ email })) ||
                (await User.findOne({
                    email: { $regex: `^${escapedEmail}$`, $options: "i" },
                }));

            if (user) {
                if (user.googleId && user.googleId !== googleId) {
                    return res.status(400).json({
                        success: false,
                        message:
                            "This email is already linked to another Google account.",
                    });
                }

                if (!user.googleId) {
                    user.googleId = googleId;
                    await user.save();
                }
            }
        }

        if (!user) {
            const fallbackName = email.split("@")[0] || "Pennywise User";
            const resolvedName =
                String(googleName || "").trim() || fallbackName;

            try {
                user = await User.create({
                    name: resolvedName,
                    email,
                    googleId,
                });
            } catch (createError) {
                if (createError?.code === 11000) {
                    user =
                        (await User.findOne({ googleId })) ||
                        (await User.findOne({ email })) ||
                        (await User.findOne({
                            email: {
                                $regex: `^${escapedEmail}$`,
                                $options: "i",
                            },
                        }));

                    if (!user) {
                        throw createError;
                    }

                    if (user.googleId && user.googleId !== googleId) {
                        return res.status(400).json({
                            success: false,
                            message:
                                "This email is already linked to another Google account.",
                        });
                    }

                    if (!user.googleId) {
                        user.googleId = googleId;
                        await user.save();
                    }
                } else {
                    throw createError;
                }
            }
        }

        const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
            expiresIn: "7d",
        });

        return res.status(200).json({
            success: true,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
            },
            token,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
});

router.get("/me", protect, async (req, res) => {
    try {
        const user = await User.findById(req.userId)
            .select("name email createdAt")
            .lean();
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }
        return res.status(200).json({
            success: true,
            message: "You are authorized.",
            userId: req.userId,
            name: user.name,
            email: user.email,
            createdAt: user.createdAt,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                createdAt: user.createdAt,
            },
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
});

router.put(["/me", "/profile"], protect, async (req, res) => {
    try {
        const name = String(req.body?.name || "").trim();
        if (!name) {
            return res.status(400).json({
                success: false,
                message: "Name is required",
            });
        }
        if (name.length > 30) {
            return res.status(400).json({
                success: false,
                message: "Name must be at most 30 characters",
            });
        }
        const user = await User.findByIdAndUpdate(
            req.userId,
            { name },
            { new: true }
        )
            .select("name email createdAt")
            .lean();
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }
        return res.status(200).json({
            success: true,
            message: "Name updated successfully",
            name: user.name,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                createdAt: user.createdAt,
            },
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
});

router.put("/change-password", protect, async (req, res) => {
    try {
        const {
            currentPassword,
            newPassword,
            confirmPassword,
        } = req.body;

        if (!currentPassword || !newPassword || !confirmPassword) {
            return res.status(400).json({
                success: false,
                message: "All fields are required",
            });
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message: "New password and confirm password do not match",
            });
        }

        // Temporary response
        // We'll replace this with the actual password-changing logic
        // in the next step.
        // Find the logged-in user using the ID from the JWT
        const user = await User.findById(req.userId);

        // Check whether the user exists
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        if (!user.passwordHash) {
            return res.status(400).json({
                success: false,
                message:
                    "This account uses Google login. Password change is not available.",
            });
        }

        // Compare the current password with the stored password hash
        const isMatch = await bycrt.compare(
            currentPassword,
            user.passwordHash
        );

        // If the current password is incorrect
        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: "Current password is incorrect",
            });
        }

        const newPasswordHash = await bycrt.hash(newPassword, 10);

        user.passwordHash = newPasswordHash;
        await user.save();

        res.status(200).json({
            success: true,
            message: "Password changed successfully",
        });

    }
    catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });

    }
});


export default router;