-- AlterTable
ALTER TABLE "User" ADD COLUMN     "guestSince" TIMESTAMP(3),
ADD COLUMN     "isGuest" BOOLEAN NOT NULL DEFAULT false;
