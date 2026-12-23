-- Auth.js Prisma adapter writes the OAuth profile picture to User.image.
-- The column was missing (only avatarUrl existed), so creating a user
-- from a GitHub sign-up failed.
ALTER TABLE "User" ADD COLUMN "image" TEXT;

-- Backfill from the existing avatar column where present.
UPDATE "User" SET "image" = "avatarUrl" WHERE "image" IS NULL AND "avatarUrl" IS NOT NULL;
