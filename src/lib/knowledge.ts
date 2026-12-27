import "server-only";
import type { KnowledgeNode } from "@prisma/client";
import { identity, type Owner, type Tx } from "./intelligence";
import {
  compatible,
  directed,
  states,
  rank,
  type Kind,
  type Evidence,
  type Query,
  type Action,
  type RecordView,
  type Edge,
  type Network,
} from "./memoryContract";
export type Account = { userId: string; source: string };
export const account = (user: Owner): Account => ({
  userId: user.id,
  source: identity(user).source,
});
export class MemoryError extends Error {
  constructor(
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}
export function check(ok: unknown, message: string, status = 409): asserts ok {
  if (!ok) throw new MemoryError(message, status);
}
export const today = () => new Date().toISOString().slice(0, 10);
export function view(n: KnowledgeNode): RecordView {
  const { id, kind, origin, ref, label, state, version, source } = n;
  return {
    id,
    kind: kind as Kind,
    label,
    state,
    status: state,
    source,
    origin,
    ref,
    version,
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
    data:
      kind === "Memory" && state !== "STALE"
        ? (n.data as unknown as Evidence)
        : null,
    conflicts: [],
  };
}
export async function controls(tx: Tx, a: Account) {
  return (
    (await tx.memoryControl.findUnique({
      where: { userId_source: a },
      select: { use: true, collection: true, version: true },
    })) ?? { collection: false, use: false, version: 0 }
  );
}
export async function memories(tx: Tx, a: Account) {
  const rows = await tx.knowledgeNode.findMany({
    where: { ...a, kind: "Memory" },
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    take: 101,
  });
  check(rows.length <= 100, "Memory limit exceeded.");
  return states(rows.map(view), today());
}
export async function one(tx: Tx, a: Account, id: string) {
  const n = await tx.knowledgeNode.findFirst({ where: { ...a, id } });
  check(n, "Record unavailable.", 404);
  return n;
}
export async function graph(tx: Tx, a: Account, q: Query): Promise<Network> {
  const { id, depth, limit, kind } = q;
  const orderBy = { id: "asc" } as const;
  const list = id
    ? [await one(tx, a, id)]
    : await tx.knowledgeNode.findMany({
        where: {
          ...a,
          kind,
          label: {
            contains: q.q.replace(/[\\%_]/g, "\\$&"),
            mode: "insensitive",
          },
        },
        orderBy: [{ updatedAt: "desc" }, orderBy],
        take: limit + 1,
      });
  let truncated = list.length > limit;
  const visited = new Set(list.slice(0, limit).map((x) => x.id));
  let frontier = [...visited];
  const select = {
    fromId: true,
    toId: true,
    id: true,
    relation: true,
    proof: true,
  };
  const relation =
    q.mode === "all"
      ? undefined
      : {
          in:
            q.mode === "actions"
              ? ["PART_OF", "CONTRIBUTES_TO"]
              : ["REQUIRES", "DEPENDS_ON"],
        };
  for (let hop = 0; id && hop < depth && frontier.length; hop++) {
    const outgoing = { fromId: { in: frontier } },
      incoming = { toId: { in: frontier } };
    const links = await tx.knowledgeEdge.findMany({
      where: {
        ...a,
        relation,
        ...(q.mode === "actions"
          ? incoming
          : q.mode === "dependencies"
            ? outgoing
            : { OR: [outgoing, incoming] }),
      },
      select,
      orderBy,
      take: 121,
    });
    if (links.length > 120) truncated = true;
    frontier = [];
    for (const e of links.slice(0, 120)) {
      for (const k of [e.fromId, e.toId])
        if (!visited.has(k)) {
          if (visited.size === limit) {
            truncated = true;
            continue;
          }
          visited.add(k);
          frontier.push(k);
        }
    }
  }
  const ids = [...visited];
  const rows = id
    ? await tx.knowledgeNode.findMany({
        where: { ...a, id: { in: ids } },
        orderBy,
      })
    : list.slice(0, limit);
  const edges = await tx.knowledgeEdge.findMany({
    where: { ...a, relation, fromId: { in: ids }, toId: { in: ids } },
    select,
    orderBy,
    take: 121,
  });
  const memory = rows.some((r) => r.kind === "Memory")
    ? await memories(tx, a)
    : [];
  const nodes = rows.map((n) => memory.find((x) => x.id === n.id) ?? view(n));
  return {
    nodes,
    edges: edges.slice(0, 120) as Edge[],
    truncated: truncated || edges.length > 120,
  };
}
export async function relationship(
  tx: Tx,
  a: Account,
  act: Extract<Action, { fromId: string }>,
) {
  const { relation, proof } = act;
  let { fromId, toId } = act;
  check(fromId !== toId, "Choose two different nodes.", 400);
  if (relation === "RELATED_TO" && fromId > toId)
    [fromId, toId] = [toId, fromId];
  const pair = await tx.knowledgeNode.findMany({
    where: { ...a, id: { in: [fromId, toId] } },
  });
  check(pair.length === 2, "Unknown endpoint.", 404);
  const left = pair.find((x) => x.id === fromId)!,
    right = pair.find((x) => x.id === toId)!;
  check(
    compatible(left.kind as Kind, right.kind as Kind, relation),
    "Unsupported direction or node types.",
    400,
  );
  const mem = pair.some((x) => x.kind === "Memory")
    ? await memories(tx, a)
    : [];
  for (const n of pair)
    check(
      n.kind === "Memory"
        ? mem.some((m) => m.id === n.id && m.status === "ACTIVE")
        : n.state === "ACTIVE",
      "Use current, active nodes.",
    );
  if (relation === "PREFERS")
    check(
      (left.data as unknown as Evidence).category === "Preference",
      "Only explicit preferences can express PREFERS.",
    );
  const link = { ...a, fromId, toId, relation };
  check(
    !(await tx.knowledgeEdge.findFirst({ where: link })),
    "This relationship exists.",
  );
  if (directed.includes(relation)) {
    const seen = new Set([toId]);
    let layer = [toId],
      budget = 1000;
    for (let i = 0; layer.length; i++) {
      check(
        i < 32 && budget > 0,
        "Dependency chain exceeds the verification limit.",
      );
      const rows = await tx.knowledgeEdge.findMany({
        where: { ...a, fromId: { in: layer }, relation: { in: directed } },
        select: { toId: true },
        take: budget + 1,
      });
      budget -= rows.length;
      check(budget >= 0, "Too many dependencies to validate.");
      layer = [];
      for (const r of rows) {
        check(r.toId !== fromId, "This would create a dependency cycle.");
        if (!seen.has(r.toId)) {
          seen.add(r.toId);
          layer.push(r.toId);
        }
      }
    }
  }
  if (act.action === "validate") return { valid: true };
  return tx.knowledgeEdge.create({
    data: { ...link, proof },
    select: { id: true },
  });
}
export async function retrieve(tx: Tx, a: Account, q: Query) {
  const c = await controls(tx, a);
  if (!c.use) return [];
  const near = q.id
    ? new Set((await graph(tx, a, q)).nodes.map((n) => n.id))
    : undefined;
  return rank(
    await memories(tx, a),
    q.day ?? today(),
    today(),
    q.workspace,
    near,
  );
}
export type Binding = {
  id: string;
  version: number;
  permission: number;
  day: string;
};
export async function verifyMemory(tx: Tx, user: Owner, b?: Binding) {
  if (!b) return;
  const a = account(user),
    c = await controls(tx, a);
  check(
    c.use && c.version === b.permission,
    "Memory permission changed. Generate a new proposal.",
  );
  const m = (
    await retrieve(tx, a, {
      workspace: "planner",
      view: "context",
      q: "",
      depth: 1,
      limit: 8,
      day: b.day,
      mode: "all",
    })
  ).find((x) => x.id === b.id && x.version === b.version);
  check(
    m,
    "This memory changed or is no longer available. Generate a fresh proposal.",
  );
  return m;
}
