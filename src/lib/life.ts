import "server-only";
import db from "./db";
import { account, check, today } from "./knowledge";
import { scope, type Owner } from "./intelligence";
import { shift } from "./behavior";
import { aggregate } from "./lifeEvents";
import { changeJournal, journal, json } from "./lifeJournal";
import { review, signals, type Review } from "./lifeReview";
import {
  blankDay,
  compare,
  page,
  totals,
  version,
  type Query,
  type Action,
} from "./lifeContract";

export async function readLife(user: Owner, q: Query) {
  const a = account(user),
    now = today(),
    meta = { version, source: a.source, today: now };
  const extra =
    q.view === "review" || (q.view === "archive" && q.id)
      ? await signals(user)
      : null;
  return db.$transaction(
    async (tx) => {
      await scope(tx, user);
      if (q.view === "summary") {
        const where = {
          ...a,
          kind: "decision",
          state: { in: ["DECIDED", "REVISED"] },
        };
        const dates = await tx.lifeRecord.findMany({
          where,
          select: { payload: true },
        });
        const pending = dates.filter(
          (x) =>
            (x.payload as { draft: { review: string } }).draft.review <= now,
        ).length;
        const date = shift(now, -1);
        const yesterday = !!(await tx.dailyRoutine.findFirst({
          where: { userId: a.userId, date, status: { not: "PLANNED" } },
          select: { id: true },
        }));
        return { ...meta, pending, yesterday };
      }
      if (q.view === "journal") return { ...meta, ...(await journal(tx, a)) };
      if (q.view === "archive") {
        const where = { ...a, kind: "review" };
        if (!q.id)
          return {
            ...meta,
            items: await tx.lifeRecord.findMany({
              where,
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                date: true,
                state: true,
                createdAt: true,
                version: true,
              },
              take: 60,
            }),
          };
        const saved = await tx.lifeRecord.findFirst({
          where: { ...where, id: q.id },
        });
        check(saved, "Snapshot unavailable.", 404);
        const report = saved.payload as unknown as Review;
        const live = await review(tx, user, saved.date, report.span, extra!);
        const stale = report.revision !== live.revision;
        return {
          ...meta,
          stale,
          report: stale ? null : report,
          generated: saved.createdAt,
        };
      }
      if (q.view === "review") {
        check(q.date <= now, "Choose a date through today.", 400);
        return {
          ...meta,
          report: await review(tx, user, q.date, q.span, extra!),
          generated: new Date().toISOString(),
        };
      }
      if (q.view === "compare") {
        const second = { start: q.from, end: q.to };
        const left = await aggregate(tx, user, q),
          right = await aggregate(tx, user, second);
        return {
          ...meta,
          ...compare(totals(left.rows, q), totals(right.rows, second), now),
        };
      }
      if (q.view === "replay") {
        const data = await aggregate(tx, user, { start: q.date, end: q.date });
        const row = data.rows[0] ?? blankDay(q.date);
        return {
          ...meta,
          row,
          events: data.events,
          mode: data.events.some((e) => e.at)
            ? "Timestamped records"
            : "Daily totals only",
        };
      }
      if (q.view === "timeline") {
        const data = await aggregate(tx, user, q);
        return { ...meta, ...page(data.events, q), filters: data.filters };
      }
      throw Error("Invalid view");
    },
    { isolationLevel: "RepeatableRead", timeout: 18000 },
  );
}
export async function mutateLife(user: Owner, act: Action) {
  const extra = act.action === "save" ? await signals(user) : null;
  return db.$transaction(
    async (tx) => {
      await scope(tx, user);
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${user.id},910))::text`;
      const a = account(user);
      if (act.action !== "save") return changeJournal(tx, a, act);
      check(act.date <= today(), "Select a past or current period.");
      const report = await review(tx, user, act.date, act.span, extra!);
      check(
        act.revision === report.revision,
        "Evidence changed. Refresh the review before saving.",
      );
      check(
        (await tx.lifeRecord.count({ where: { ...a, kind: "review" } })) < 60,
        "Delete an older snapshot before saving.",
      );
      return tx.lifeRecord.create({
        data: {
          ...a,
          kind: "review",
          date: report.comparison.second.start,
          state: act.span,
          payload: json(report),
        },
        select: { id: true },
      });
    },
    { isolationLevel: "Serializable", timeout: 18000 },
  );
}
