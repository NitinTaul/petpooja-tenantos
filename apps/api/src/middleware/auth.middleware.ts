import { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../utils/jwt.util";
import { getUserModel } from "../models/platform/user.model";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    displayName: string;
    platformRole: string;
  };
  tenant?: { id: string };
  membership?: { id: string; membershipType: string; status: string };
}

export async function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "UNAUTHORIZED", message: "Missing bearer token" });
      return;
    }

    const token = authHeader.slice(7);
    const payload = verifyAccessToken(token);

    const User = getUserModel();
    const user = await User.findById(payload.sub);
    if (!user || user.accountStatus !== "active") {
      res.status(401).json({ error: "UNAUTHORIZED", message: "Account inactive or not found" });
      return;
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      displayName: user.displayName,
      platformRole: user.platformRole,
    };
    next();
  } catch {
    res.status(401).json({ error: "UNAUTHORIZED", message: "Invalid or expired token" });
  }
}