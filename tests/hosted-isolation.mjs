// Manual, staging only. Pass the runtime password and CA path in memory from a secure runner.
import { PrismaClient, Prisma } from "@prisma/client";
import assert from "node:assert/strict";
import crypto from "node:crypto";
export async function verifyHostedIsolation(runtime, caPath) {
  assert(runtime && caPath);
  const host = "db.fdqazjrwknzwpfjhffwm.supabase.co";
  const url = new URL(
    "postgresql://routineos_runtime@" + host + ":5432/postgres",
  );
  url.password = runtime;
  url.search = new URLSearchParams({
    sslmode: "require",
    sslaccept: "strict",
    sslcert: caPath,
    connection_limit: "1",
    connect_timeout: "12",
  }).toString();
  const prisma = new PrismaClient({ datasourceUrl: url.href, log: [] });
  return verifyScopedModels(prisma);
}

// Supply a fresh restricted client after verifying the staging target.
export async function verifyScopedModels(prisma) {
  const abort = new Error("rollback");
  let phase = "connection";
  try {
    await prisma.$transaction(
      async (tx) => {
        assert.equal(
          (await tx.$queryRawUnsafe("select current_user as actor"))[0].actor,
          "routineos_runtime",
        );
        const models = Prisma.dmmf.datamodel.models;
        assert.equal(models.length, 24);
        const id = crypto.randomUUID(),
          email = id + "@example.invalid",
          ids = {};
        const scope = async (k, v) =>
          tx.$queryRawUnsafe(
            "SELECT set_config($1,$2,true)",
            "routineos." + k,
            v,
          );
        await scope("login_email", email);
        for (const m of models) {
          phase = m.name;
          const obj = {};
          for (const f of m.fields.filter(
            (x) =>
              x.kind !== "object" &&
              x.isRequired &&
              !x.hasDefaultValue &&
              !x.isUpdatedAt,
          )) {
            obj[f.name] =
              {
                id,
                email,
                passwordHash: "disabled",
                userId: id,
                conversationId: ids.AIConversation,
                habitId: ids.Habit,
                goalId: ids.Goal,
                fromId: ids.KnowledgeNode,
                toId: ids.second,
                nodeId: ids.KnowledgeNode,
                source: "synthetic",
                kind: "activity",
                date: "2026-01-10",
                start: 100,
                end: 140,
                rows: [],
              }[f.name] ??
              (f.isList
                ? [1]
                : {
                    Int: 1,
                    Boolean: false,
                    Float: 1,
                    DateTime: new Date(),
                    Json: {},
                    String: "fixture",
                  }[f.type]);
          }
          if (m.name === "User") obj.id = id;
          const row = await tx[m.name].create({ data: obj });
          ids[m.name] = row.id;
          if (m.name === "User") {
            await scope("login_email", "");
            await scope("owner_id", id);
          }
          if (m.name === "KnowledgeNode")
            ids.second = (
              await tx.knowledgeNode.create({
                data: { ...obj, uniqueKey: "second" },
              })
            ).id;
        }
        for (const m of models) {
          phase = "own " + m.name;
          assert((await tx[m.name].count()) > 0);
        }
        await scope("owner_id", crypto.randomUUID());
        for (const m of models) {
          phase = "foreign " + m.name;
          assert.equal(await tx[m.name].count(), 0);
        }
        throw abort;
      },
      { timeout: 60000, maxWait: 15000 },
    );
  } catch (e) {
    if (e !== abort) {
      console.error(
        "ORM stage",
        phase,
        e.code || e.errorCode || e.name,
        e.meta?.code || "",
      );
      throw new Error("ORM check failed");
    }
    console.log(
      "PASS Prisma owner access and cross-owner denial across all 24 models, rolled back",
    );
  } finally {
    await prisma.$disconnect();
  }
}
