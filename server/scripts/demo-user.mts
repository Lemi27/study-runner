// Makes a local demo account with the same sample data as the public demo:
//   npm run demo              once
//   npm run demo -- --reset   puts that one account back to the start
import "dotenv/config";
import bcrypt from "bcrypt";
import { prisma } from "../src/lib/prisma.js";
import { LOCAL_DEMO_EMAIL } from "../src/study/demo.js";
import { addSampleData } from "../src/study/guestData.js";

if (process.env.NODE_ENV === "production" || process.env.RAILWAY_ENVIRONMENT_NAME !== undefined) {
  console.error("This makes an account with a public password, so it never runs in production.");
  process.exit(1);
}
const host = new URL(process.env.DATABASE_URL ?? "postgresql://missing").hostname;
if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) {
  console.error(`DATABASE_URL points at ${host}. This script only runs on a local database.`);
  process.exit(1);
}

const email = LOCAL_DEMO_EMAIL;
const password = "demo-runner";
const reset = process.argv.includes("--reset");
const user = await prisma.user.findUnique({ where: { email } });
if (user === null || reset) {
  const fresh = { password: await bcrypt.hash(password, 10), coins: 0, dailyGoal: 10, character: "rubi", world: "desk" };
  await prisma.$transaction(async (tx) => {
    // Only this account's rows: everything below is tied to its address.
    const theirs = { where: { user: { email } } };
    await tx.run.deleteMany(theirs);
    await tx.gameSession.deleteMany(theirs);
    await tx.studyDay.deleteMany(theirs);
    await tx.unlock.deleteMany(theirs);
    await tx.exam.deleteMany(theirs);
    await tx.course.deleteMany(theirs);
    // Kept rather than recreated, so a phone that's logged in stays so.
    const account = await tx.user.upsert({ where: { email }, create: { email, ...fresh }, update: fresh });
    await addSampleData(tx, account.id, localDay());
  });
}
console.log(`Demo account ready. Email: ${email}  Password: ${password}`);
if (!reset) console.log("To start it over: npm run demo -- --reset");
await prisma.$disconnect();

function localDay() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
