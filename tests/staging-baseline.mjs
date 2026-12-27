// Build a data-free baseline from the disposable, migrated integration catalog.
// No hosted connection or user rows are accepted as input.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const file = fileURLToPath(
  new URL("../deploy/staging-init.sql", import.meta.url),
);
const project = "fdqazjrwknzwpfjhffwm";

export async function rehearseStaging(pg, fixture) {
  const rows = async (sql) => (await fixture.query(sql)).rows;
  const [target] = await rows(
    "SELECT current_database() AS db, host(inet_server_addr()) AS host",
  );
  assert.deepEqual(target, { db: "routineos_test", host: "127.0.0.1" });
  const tables = await rows(`SELECT quote_ident(relname) AS name FROM pg_class
    WHERE relnamespace='public'::regnamespace AND relkind='r'
    AND relrowsecurity AND relowner='routineos_migrator'::regrole ORDER BY relname COLLATE "C"`);
  assert.equal(tables.length, 24);
  const sql = [
    `-- Empty staging only. Apply as a single transaction after authenticated project verification.
-- The calling runner must set the transaction-local routineos.bootstrap_target.
SET LOCAL search_path = pg_catalog;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';
DO $guard$
BEGIN
 IF current_setting('routineos.bootstrap_target',true) IS DISTINCT FROM '${project}'
 OR current_database() NOT IN ('postgres','routineos_staging_test')
 OR current_setting('server_version_num')::int < 170000
 OR EXISTS (SELECT FROM pg_namespace WHERE nspname='routineos_private')
 OR EXISTS (SELECT FROM pg_type WHERE typnamespace='public'::regnamespace)
 OR EXISTS (SELECT 1 FROM pg_class WHERE relnamespace='public'::regnamespace)
 OR EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace)
 OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('routineos_owner','routineos_runtime','routineos_deploy'))
 THEN RAISE EXCEPTION 'Wrong target or staging objects already exist'; END IF;
END $guard$;
CREATE ROLE routineos_owner NOLOGIN NOINHERIT;
CREATE ROLE routineos_deploy NOLOGIN NOINHERIT CONNECTION LIMIT 1;
CREATE ROLE routineos_runtime NOLOGIN NOINHERIT CONNECTION LIMIT 4;
GRANT routineos_owner TO CURRENT_USER WITH INHERIT FALSE;
GRANT routineos_owner TO routineos_deploy WITH INHERIT FALSE;
GRANT USAGE, CREATE ON SCHEMA public TO routineos_owner;
GRANT USAGE ON SCHEMA public TO routineos_runtime;
CREATE SCHEMA routineos_private AUTHORIZATION routineos_owner;
SET LOCAL ROLE routineos_owner;
REVOKE ALL ON SCHEMA routineos_private FROM PUBLIC,anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES REVOKE ALL ON TABLES FROM PUBLIC,anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC,anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES REVOKE ALL ON SEQUENCES FROM PUBLIC,anon,authenticated,service_role;`,
  ];
  for (const { name } of tables) {
    assert.match(name, /^"[A-Za-z]+"$/);
    const cols =
      await rows(`SELECT quote_ident(attname)||' '||format_type(atttypid,atttypmod)
      || CASE WHEN attnotnull THEN ' NOT NULL' ELSE '' END
      || COALESCE(' DEFAULT '||pg_get_expr(adbin,adrelid),'') AS def
      FROM pg_attribute LEFT JOIN pg_attrdef ON adrelid=attrelid AND adnum=attnum
      WHERE attrelid='public.${name}'::regclass AND attnum>0 AND NOT attisdropped ORDER BY attnum`);
    sql.push(`CREATE TABLE public.${name} (\n  ${cols.map((r) => r.def).join(",\n  ")}\n);
ALTER TABLE public.${name} ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.${name} FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE${name === '"User"' ? "" : ", UPDATE"} ON public.${name} TO routineos_runtime;`);
  }
  await fixture.query("BEGIN; SET LOCAL search_path=pg_catalog");
  try {
    const constraints =
      await rows(`SELECT format('ALTER TABLE %s ADD CONSTRAINT %I %s;',conrelid::regclass,conname,pg_get_constraintdef(oid)) AS def,contype
      FROM pg_constraint WHERE connamespace='public'::regnamespace AND contype IN ('p','c','u','f')
      ORDER BY conrelid::regclass::text COLLATE "C", conname COLLATE "C"`);
    const indexes =
      await rows(`SELECT pg_get_indexdef(indexrelid)||';' AS def FROM pg_index JOIN pg_class ON oid=indrelid
      WHERE relnamespace='public'::regnamespace AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conindid=indexrelid AND contype IN ('p','u')) ORDER BY indexrelid::regclass::text COLLATE "C"`);
    const policies =
      await rows(`SELECT format('CREATE POLICY %I ON public.%I FOR %s TO routineos_runtime%s%s;',policyname,tablename,cmd,
      COALESCE(' USING ('||qual||')',''),COALESCE(' WITH CHECK ('||with_check||')','')) AS def
      FROM pg_policies WHERE schemaname='public' ORDER BY tablename COLLATE "C",policyname COLLATE "C"`);
    const functions =
      await rows(`SELECT proname,pg_get_functiondef(oid) AS def FROM pg_proc
      WHERE pronamespace='public'::regnamespace AND prorettype='trigger'::regtype ORDER BY proname COLLATE "C"`);
    const triggers =
      await rows(`SELECT pg_get_triggerdef(t.oid)||';' AS def FROM pg_trigger t JOIN pg_class c ON t.tgrelid=c.oid
      WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal ORDER BY c.relname COLLATE "C",t.tgname COLLATE "C"`);
    assert.equal(policies.length, 28);
    assert.equal(triggers.length, 37);
    for (const group of [
      constraints.filter((c) => c.contype !== "f"),
      indexes,
      constraints.filter((c) => c.contype === "f"),
      policies,
    ])
      sql.push(...group.map((r) => r.def));
    for (const f of functions) {
      assert.match(f.proname, /^[a-z_]+$/);
      sql.push(
        f.def
          .replace("FUNCTION public.", "FUNCTION routineos_private.")
          .trim() + ";",
        `ALTER FUNCTION routineos_private.${f.proname}() SET search_path=pg_catalog;`,
      );
    }
    sql.push(
      ...triggers.map((t) =>
        t.def.replace(
          "EXECUTE FUNCTION public.",
          "EXECUTE FUNCTION routineos_private.",
        ),
      ),
    );
  } finally {
    await fixture.query("ROLLBACK");
  }
  sql.push(`RESET ROLE;
DO $verify$
BEGIN
 IF (SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'
     AND relrowsecurity AND relowner='routineos_owner'::regrole)<>24
 OR (SELECT count(*) FROM pg_policies WHERE schemaname='public')<>28
 OR (SELECT count(*) FROM pg_indexes WHERE schemaname='public')<>57
 OR (SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace
     AND contype IN ('p','c','u','f') AND convalidated)<>57
 OR (SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
     WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal AND t.tgenabled='O')<>37
 OR EXISTS (SELECT FROM pg_roles WHERE rolname IN ('routineos_runtime','routineos_owner','routineos_deploy')
     AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolcanlogin OR rolinherit))
 OR has_schema_privilege('routineos_runtime','public','CREATE')
 OR pg_has_role('routineos_runtime','routineos_owner','MEMBER')
 OR EXISTS (SELECT FROM pg_class t CROSS JOIN pg_roles r WHERE t.relnamespace='public'::regnamespace AND t.relkind='r'
 AND r.rolname IN ('anon','authenticated','service_role')
 AND (has_table_privilege(r.oid,t.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
 OR has_any_column_privilege(r.oid,t.oid,'SELECT,INSERT,UPDATE,REFERENCES')))
 THEN RAISE EXCEPTION 'Staging permissions or catalog mismatch'; END IF;
END $verify$;`);
  const baseline = sql.join("\n").replaceAll("\r\n", "\n") + "\n";
  await fixture.query("CREATE DATABASE routineos_staging_test");
  const db = pg.getPgClient("routineos_staging_test", "127.0.0.1");
  await db.connect();
  try {
    const begin = `BEGIN; SET LOCAL routineos.bootstrap_target='${project}';\n`;
    await assert.rejects(db.query("BEGIN; " + baseline), /Wrong target/);
    await db.query("ROLLBACK");
    await assert.rejects(db.query(begin + baseline + "SELECT 1/0"), {
      code: "22012",
    });
    await db.query("ROLLBACK");
    await db.query(begin + baseline + "COMMIT");
    for (const role of ["anon", "authenticated", "service_role"]) {
      await db.query("BEGIN; SET LOCAL ROLE " + role);
      await assert.rejects(db.query('SELECT id FROM public."User" LIMIT 0'), {
        code: "42501",
      });
      await db.query("ROLLBACK");
    }
    await db.query(
      "BEGIN; SET LOCAL SESSION AUTHORIZATION routineos_deploy; SET LOCAL ROLE routineos_owner; CREATE TABLE public.ddl_probe (id integer); ROLLBACK",
    );
    await db.query("BEGIN; SET LOCAL SESSION AUTHORIZATION routineos_runtime");
    await assert.rejects(db.query("SET LOCAL ROLE routineos_owner"), {
      code: "42501",
    });
    await db.query("ROLLBACK");
    await assert.rejects(db.query(begin + baseline), /Wrong target/);
    await db.query("ROLLBACK");
    await db.query(
      readFileSync(
        new URL("../deploy/staging-verify.sql", import.meta.url),
        "utf8",
      ),
    );
    if (process.env.ROUTINEOS_GENERATE_STAGING === "1")
      writeFileSync(file, baseline);
    else
      assert.equal(
        readFileSync(file, "utf8").replaceAll("\r\n", "\n"),
        baseline,
      );
    console.log(
      "PASS clean staging baseline, failure rollback, refusal on reuse, synthetic isolation",
    );
  } finally {
    await db.end();
  }
}
