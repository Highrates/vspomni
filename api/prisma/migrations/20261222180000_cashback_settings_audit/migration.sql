-- Кто и когда менял настройки кэшбэка.
ALTER TABLE "CashbackSettings"
  ADD COLUMN "lastEditedByUserId" TEXT,
  ADD COLUMN "lastEditedByEmail" TEXT;
