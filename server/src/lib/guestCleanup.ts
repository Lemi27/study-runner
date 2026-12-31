import { prisma } from "./prisma.js";

const GUEST_LIFETIME = 7 * 86_400_000;
const EVERY = 60 * 60_000;

/**
 * Deletes one guest and everything they own, if their time is up. The account
 * is checked and locked first, and every statement repeats the isGuest check,
 * so a real account's id does nothing here.
 */
export async function deleteGuest(id: string, startedBefore: Date): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const found = await tx.$queryRaw<unknown[]>`
      SELECT 1 FROM "User"
      WHERE id = ${id} AND "isGuest" = true AND "guestSince" < ${startedBefore}
      FOR UPDATE`;
    if (found.length === 0) return false;
    const theirs = { user: { id, isGuest: true } };
    await tx.run.deleteMany({ where: theirs });
    await tx.gameSession.deleteMany({ where: theirs });
    await tx.studyDay.deleteMany({ where: theirs });
    await tx.unlock.deleteMany({ where: theirs });
    await tx.exam.deleteMany({ where: theirs });
    await tx.course.deleteMany({ where: theirs }); // takes lectures and cards along
    const { count } = await tx.user.deleteMany({ where: { id, isGuest: true } });
    return count === 1;
  });
}

/** Deletes guests older than seven days. Returns how many went. */
export async function deleteOldGuests(now = new Date()): Promise<number> {
  const startedBefore = new Date(now.getTime() - GUEST_LIFETIME);
  const old = await prisma.user.findMany({
    where: { isGuest: true, guestSince: { lt: startedBefore } },
    select: { id: true },
  });
  let deleted = 0;
  for (const { id } of old) {
    // One failure mustn't keep the others around.
    try {
      if (await deleteGuest(id, startedBefore)) deleted++;
    } catch (err) {
      console.error("Couldn't delete an old demo guest", err);
    }
  }
  return deleted;
}

/** Cleans up now and then every hour, for as long as the server runs. */
export function startGuestCleanup() {
  const clean = () =>
    deleteOldGuests().then(
      (count) => {
        if (count > 0) console.log(`Deleted ${count} old demo ${count === 1 ? "guest" : "guests"}`);
      },
      (err) => console.error("Demo cleanup failed", err),
    );
  void clean();
  setInterval(clean, EVERY).unref();
}
