import { verifyStagingTarget } from "../src/lib/staging-target";

try {
  verifyStagingTarget(process.env);
  console.log(
    "The configured runtime and direct database URLs match the staging project.",
  );
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Staging target check failed.",
  );
  process.exitCode = 1;
}
