import "server-only";
import { createHash } from "node:crypto";
import type { Tx, Owner } from "./intelligence";
import { account } from "./knowledge";
export async function learningRevision(tx: Tx, user: Owner) {
  const where = account(user),
    orderBy = { id: "asc" } as const,
    select = { id: true, version: true };
  const changes = await Promise.all([
    tx.learningRecord.findMany({ where, orderBy, select }),
    tx.knowledgeNode.findMany({
      where: { ...where, kind: { not: "Memory" } },
      orderBy,
      select,
    }),
    tx.knowledgeEdge.findMany({
      where: {
        ...where,
        from: { kind: { not: "Memory" } },
        to: { kind: { not: "Memory" } },
      },
      orderBy,
      select: { id: true },
    }),
  ]);
  return createHash("sha256").update(JSON.stringify(changes)).digest("hex");
}
