import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { prisma } from "../lib/prisma.js";
import { JWT_SECRET } from "../lib/jwt.js";

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
});

authRouter.use(authLimiter);

authRouter.post("/register", async (req, res) => {
  if (
    req.body.email === undefined ||
    req.body.email === null ||
    typeof req.body.email !== "string" ||
    !/\S+@\S+\.\S+/.test(req.body.email)
  ) {
    return res.status(400).json({ error: "Invalid email" });
  } else if (
    req.body.password === undefined ||
    req.body.password === null ||
    typeof req.body.password !== "string" ||
    !(req.body.password.length >= 8)
  ) {
    return res.status(400).json({ error: "Invalid password" });
  }

  const user = await prisma.user.findUnique({
    where: {
      email: req.body.email,
    },
  });
  if (user != null) {
    return res
      .status(409)
      .json({ error: "A user with this email already exists" });
  }

  const hash = await bcrypt.hash(req.body.password, 10);

  const newUser = await prisma.user.create({
    data: {
      email: req.body.email,
      password: hash,
    },
  });
  const { password, ...safeUser } = newUser;
  return res.status(201).json(safeUser);
});

authRouter.post("/login", async (req, res) => {
  if (
    req.body.email === undefined ||
    req.body.email === null ||
    typeof req.body.email !== "string" ||
    !/\S+@\S+\.\S+/.test(req.body.email)
  ) {
    return res.status(400).json({ error: "Invalid email" });
  } else if (
    req.body.password === undefined ||
    req.body.password === null ||
    typeof req.body.password !== "string" ||
    !(req.body.password.length >= 8)
  ) {
    return res.status(400).json({ error: "Invalid password" });
  }

  const user = await prisma.user.findUnique({
    where: {
      email: req.body.email,
    },
  });
  if (user === null) {
    return res.status(401).json({ error: "Email or password is incorrect" });
  }

  if (!(await bcrypt.compare(req.body.password, user.password))) {
    return res.status(401).json({ error: "Email or password is incorrect" });
  }

  const token = jwt.sign({ userId: user.id }, JWT_SECRET, {
    expiresIn: "1h",
  });
  return res.status(200).json({ token });
});
