import { Router } from "express";
import { prisma } from "../lib/prisma.js";

export const flashcardsRouter = Router({ mergeParams: true });

flashcardsRouter.get<{ courseId: string; lectureId: string }>(
  "/",
  async (req, res) => {
    // TODO(human)
  },
);
