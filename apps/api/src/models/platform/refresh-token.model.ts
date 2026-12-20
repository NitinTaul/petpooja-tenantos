import { Schema, Document, Model, Types } from "mongoose";
import { getPlatformConnection } from "../../infrastructure/database/platform-connection";

export interface IRefreshToken extends Document {
  userId: Types.ObjectId;
  tenantId: Types.ObjectId | null;
  sessionId: string;
  tokenHash: string;
  tokenVersion: number;
  status: "active" | "rotated" | "revoked" | "expired" | "reused";
  expiresAt: Date;
  rotatedAt: Date | null;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
}

const refreshTokenSchema = new Schema<IRefreshToken>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, index: true },
    tenantId: { type: Schema.Types.ObjectId, default: null },
    sessionId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    tokenVersion: { type: Number, required: true, default: 1 },
    status: {
      type: String,
      enum: ["active", "rotated", "revoked", "expired", "reused"],
      default: "active",
    },
    expiresAt: { type: Date, required: true },
    rotatedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    lastUsedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "refresh_tokens" }
);

export function getRefreshTokenModel(): Model<IRefreshToken> {
  const conn = getPlatformConnection();
  return conn.models.RefreshToken || conn.model<IRefreshToken>("RefreshToken", refreshTokenSchema);
}