-- Подтверждённая почта аккаунта: по ней можно привязывать гостевые заказы.
ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3);

-- Уже существующие покупатели с паролем или Яндекс ID прошли подтверждение почты.
UPDATE "User"
SET "emailVerifiedAt" = COALESCE("emailVerifiedAt", "createdAt")
WHERE "role" = 'USER'
  AND ("passwordHash" IS NOT NULL OR "yandexId" IS NOT NULL);
