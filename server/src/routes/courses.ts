import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { lecturesRouter } from "./lectures.js";
import { requireAuth } from "../middleware/auth.js";

export const coursesRouter = Router();

coursesRouter.use(requireAuth);

coursesRouter.use("/:courseId/lectures", lecturesRouter);

coursesRouter.get("/", async (req, res) => {
  if (req.userId === undefined) {
    return res.status(401).json({ error: "User is unauthorized" });
  }

  const courses = await prisma.course.findMany({
    where: { userId: req.userId },
  });
  res.json(courses);
});

coursesRouter.get("/:id", async (req, res) => {
  const course = await prisma.course.findUnique({
    where: {
      id: req.params.id,
    },
  });

  if (course === null) {
    return res.status(404).json({ error: "No course with this id exists" });
  }

  if (course.userId !== req.userId) {
    return res.status(404).json({ error: "No course with this id exists" });
  }

  res.status(200).json(course);
});

coursesRouter.delete("/:id", async (req, res) => {
  const course = await prisma.course.findUnique({
    where: {
      id: req.params.id,
    },
  });

  if (course === null) {
    return res.status(404).json({ error: "No course with this id exists" });
  }

  if (course.userId !== req.userId) {
    return res.status(404).json({ error: "No course with this id exists" });
  }

  await prisma.course.delete({
    where: { id: course.id },
  });
  res.status(204).send();
});

coursesRouter.patch("/:id", async (req, res) => {
  if (
    !("name" in req.body) ||
    req.body.name === null ||
    req.body.name.trim() === ""
  ) {
    return res.status(400).json({ error: "Course name is required" });
  }

  const course = await prisma.course.findUnique({
    where: {
      id: req.params.id,
    },
  });

  if (course === null) {
    return res.status(404).json({ error: "No course with this id exists" });
  }

  if (course.userId !== req.userId) {
    return res.status(404).json({ error: "No course with this id exists" });
  }

  res.status(200).json(
    await prisma.course.update({
      where: { id: course.id },
      data: { name: req.body.name },
    }),
  );
});

coursesRouter.post("/", async (req, res) => {
  if (req.userId === undefined) {
    return res.status(401).json({ error: "User is unauthorized" });
  }

  if (
    !("name" in req.body) ||
    req.body.name === null ||
    req.body.name.trim() === ""
  ) {
    return res.status(400).json({ error: "Course name is required" });
  }

  const course = await prisma.course.create({
    data: {
      name: req.body.name,
      userId: req.userId,
    },
  });

  res.status(201).json(course);
});
