import { prisma } from "./prisma.js";

// Both return null for "doesn't exist" and "belongs to someone else", so
// callers answer 404 either way and never reveal other people's ids.

export function findOwnedCourse(courseId: string, userId: string | undefined) {
  if (userId === undefined) return Promise.resolve(null);
  return prisma.course.findFirst({ where: { id: courseId, userId } });
}

export function findOwnedLecture(
  courseId: string,
  lectureId: string,
  userId: string | undefined,
) {
  if (userId === undefined) return Promise.resolve(null);
  return prisma.lecture.findFirst({
    where: { id: lectureId, courseId, course: { userId } },
  });
}
