import { Prisma } from '@prisma/client';

/** Временный bypass RLS в текущей tx (checkout / worker / admin util). */
export async function withLocalRlsBypass<T>(
  tx: Prisma.TransactionClient,
  fn: () => Promise<T>,
): Promise<T> {
  const rows = await tx.$queryRaw<Array<{ v: string | null }>>`
    SELECT current_setting('app.rls_bypass', true) AS v
  `;
  const prev = rows[0]?.v?.trim() ? rows[0].v! : 'off';
  await tx.$executeRaw`SELECT set_config('app.rls_bypass', 'on', true)`;
  try {
    return await fn();
  } finally {
    await tx.$executeRaw`SELECT set_config('app.rls_bypass', ${prev}, true)`;
  }
}
