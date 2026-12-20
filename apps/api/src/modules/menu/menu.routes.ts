import { Router, Response } from "express";
import { z } from "zod";
import { authenticate, AuthenticatedRequest } from "../../middleware/auth.middleware";

export const menuRouter = Router();

interface MenuItem { id: string; name: string; price: number; category: string }
const tenantMenus: Record<string, MenuItem[]> = {};

menuRouter.get("/:tenantSlug", authenticate, (req: AuthenticatedRequest, res: Response) => {
  res.json({ data: tenantMenus[req.params.tenantSlug] || [] });
});

menuRouter.post("/:tenantSlug", authenticate, (req: AuthenticatedRequest, res: Response) => {
  const role = (req.headers["x-user-role"] as string) || "Owner";
  if (role === "Waiter") {
    res.status(403).json({ error: "FORBIDDEN", message: "Waiter cannot add menu items" });
    return;
  }
  const body = z.object({
    name: z.string().min(2),
    price: z.number().positive(),
    category: z.string().default("Main Course"),
  }).parse(req.body);

  const slug = req.params.tenantSlug;
  if (!tenantMenus[slug]) tenantMenus[slug] = [];
  const item = { id: Date.now().toString(), ...body };
  tenantMenus[slug].push(item);
  res.status(201).json({ data: item });
});