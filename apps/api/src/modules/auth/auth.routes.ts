import { Router, Request, Response } from "express";
import { z } from "zod";
import nodemailer from "nodemailer";
import { authenticate, AuthenticatedRequest } from "../../middleware/auth.middleware";
import { registerUser, loginUser, rotateRefreshToken, logoutSession } from "./auth.service";
import { getUserModel } from "../../models/platform/user.model";
import { hashPassword, verifyPassword } from "../../utils/password.util";
import { signAccessToken } from "../../utils/jwt.util";

export const authRouter = Router();

const otpStore = new Map<string, { otp: string; expiresAt: number }>();
const pinAttempts = new Map<string, { count: number; lockUntil: number }>();

authRouter.post("/check-email", async (req: Request, res: Response) => {
  try {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    const User = getUserModel();
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    res.json({ data: { exists: !!user } });
  } catch (err: any) {
    res.status(400).json({ error: "CHECK_EMAIL_FAILED", message: err.message });
  }
});

authRouter.post("/send-otp", async (req: Request, res: Response) => {
  try {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore.set(email.toLowerCase().trim(), { otp, expiresAt: Date.now() + 5 * 60 * 1000 });

    if (process.env.SMTP_EMAIL && process.env.SMTP_PASS) {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: { user: process.env.SMTP_EMAIL, pass: process.env.SMTP_PASS },
      });
      await transporter.sendMail({
        from: process.env.SMTP_EMAIL,
        to: email,
        subject: "TenantOS Verification OTP",
        text: `Your TenantOS OTP is: ${otp}`,
      });
      res.json({ message: "OTP sent to your email" });
    } else {
      console.log(`[EMAIL OTP for ${email}]: ${otp}`);
      res.json({ message: "OTP generated (check server terminal)", devOtp: otp });
    }
  } catch (err: any) {
    console.error("OTP EMAIL ERROR:", err);
    res.status(500).json({ error: "OTP_SEND_FAILED", message: err.message });
  }
});

authRouter.post("/verify-otp", (req: Request, res: Response) => {
  try {
    const { email, otp } = z.object({ email: z.string().email(), otp: z.string().length(6) }).parse(req.body);
    const record = otpStore.get(email.toLowerCase().trim());
    if (!record || record.otp !== otp || record.expiresAt < Date.now()) {
      res.status(400).json({ error: "INVALID_OTP", message: "Invalid or expired OTP" });
      return;
    }
    otpStore.delete(email.toLowerCase().trim());
    res.json({ data: { verified: true } });
  } catch (err: any) {
    res.status(400).json({ error: "VERIFY_OTP_FAILED", message: err.message });
  }
});

authRouter.post("/register", async (req: Request, res: Response) => {
  try {
    const data = z.object({
      email: z.string().email(),
      password: z.string().min(8),
      displayName: z.string().min(2).max(100),
    }).parse(req.body);
    const user = await registerUser(data);
    res.status(201).json({ data: user });
  } catch (err: any) {
    res.status(err.statusCode || 400).json({ error: "REGISTER_FAILED", message: err.message });
  }
});

authRouter.post("/login", async (req: Request, res: Response) => {
  try {
    const data = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
    const result = await loginUser(data);
    res.status(200).json({ data: result });
  } catch (err: any) {
    res.status(err.statusCode || 401).json({ error: "LOGIN_FAILED", message: err.message });
  }
});

authRouter.post("/set-pin", authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { pin } = z.object({ pin: z.string().regex(/^\d{4}$/, "PIN must be 4 digits") }).parse(req.body);
    const User = getUserModel();
    await User.findByIdAndUpdate(req.user!.id, { $set: { pinHash: await hashPassword(pin) } });
    res.json({ message: "4-digit PIN set successfully" });
  } catch (err: any) {
    res.status(400).json({ error: "SET_PIN_FAILED", message: err.message });
  }
});

authRouter.post("/login-pin", async (req: Request, res: Response) => {
  try {
    const { email, pin } = z.object({ email: z.string().email(), pin: z.string().regex(/^\d{4}$/) }).parse(req.body);
    const key = email.toLowerCase().trim();
    const attempt = pinAttempts.get(key);
    if (attempt && attempt.lockUntil > Date.now()) {
      res.status(429).json({ error: "LOCKED", message: "Too many wrong PIN attempts. Try again in 15 minutes." });
      return;
    }

    const User = getUserModel();
    const user = await User.findOne({ email: key }).select("+pinHash");
    if (!user || !user.pinHash || !(await verifyPassword(pin, user.pinHash))) {
      const nextCount = (attempt?.count || 0) + 1;
      pinAttempts.set(key, {
        count: nextCount,
        lockUntil: nextCount >= 5 ? Date.now() + 15 * 60 * 1000 : 0,
      });
      res.status(401).json({ error: "LOGIN_FAILED", message: "Invalid email or PIN" });
      return;
    }

    pinAttempts.delete(key);
    const accessToken = signAccessToken({ sub: user._id.toString(), platformRole: user.platformRole });
    res.json({ data: { accessToken, user: { id: user._id.toString(), email: user.email, displayName: user.displayName } } });
  } catch (err: any) {
    res.status(400).json({ error: "LOGIN_FAILED", message: err.message });
  }
});

authRouter.post("/refresh", async (req: Request, res: Response) => {
  try {
    const { refreshToken } = z.object({ refreshToken: z.string().min(1) }).parse(req.body);
    const tokens = await rotateRefreshToken(refreshToken);
    res.status(200).json({ data: tokens });
  } catch (err: any) {
    res.status(err.statusCode || 401).json({ error: "REFRESH_FAILED", message: err.message });
  }
});

authRouter.post("/logout", async (req: Request, res: Response) => {
  const refreshToken = req.body?.refreshToken;
  if (typeof refreshToken === "string") await logoutSession(refreshToken);
  res.status(200).json({ message: "Logged out" });
});

authRouter.get("/me", authenticate, (req: AuthenticatedRequest, res: Response) => {
  res.status(200).json({ data: req.user });
});