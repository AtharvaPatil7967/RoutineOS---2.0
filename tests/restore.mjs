import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

// While both Next processes are stopped, clone only the disposable cluster.
// No production URL, supplied database name, dump file or DROP statement.
export async function restoreCheck(pg, url) {
  const d = new URL(url);
  assert.equal(d.hostname, "127.0.0.1");
  assert.equal(d.pathname, "/routineos_test");
  const control = pg.getPgClient("postgres", "127.0.0.1");
  await control.connect();
  try {
    assert.equal(
      String(
        (await control.query("select inet_server_port() as port")).rows[0].port,
      ),
      d.port,
    );
    const start = performance.now();
    await control.query(
      "CREATE DATABASE routineos_backup TEMPLATE routineos_test",
    );
    const middle = performance.now();
    await control.query(
      "CREATE DATABASE routineos_restore TEMPLATE routineos_backup",
    );
    console.log(
      "Local clone and restore ms",
      Math.round(middle - start),
      Math.round(performance.now() - middle),
    );
  } finally {
    await control.end();
  }
  async function snapshot(name) {
    const client = pg.getPgClient(name, "127.0.0.1");
    await client.connect();
    try {
      const tables = (
        await client.query(
          "select relname,relrowsecurity,pg_get_userbyid(relowner) as owner from pg_class where relnamespace='public'::regnamespace and relkind='r' order by 1",
        )
      ).rows;
      assert.equal(tables.length, 24);
      const stats = (
        await client.query(
          "select current_setting('server_version') version,pg_database_size(current_database()) bytes",
        )
      ).rows[0];
      const rows = [];
      for (const t of tables) {
        assert.match(t.relname, /^[A-Za-z]+$/);
        const q = await client.query(
          "SELECT count(*)::int n,encode(sha256(convert_to(string_agg(to_jsonb(x)::text,chr(10) order by to_jsonb(x)::text),'UTF8')),'hex') digest FROM public.\"" +
            t.relname +
            '" x',
        );
        rows.push({ ...t, ...q.rows[0] });
      }
      const constraints = (
        await client.query(
          "select conrelid::regclass::text tbl,pg_get_constraintdef(oid) def,convalidated from pg_constraint where connamespace='public'::regnamespace order by 1,2",
        )
      ).rows;
      assert.ok(
        constraints.length > 23 && constraints.every((c) => c.convalidated),
      );
      console.log(
        name,
        stats,
        "rows",
        rows.reduce((n, r) => n + r.n, 0),
      );
      const catalog = {};
      for (const [key, query] of Object.entries({
        indexes: "SELECT indexrelid::regclass::text AS name, pg_get_indexdef(indexrelid) AS def, indisvalid, indisready FROM pg_index JOIN pg_class ON oid=indrelid WHERE relnamespace='public'::regnamespace ORDER BY 1",
        triggers: "SELECT pg_get_triggerdef(oid) AS def,tgenabled FROM pg_trigger WHERE NOT tgisinternal AND tgrelid IN (SELECT oid FROM pg_class WHERE relnamespace='public'::regnamespace) ORDER BY 1",
        policies: "SELECT * FROM pg_policies WHERE schemaname='public' ORDER BY tablename,policyname",
        grants: "SELECT relname, relacl::text, relforcerowsecurity FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' ORDER BY 1",
      })) catalog[key] = (await client.query(query)).rows;
      assert.ok(catalog.indexes.length >= tables.length && catalog.indexes.every(i => i.indisvalid && i.indisready));
      assert.ok(tables.every(t => t.relrowsecurity));
      assert.ok(tables.every(t => t.owner === "routineos_migrator"));
      console.log("Catalog", name, "indexes", catalog.indexes.length, "policies", catalog.policies.length,
        "triggers", catalog.triggers.length, "constraints", constraints.length,
        "app owned", tables.filter(t => t.owner === "routineos_app").length);
      return { rows, constraints, catalog };
    } finally {
      await client.end();
    }
  }
  const source = await snapshot("routineos_test");
  assert.deepEqual(await snapshot("routineos_restore"), source);
  d.pathname = "/routineos_restore";
  const app = new PrismaClient({ datasourceUrl: d.toString() });
  try {
    const a = await app.$transaction(async tx => {
      await tx.$queryRaw`SELECT set_config('routineos.login_email','owner@example.invalid',true)`;
      const {id} = await tx.user.findUniqueOrThrow({where:{email:"owner@example.invalid"},select:{id:true}});
      await tx.$queryRaw`SELECT set_config('routineos.owner_id',${id},true)`;
      return tx.user.findUniqueOrThrow({
      where: { email: "owner@example.invalid" },
      include: {
        routines: true,
        commitments: true,
        receipts: true,
        settings: true,
        plans: true,
      },
      });
    });
    assert.ok(a.routines.length && a.routines.every((r) => r.userId === a.id));
    assert.ok(a.plans.every((p) => p.userId === a.id));
  } finally {
    await app.$disconnect();
  }
  console.log(
    "PASS separate backup and restoration, ownership, rows, SQL constraints and Prisma compatibility",
  );
}
