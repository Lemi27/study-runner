import "dotenv/config";
import express from "express";
import { prisma } from "./lib/prisma.js";

const app = express();
const PORT = process.env.PORT ?? 3000;

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/courses", async (_req, res) => {
  const courses = await prisma.course.findMany();
  res.json(courses);
});

app.get("/courses/:id", async (req, res) => {
  const course = await prisma.course.findUnique({
    where: {
      id: req.params.id,
    },
  });

  if (course === null) {
    return res.status(404).json({ error: "No course with this id exists" });
  }

  res.status(200).json(course);
});

app.delete("/courses/:id", async (req, res) => {
  const course = await prisma.course.findUnique({
    where: {
      id: req.params.id,
    },
  });

  if (course === null) {
    return res.status(404).json({ error: "No course with this id exists" });
  }

  await prisma.course.delete({
    where: { id: course.id },
  });
  res.status(204).send();
});

app.patch("/courses/:id", async (req, res) => {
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

  res.status(200).json(
    await prisma.course.update({
      where: { id: course.id },
      data: { name: req.body.name },
    }),
  );
});

app.post("/courses", async (req, res) => {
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
      userId: req.body.userId,
    },
  });

  res.status(201).json(course);
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
