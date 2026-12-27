import { readFileSync } from "node:fs";
import { validate } from "./config.mjs";
const read = (name) => readFileSync("/run/secrets/" + name, "utf8").trim();
const env = process.env;
env.DATABASE_URL = env.DIRECT_URL =
  "postgresql://routineos_local:" +
  encodeURIComponent(read("db_pass")) +
  "@127.0.0.1:5432/postgres";
env.JWT_SECRET = read("signing");
env.ROUTINEOS_COMPUTE_TOKEN = read("worker");
env.ROUTINEOS_COMPUTE_URL = "http://127.0.0.1:41840";
env.ROUTINEOS_SYNTHETIC_FIXTURE = "1";
validate(env);
