import { Router, Response } from "express";
import { z } from "zod";
import { authenticate, AuthenticatedRequest } from "../../middleware/auth.middleware";
import { getUserModel } from "../../models/platform/user.model";

export const usersRouter = Router();

usersRouter.get("/me", authenticate, async (req: AuthenticatedRequest, res: Response) => {
  const User = getUserModel();
  const user = await User.findById(req.user!.id);
  res.json({ data: user });
});

usersRouter.patch("/me", authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = z
      .object({ displayName: z.string().min(2).max(100).optional(), avatarUrl: z.string().url().nullable().optional() })
      .parse(req.body);
    const User = getUserModel();
    const updated = await User.findByIdAndUpdate(req.user!.id, { $set: body }, { new: true });
    res.json({ data: updated });
  } catch (err: any) {
    res.status(400).json({ error: "UPDATE_FAILED", message: err.message });
  }
});
