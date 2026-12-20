import { Schema, Document, Model, Types } from "mongoose";
import { getPlatformConnection } from "../../infrastructure/database/platform-connection";

export interface IBranding extends Document {
  ownerUserId: Types.ObjectId;
  restaurantName: string;
  mobile: string;
  logoUrl: string;
  primaryColor: string;
  themeMode: "dark" | "light";
  staff: { name: string; role: "Owner" | "Manager" | "Waiter" }[];
  setupCompleted: boolean;
}

const brandingSchema = new Schema<IBranding>(
  {
    ownerUserId: { type: Schema.Types.ObjectId, required: true, unique: true },
    restaurantName: { type: String, default: "", trim: true },
    mobile: { type: String, default: "" },
    logoUrl: { type: String, default: "" },
    primaryColor: { type: String, default: "#6366f1" },
    themeMode: { type: String, enum: ["dark", "light"], default: "dark" },
    staff: {
      type: [{ name: String, role: { type: String, enum: ["Owner", "Manager", "Waiter"] } }],
      default: [],
    },
    setupCompleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "brandings" }
);

export function getBrandingModel(): Model<IBranding> {
  const conn = getPlatformConnection();
  return conn.models.Branding || conn.model<IBranding>("Branding", brandingSchema);
}