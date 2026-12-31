// Makes a local demo account with the demo course: npm run demo
import "dotenv/config";
import bcrypt from "bcrypt";
import { prisma } from "../src/lib/prisma.js";
import { addDemoCourse } from "../src/study/demo.js";

const host = new URL(process.env.DATABASE_URL ?? "postgresql://missing").hostname;
if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) {
  console.error(`DATABASE_URL points at ${host}. This script only runs on a local database.`);
  process.exit(1);
}

const email = "demo@study.runner";
const password = "demo-runner";
const existing = await prisma.user.findUnique({ where: { email } });
if (existing === null) {
  const user = await prisma.user.create({
    data: { email, password: await bcrypt.hash(password, 10) },
  });
  await addDemoCourse(prisma, user.id);
}
console.log(`Demo account ready. Email: ${email}  Password: ${password}`);
await prisma.$disconnect();
