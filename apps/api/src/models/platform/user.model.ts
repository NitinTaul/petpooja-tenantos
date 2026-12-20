import { Schema, Document, Model } from "mongoose";
import { getPlatformConnection } from "../../infrastructure/database/platform-connection";

export interface IUser extends Document {
  email: string;
  emailVerifiedAt: Date | null;
  passwordHash: string;
  displayName: string;
  avatarUrl: string | null;
  platformRole: "user" | "platform_admin" | "support_admin";
  accountStatus: "pending_verification" | "active" | "locked" | "disabled";
  lastLoginAt: Date | null;
  passwordChangedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    emailVerifiedAt: { type: Date, default: null },
    passwordHash: { type: String, required: true, select: false },
    displayName: { type: String, required: true, trim: true, maxlength: 100 },
    avatarUrl: { type: String, default: null },
    platformRole: {
      type: String,
      enum: ["user", "platform_admin", "support_admin"],
      default: "user",
    },
    accountStatus: {
      type: String,
      enum: ["pending_verification", "active", "locked", "disabled"],
      default: "active",
    },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "users" }
);

export function getUserModel(): Model<IUser> {
  const conn = getPlatformConnection();
  return conn.models.User || conn.model<IUser>("User", userSchema);
}