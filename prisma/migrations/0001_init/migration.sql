-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "lastBonusAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "token" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("token")
);

-- CreateTable
CREATE TABLE "Wallet" (
    "userId" TEXT NOT NULL,
    "coin" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,

    CONSTRAINT "Wallet_pkey" PRIMARY KEY ("userId","coin")
);

-- CreateTable
CREATE TABLE "Play" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "game" TEXT NOT NULL,
    "coin" TEXT NOT NULL,
    "stake" BIGINT NOT NULL,
    "payout" BIGINT NOT NULL,
    "netUsd" DOUBLE PRECISION NOT NULL,
    "detail" TEXT NOT NULL,
    "nonce" INTEGER,
    "seedHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Play_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActiveGame" (
    "userId" TEXT NOT NULL,
    "game" TEXT NOT NULL,
    "coin" TEXT NOT NULL,
    "stake" BIGINT NOT NULL,
    "state" TEXT NOT NULL,

    CONSTRAINT "ActiveGame_pkey" PRIMARY KEY ("userId","game")
);

-- CreateTable
CREATE TABLE "Seed" (
    "userId" TEXT NOT NULL,
    "serverSeed" TEXT NOT NULL,
    "clientSeed" TEXT NOT NULL,
    "nonce" INTEGER NOT NULL DEFAULT 0,
    "prevServerSeed" TEXT,
    "prevClientSeed" TEXT,
    "prevNonce" INTEGER,

    CONSTRAINT "Seed_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "CrashRound" (
    "id" SERIAL NOT NULL,
    "prevId" INTEGER NOT NULL,
    "serverSeed" TEXT NOT NULL,
    "seedHash" TEXT NOT NULL,
    "crashPoint" DOUBLE PRECISION NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "settled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "CrashRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrashBet" (
    "id" TEXT NOT NULL,
    "roundId" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "coin" TEXT NOT NULL,
    "stake" BIGINT NOT NULL,
    "autoCashout" DOUBLE PRECISION,
    "cashedAt" DOUBLE PRECISION,
    "payout" BIGINT,

    CONSTRAINT "CrashBet_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Play_userId_createdAt_idx" ON "Play"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Play_createdAt_idx" ON "Play"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CrashRound_prevId_key" ON "CrashRound"("prevId");

-- CreateIndex
CREATE UNIQUE INDEX "CrashBet_roundId_userId_key" ON "CrashBet"("roundId", "userId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Play" ADD CONSTRAINT "Play_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActiveGame" ADD CONSTRAINT "ActiveGame_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Seed" ADD CONSTRAINT "Seed_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrashBet" ADD CONSTRAINT "CrashBet_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "CrashRound"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrashBet" ADD CONSTRAINT "CrashBet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

