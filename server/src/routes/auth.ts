import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { prisma } from "../lib/prisma.js";
import { clientKey } from "../lib/clientIp.js";
import { JWT_SECRET } from "../lib/jwt.js";
import { requireAuth } from "../middleware/auth.js";

export const authRouter = Router();

// Long enough that opening the app most days never asks for a password: the
// client swaps its token for a fresh one whenever the app starts.
const TOKEN_LIFETIME = "30d";

const tooMany = {
  error: "Too many attempts. Wait a few minutes, then try again.",
};

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.LOGIN_LIMIT ?? 10),
  skipSuccessfulRequests: true,
  keyGenerator: clientKey,
  message: tooMany,
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.REGISTER_LIMIT ?? 10),
  keyGenerator: clientKey,
  message: tooMany,
});

function issueToken(userId: string) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: TOKEN_LIFETIME });
}

function readCredentials(body: Record<string, unknown>) {
  const { email, password } = body;
  if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email.trim())) {
    return { error: "Invalid email" } as const;
  }
  if (typeof password !== "string" || password.length < 8) {
    return { error: "Password must be at least 8 characters" } as const;
  }
  return { email: email.trim(), password } as const;
}

// Older accounts may have been saved with capitals, so match the address
// exactly first and only then without regard to case.
async function findUserByEmail(email: string) {
  return (
    (await prisma.user.findUnique({ where: { email } })) ??
    (await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    }))
  );
}

authRouter.post("/register", registerLimiter, async (req, res) => {
  const input = readCredentials(req.body);
  if ("error" in input) return res.status(400).json({ error: input.error });

  if ((await findUserByEmail(input.email)) !== null) {
    return res
      .status(409)
      .json({ error: "A user with this email already exists" });
  }

  const user = await prisma.user.create({
    data: {
      email: input.email.toLowerCase(),
      password: await bcrypt.hash(input.password, 10),
    },
  });
  return res.status(201).json({ id: user.id, email: user.email });
});

authRouter.post("/login", loginLimiter, async (req, res) => {
  const input = readCredentials(req.body);
  if ("error" in input) return res.status(400).json({ error: input.error });

  const user = await findUserByEmail(input.email);
  if (user === null || !(await bcrypt.compare(input.password, user.password))) {
    return res.status(401).json({ error: "Email or password is incorrect" });
  }
  return res.status(200).json({ token: issueToken(user.id) });
});

authRouter.post("/refresh", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId! } });
  if (user === null) {
    return res.status(401).json({ error: "User is unauthorized" });
  }
  return res.status(200).json({ token: issueToken(user.id) });
});
