/*
  Warnings:

  - You are about to drop the column `coins` on the `GameSession` table. All the data in the column will be lost.
  - You are about to drop the column `hearts` on the `GameSession` table. All the data in the column will be lost.
  - You are about to drop the column `stars` on the `GameSession` table. All the data in the column will be lost.
  - You are about to drop the column `xp` on the `GameSession` table. All the data in the column will be lost.
  - Added the required column `correctAnswers` to the `GameSession` table without a default value. This is not possible if the table is not empty.
  - Added the required column `totalQuestions` to the `GameSession` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "GameSession" DROP COLUMN "coins",
DROP COLUMN "hearts",
DROP COLUMN "stars",
DROP COLUMN "xp",
ADD COLUMN     "correctAnswers" INTEGER NOT NULL,
ADD COLUMN     "totalQuestions" INTEGER NOT NULL;
