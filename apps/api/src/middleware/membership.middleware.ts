import { Response, NextFunction } from "express";
import { AuthenticatedRequest } from "./auth.middleware";
import { getMembershipModel } from "../models/platform/membership.model";

export async function requireActiveMembership(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: "UNAUTHORIZED", message: "Authentication required" });
    return;
  }
  const tenantId = req.tenant?.id;
  if (!tenantId) {
    res.status(400).json({ error: "TENANT_REQUIRED", message: "Tenant context missing" });
    return;
  }

  const Membership = getMembershipModel();
  const membership = await Membership.findOne({
    tenantId,
    userId: req.user.id,
    status: "active",
  });

  if (!membership) {
    res.status(403).json({ error: "FORBIDDEN", message: "No active membership in this tenant" });
    return;
  }

  req.membership = {
    id: membership._id.toString(),
    membershipType: membership.membershipType,
    status: membership.status,
  };
  next();
}