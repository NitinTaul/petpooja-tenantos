import jwt, { SignOptions } from "jsonwebtoken";
import crypto from "crypto";

export interface AccessTokenPayload {
  sub: string;
  platformRole: string;
  type: "access";
}

export interface RefreshTokenPayload {
  sub: string;
  sessionId: string;
  tokenVersion: number;
  type: "refresh";
}

export function signAccessToken(payload: Omit<AccessTokenPayload, "type">): string {
  const secret = process.env.JWT_ACCESS_SECRET || "dev_access_secret";
  const expiresIn = (process.env.JWT_ACCESS_EXPIRES_IN || "15m") as SignOptions["expiresIn"];
  return jwt.sign({ ...payload, type: "access" }, secret, { expiresIn });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const secret = process.env.JWT_ACCESS_SECRET || "dev_access_secret";
  const decoded = jwt.verify(token, secret) as AccessTokenPayload;
  if (decoded.type !== "access") throw new Error("Invalid token type");
  return decoded;
}

export function signRefreshToken(payload: Omit<RefreshTokenPayload, "type">): string {
  const secret = process.env.JWT_REFRESH_SECRET || "dev_refresh_secret";
  const expiresIn = (process.env.JWT_REFRESH_EXPIRES_IN || "7d") as SignOptions["expiresIn"];
  return jwt.sign({ ...payload, type: "refresh" }, secret, { expiresIn });
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const secret = process.env.JWT_REFRESH_SECRET || "dev_refresh_secret";
  const decoded = jwt.verify(token, secret) as RefreshTokenPayload;
  if (decoded.type !== "refresh") throw new Error("Invalid token type");
  return decoded;
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}