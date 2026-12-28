-- Disposable PostgreSQL only. Stand-ins carry no Supabase service authority.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE ROLE routineos_owner NOLOGIN NOINHERIT;
CREATE ROLE routineos_deploy NOLOGIN NOINHERIT CONNECTION LIMIT 1;
CREATE ROLE routineos_runtime NOLOGIN NOINHERIT CONNECTION LIMIT 4;
GRANT routineos_owner TO routineos_deploy WITH INHERIT FALSE;
GRANT USAGE,CREATE ON SCHEMA public TO routineos_owner;
GRANT USAGE ON SCHEMA public TO routineos_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE routineos_owner REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC,anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE routineos_owner REVOKE ALL ON TABLES FROM PUBLIC,anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE routineos_owner REVOKE ALL ON SEQUENCES FROM PUBLIC,anon,authenticated,service_role;
