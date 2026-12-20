import express from "express";
import cors from "cors";
import helmet from "helmet";
import { authRouter } from "./modules/auth/auth.routes";
import { usersRouter } from "./modules/users/users.routes";
import { membershipsRouter } from "./modules/memberships/memberships.routes";
import { brandingRouter } from "./modules/branding/branding.routes";
import { menuRouter } from "./modules/menu/menu.routes";
export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/users", usersRouter);
  app.use("/api/v1/memberships", membershipsRouter);
  app.use("/api/v1/branding", brandingRouter);
  app.use("/api/v1/menu", menuRouter);

  return app;
}