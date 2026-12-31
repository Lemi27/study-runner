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
  limit: Number(process.env.REGISTER_LIMIT ?? 30),
  keyGenerator: clientKey,
  message: tooMany,
});

function issueToken(userId: string) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: TOKEN_LIFETIME });
}

function readCredentials(body: Record<string, unknown>) {
  const { email, password } = body;
  if (typeof email !== "string" || !/^[^\s\u0000]+@[^\s\u0000]+\.[^\s\u0000]+$/.test(email.trim())) {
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
  const exact = await prisma.user.findUnique({ where: { email } });
  if (exact !== null) return exact;
  // Prisma turns this into ILIKE, where _ and % would match anything.
  const literal = email.replace(/[\\%_]/g, "\\$&");
  return prisma.user.findFirst({
    where: { email: { equals: literal, mode: "insensitive" } },
  });
}

authRouter.post("/register", registerLimiter, async (req, res) => {
  const input = readCredentials(req.body);
  if ("error" in input) return res.status(400).json({ error: input.error });

  const email = input.email.toLowerCase();
  if ((await findUserByEmail(input.email)) === null) {
    const password = await bcrypt.hash(input.password, 10);
    // Two taps can race past the check above; only one row can be created.
    const { count } = await prisma.user.createMany({
      data: [{ email, password }],
      skipDuplicates: true,
    });
    if (count === 1) {
      const user = await prisma.user.findUniqueOrThrow({ where: { email } });
      return res.status(201).json({ id: user.id, email });
    }
  }
  return res
    .status(409)
    .json({ error: "A user with this email already exists" });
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
