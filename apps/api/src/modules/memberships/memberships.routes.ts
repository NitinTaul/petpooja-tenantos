import { Router, Response } from "express";
import { authenticate, AuthenticatedRequest } from "../../middleware/auth.middleware";
import { getMembershipModel } from "../../models/platform/membership.model";

export const membershipsRouter = Router();

membershipsRouter.get("/my", authenticate, async (req: AuthenticatedRequest, res: Response) => {
  const Membership = getMembershipModel();
  const list = await Membership.find({ userId: req.user!.id, status: "active" });
  res.json({ data: list });
});

membershipsRouter.get("/verify/:tenantId", authenticate, async (req: AuthenticatedRequest, res: Response) => {
  const Membership = getMembershipModel();
  const membership = await Membership.findOne({
    tenantId: req.params.tenantId,
    userId: req.user!.id,
    status: "active",
  });
  if (!membership) {
    res.status(403).json({ error: "FORBIDDEN", message: "Not an active member of this tenant" });
    return;
  }
  res.json({ data: { active: true, membershipType: membership.membershipType } });
});