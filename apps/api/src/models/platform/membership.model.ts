import { Schema, Document, Model, Types } from "mongoose";
import { getPlatformConnection } from "../../infrastructure/database/platform-connection";

export interface IMembership extends Document {
  tenantId: Types.ObjectId;
  userId: Types.ObjectId;
  status: "invited" | "active" | "suspended" | "removed";
  membershipType: "owner" | "member";
  joinedAt: Date | null;
  invitedByUserId: Types.ObjectId | null;
  lastAccessAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const membershipSchema = new Schema<IMembership>(
  {
    tenantId: { type: Schema.Types.ObjectId, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, required: true, index: true },
    status: {
      type: String,
      enum: ["invited", "active", "suspended", "removed"],
      default: "active",
    },
    membershipType: { type: String, enum: ["owner", "member"], default: "member" },
    joinedAt: { type: Date, default: null },
    invitedByUserId: { type: Schema.Types.ObjectId, default: null },
    lastAccessAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "memberships" }
);

membershipSchema.index({ tenantId: 1, userId: 1 }, { unique: true });

export function getMembershipModel(): Model<IMembership> {
  const conn = getPlatformConnection();
  return conn.models.Membership || conn.model<IMembership>("Membership", membershipSchema);
}