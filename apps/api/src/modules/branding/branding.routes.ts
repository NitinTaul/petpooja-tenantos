import { Router, Response } from "express";
import { z } from "zod";
import { authenticate, AuthenticatedRequest } from "../../middleware/auth.middleware";
import { getBrandingModel } from "../../models/platform/branding.model";

export const brandingRouter = Router();

brandingRouter.get("/", authenticate, async (req: AuthenticatedRequest, res: Response) => {
  const Branding = getBrandingModel();
  let branding = await Branding.findOne({ ownerUserId: req.user!.id });
  if (!branding) branding = await Branding.create({ ownerUserId: req.user!.id });
  res.json({ data: branding });
});

brandingRouter.put("/", authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = z.object({
      restaurantName: z.string().min(2).max(80).optional(),
      mobile: z.string().optional(),
      logoUrl: z.string().optional(),
      primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      themeMode: z.enum(["dark", "light"]).optional(),
      staff: z.array(z.object({ name: z.string(), role: z.enum(["Owner", "Manager", "Waiter"]) })).optional(),
      setupCompleted: z.boolean().optional(),
    }).parse(req.body);

    const Branding = getBrandingModel();
    const updated = await Branding.findOneAndUpdate(
      { ownerUserId: req.user!.id },
      { $set: body },
      { new: true, upsert: true }
    );
    res.json({ data: updated });
  } catch (err: any) {
    res.status(400).json({ error: "BRANDING_UPDATE_FAILED", message: err.message });
  }
});