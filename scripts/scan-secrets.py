"""Scan the Git index without printing contents. Run before committing and in CI."""
import re
import subprocess
import sys
from pathlib import PurePosixPath

rules = [
    rb"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
    rb"(?:sk-[a-zA-Z0-9_-]{32,}|AIza[\w-]{35}|github_pat_[\w]{28,}|gh[pousr]_[a-zA-Z0-9]{25,}|AKIA[A-Z0-9]{16})",
    rb"postgres(?:ql)?://[^:/\s]+:[^@/\s]{8,}@(?!127\.0\.0\.1|localhost)",
    rb"eyJ[\w-]{20,}\.[\w-]{15,}\.[\w-]{15,}",
    rb"(?i)\b(?:JWT_SECRET|ROUTINEOS_COMPUTE_TOKEN|OPENAI_API_KEY|GEMINI_API_KEY|SUPABASE_SERVICE_ROLE_KEY|password)\b[\"']?[ \t]*[:=][ \t]*[\"']?[a-zA-Z0-9_+/=-]{20,}(?:[\"'\s,;]|$)",
]
blocked = {".db", ".xlsx", ".xls", ".xlsm", ".pem", ".key", ".pfx", ".dump", ".backup", ".zip", ".sqlite", ".csv", ".aes", ".dpapi"}
entries = subprocess.check_output(["git", "ls-files", "-s", "-z"]).split(b"\0")
files = {}
for entry in filter(None, entries):
    metadata, name = entry.split(b"\t", 1)
    mode, oid, stage = metadata.split()
    if stage != b"0" or not mode.startswith(b"100"):
        sys.exit("Review non-regular or unmerged file")
    files.setdefault(oid, []).append(PurePosixPath(name.decode("utf8")))
data = subprocess.check_output(["git", "cat-file", "--batch"],input=b"\n".join(files)+b"\n")
index = failures = 0
for oid, names in files.items():
    end = data.index(b"\n", index)
    actual, kind, size = data[index:end].split()
    if actual != oid or kind != b"blob":
        sys.exit("Unexpected Git object")
    body = data[end+1:end+1+int(size)]
    index = end+2+int(size)
    matched = any(re.search(rule, body) for rule in rules)
    for name in names:
        denied = (name.name.startswith(".env") or name.suffix.lower() in blocked or
                  set(name.parts).intersection({"backups","private","scratch","node_modules",".next"}))
        if matched or (denied and str(name) != "intelligence-service/tests/synthetic.csv"):
            print("Review staged content:", name)
            failures += 1
if failures:
    sys.exit(1)
print("Index scan passed for", sum(map(len,files.values())), "files")
