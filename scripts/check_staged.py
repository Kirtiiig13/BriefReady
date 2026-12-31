"""Check the Git index before a first push. Prints names only. No network calls."""

import re
import subprocess
import sys
from pathlib import PurePosixPath

EXAMPLES = {".env.example", ".env.production.example"}
GEN = {
    "node_modules",
    ".venv",
    "venv",
    ".git",
    "dist",
    "__pycache__",
    "test-results",
    "private",
    "backups",
}
SECRET = re.compile(
    rb"-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----|"
    rb"(?-i:gh[pousr]_|github_pat_|sk-[a-zA-Z0-9_-]{2,}|AIza)[a-zA-Z0-9_-]{24,}|"
    rb"(?i:br_workspace)=[A-Za-z0-9_-]{30,}|/review#[A-Za-z0-9_-]{25,}|"
    rb"^[ \t]*(?:AI_API_KEY|[A-Z_]*PASSWORD|SESSION_SECRET|VITE_\w*KEY)[ \t]*=[ \t]*(?!<|[\r\n]|$|SecretStr\(\"test-only\"\))[^\s<]{8,}|"
    rb"(?i:postgres(?:ql)?(?:\+psycopg)?://)[^\s/:]+:(?!CHANGE_ME|fixture@|<|[{]canary[}]@)[^@\s]{7,}@[a-zA-Z0-9]",
    re.MULTILINE | re.IGNORECASE,
)


def blocked(path):
    name = path.name.lower()
    return (
        bool(set(path.parts) & GEN)
        or (name.startswith(".env") and name not in EXAMPLES)
        or name.endswith(
            (
                ".db",
                ".log",
                ".zip",
                ".pfx",
                ".pem",
                ".key",
                ".dump",
                ".sql",
                ".har",
                ".pyc",
                ".bak",
                ".cookie",
                ".token",
                ".session",
            )
        )
        or ".sqlite" in name
        or ".db-" in name
    )


def main():
    raw = subprocess.check_output(["git", "ls-files", "--stage", "-z"])
    files = [entry for entry in raw.split(b"\0") if entry]
    if not files:
        raise SystemExit(
            "No staged or tracked files. Run from the repository root after git add."
        )
    bad = []
    for entry in files:
        meta, name = entry.split(b"\t", 1)
        mode, oid, stage = meta.split()
        path = PurePosixPath(name.decode("utf-8"))
        if (
            stage != b"0"
            or mode not in (b"100644", b"100755")
            or blocked(path)
            or SECRET.search(
                subprocess.check_output(["git", "cat-file", "blob", oid.decode()])
            )
        ):
            bad.append(path)
    if bad:
        for path in bad:
            print("Review before pushing:", path)
        return 1
    print(
        f"Checked {len(files)} files in the Git index. No matching secrets or private paths."
    )
    print(
        "Review staged changes manually too. This pattern check does not inspect history or image content."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
