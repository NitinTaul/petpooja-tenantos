import crypto from "crypto";
import { getUserModel } from "../../models/platform/user.model";
import { getRefreshTokenModel } from "../../models/platform/refresh-token.model";
import { hashPassword, verifyPassword } from "../../utils/password.util";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
} from "../../utils/jwt.util";

export async function registerUser(input: {
  email: string;
  password: string;
  displayName: string;
}) {
  const User = getUserModel();
  const normalizedEmail = input.email.toLowerCase().trim();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw Object.assign(new Error("Email already registered"), { statusCode: 409 });
  }

  const passwordHash = await hashPassword(input.password);
  const user = await User.create({
    email: normalizedEmail,
    passwordHash,
    displayName: input.displayName.trim(),
    accountStatus: "active",
  });

  return {
    id: user._id.toString(),
    email: user.email,
    displayName: user.displayName,
    platformRole: user.platformRole,
  };
}

export async function loginUser(input: { email: string; password: string }) {
  const User = getUserModel();
  const RefreshToken = getRefreshTokenModel();
  const normalizedEmail = input.email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw Object.assign(new Error("Invalid credentials"), { statusCode: 401 });
  }
  if (user.accountStatus !== "active") {
    throw Object.assign(new Error("Account is not active"), { statusCode: 403 });
  }

  const sessionId = crypto.randomUUID();
  const accessToken = signAccessToken({ sub: user._id.toString(), platformRole: user.platformRole });
  const refreshToken = signRefreshToken({ sub: user._id.toString(), sessionId, tokenVersion: 1 });

  await RefreshToken.create({
    userId: user._id,
    sessionId,
    tokenHash: hashToken(refreshToken),
    tokenVersion: 1,
    status: "active",
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  user.lastLoginAt = new Date();
  await user.save();

  return {
    accessToken,
    refreshToken,
    user: { id: user._id.toString(), email: user.email, displayName: user.displayName },
  };
}

export async function rotateRefreshToken(rawToken: string) {
  const RefreshToken = getRefreshTokenModel();
  const User = getUserModel();

  const payload = verifyRefreshToken(rawToken);
  const tokenHash = hashToken(rawToken);
  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored) {
    throw Object.assign(new Error("Invalid refresh token"), { statusCode: 401 });
  }

  // Reuse detection: जर जुना rotated token पुन्हा वापरला तर संपूर्ण session revoke करा
  if (stored.status === "rotated" || stored.status === "reused") {
    await RefreshToken.updateMany(
      { sessionId: stored.sessionId },
      { $set: { status: "revoked", revokedAt: new Date() } }
    );
    throw Object.assign(new Error("Token reuse detected. Session revoked."), { statusCode: 401 });
  }

  if (stored.status !== "active" || stored.expiresAt < new Date()) {
    throw Object.assign(new Error("Refresh token expired or revoked"), { statusCode: 401 });
  }

  const user = await User.findById(payload.sub);
  if (!user || user.accountStatus !== "active") {
    throw Object.assign(new Error("User inactive"), { statusCode: 401 });
  }

  stored.status = "rotated";
  stored.rotatedAt = new Date();
  await stored.save();

  const nextVersion = stored.tokenVersion + 1;
  const newAccessToken = signAccessToken({ sub: user._id.toString(), platformRole: user.platformRole });
  const newRefreshToken = signRefreshToken({
    sub: user._id.toString(),
    sessionId: stored.sessionId,
    tokenVersion: nextVersion,
  });

  await RefreshToken.create({
    userId: user._id,
    sessionId: stored.sessionId,
    tokenHash: hashToken(newRefreshToken),
    tokenVersion: nextVersion,
    status: "active",
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
}

export async function logoutSession(rawToken: string) {
  const RefreshToken = getRefreshTokenModel();
  const tokenHash = hashToken(rawToken);
  await RefreshToken.updateOne(
    { tokenHash },
    { $set: { status: "revoked", revokedAt: new Date() } }
  );
}