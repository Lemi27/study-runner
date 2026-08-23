import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../lib/jwt.js";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (req.headers.authorization === undefined) {
    return res.status(401).json({ error: "User is unauthorized" });
  }

  const [scheme, token] = req.headers.authorization.split(" ");

  if (scheme !== "Bearer" || token === undefined || token.trim() === "") {
    return res.status(401).json({ error: "User is unauthorized" });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (typeof decoded === "string" || typeof decoded.userId !== "string") {
      return res.status(401).json({ error: "User is unauthorized" });
    }
    req.userId = decoded.userId;
    next();
  } catch {
    return res.status(401).json({ error: "User is unauthorized" });
  }
}
