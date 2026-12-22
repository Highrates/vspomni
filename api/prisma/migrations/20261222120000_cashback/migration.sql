-- Cashback program: settings, lots, ledger, holds, order snapshots.

CREATE TYPE "CashbackLedgerKind" AS ENUM (
  'ACCRUAL',
  'HOLD',
  'CAPTURE',
  'RELEASE',
  'REFUND_SPEND',
  'CLAWBACK',
  'EXPIRE',
  'ADJUST'
);

ALTER TABLE "User"
  ADD COLUMN "cashbackBalance" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "cashbackHeld" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Order"
  ADD COLUMN "cashbackSpent" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "cashbackHeld" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "cashbackCaptured" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "cashbackEarned" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "cashbackEarnBase" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "cashbackEarnPercent" INTEGER,
  ADD COLUMN "cashbackAccruedAt" TIMESTAMP(3);

CREATE TABLE "CashbackSettings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "earnPercent" INTEGER NOT NULL DEFAULT 20,
  "maxSpendPercent" INTEGER NOT NULL DEFAULT 100,
  "expireDays" INTEGER NOT NULL DEFAULT 365,
  "minCardAmountRub" INTEGER NOT NULL DEFAULT 1,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "CashbackSettings_pkey" PRIMARY KEY ("id")
);

INSERT INTO "CashbackSettings" (
  "id", "enabled", "earnPercent", "maxSpendPercent", "expireDays", "minCardAmountRub", "updatedAt"
) VALUES (
  'default', true, 20, 100, 365, 1, CURRENT_TIMESTAMP
);

CREATE TABLE "CashbackLot" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "orderId" TEXT,
  "amount" INTEGER NOT NULL,
  "remaining" INTEGER NOT NULL,
  "expiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CashbackLot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CashbackHoldAllocation" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "lotId" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "captured" BOOLEAN NOT NULL DEFAULT false,
  "released" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CashbackHoldAllocation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CashbackLedger" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "kind" "CashbackLedgerKind" NOT NULL,
  "amount" INTEGER NOT NULL,
  "balanceAfter" INTEGER NOT NULL,
  "heldAfter" INTEGER NOT NULL,
  "orderId" TEXT,
  "actorUserId" TEXT,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CashbackLedger_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CashbackLot_userId_expiresAt_createdAt_idx"
  ON "CashbackLot"("userId", "expiresAt", "createdAt");
CREATE INDEX "CashbackLot_orderId_idx" ON "CashbackLot"("orderId");
CREATE INDEX "CashbackLot_expiresAt_idx" ON "CashbackLot"("expiresAt");

CREATE INDEX "CashbackHoldAllocation_orderId_idx" ON "CashbackHoldAllocation"("orderId");
CREATE INDEX "CashbackHoldAllocation_userId_idx" ON "CashbackHoldAllocation"("userId");
CREATE INDEX "CashbackHoldAllocation_lotId_idx" ON "CashbackHoldAllocation"("lotId");

CREATE INDEX "CashbackLedger_userId_createdAt_idx" ON "CashbackLedger"("userId", "createdAt");
CREATE INDEX "CashbackLedger_orderId_idx" ON "CashbackLedger"("orderId");

ALTER TABLE "CashbackLot"
  ADD CONSTRAINT "CashbackLot_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CashbackHoldAllocation"
  ADD CONSTRAINT "CashbackHoldAllocation_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CashbackHoldAllocation"
  ADD CONSTRAINT "CashbackHoldAllocation_lotId_fkey"
  FOREIGN KEY ("lotId") REFERENCES "CashbackLot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CashbackLedger"
  ADD CONSTRAINT "CashbackLedger_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Buyer sees own lots/ledger/holds. Writers use rls bypass.
ALTER TABLE "CashbackLot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CashbackLot" FORCE ROW LEVEL SECURITY;
CREATE POLICY cashback_lot_select ON "CashbackLot"
  FOR SELECT
  USING (jcos_rls_bypass() OR "userId" = jcos_rls_user_id());
CREATE POLICY cashback_lot_write ON "CashbackLot"
  FOR ALL
  USING (jcos_rls_bypass())
  WITH CHECK (jcos_rls_bypass());

ALTER TABLE "CashbackHoldAllocation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CashbackHoldAllocation" FORCE ROW LEVEL SECURITY;
CREATE POLICY cashback_hold_select ON "CashbackHoldAllocation"
  FOR SELECT
  USING (jcos_rls_bypass() OR "userId" = jcos_rls_user_id());
CREATE POLICY cashback_hold_write ON "CashbackHoldAllocation"
  FOR ALL
  USING (jcos_rls_bypass())
  WITH CHECK (jcos_rls_bypass());

ALTER TABLE "CashbackLedger" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CashbackLedger" FORCE ROW LEVEL SECURITY;
CREATE POLICY cashback_ledger_select ON "CashbackLedger"
  FOR SELECT
  USING (jcos_rls_bypass() OR "userId" = jcos_rls_user_id());
CREATE POLICY cashback_ledger_write ON "CashbackLedger"
  FOR ALL
  USING (jcos_rls_bypass())
  WITH CHECK (jcos_rls_bypass());

INSERT INTO "CmsPage" ("id", "slug", "title", "bodyHtml", "isPublished", "publishedAt", "createdAt", "updatedAt")
VALUES (
  'cms-cashback-rules',
  'cashback',
  'Правила программы кэшбэка',
  '<p>За покупки начисляем баллы кэшбэка: 1 балл = 1 ₽. Баллы начисляются авторизованным покупателям после доставки заказа (для подарочных сертификатов — после оплаты). Баллами можно оплатить следующий заказ в пределах, заданных магазином. Баллы нельзя совмещать с промокодом или оплатой подарочным сертификатом. Срок действия баллов задаётся в настройках программы.</p>',
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("slug") DO NOTHING;
