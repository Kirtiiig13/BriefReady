# Step 3 · Render Postgres

1. Sign into [Render](https://dashboard.render.com/) yourself. Select the intended workspace. Open **New → Postgres** or [create database](https://dashboard.render.com/new/database).
2. Enter an unused name such as `briefready-db`. The database and user names can be automatically assigned. Prefer PostgreSQL 17 if available. The local verification covered versions 16 and 17. Choose Singapore if offered, then use the same region for the API.
3. Review the plan, expiration and storage. A Free instance may be suitable for a short preview. If unavailable or any amount is payable, stop for approval. Avoid extra storage, replicas, HA and paid options unless authorised. Select **Create Database** only after this check.
4. Wait for **Available**. From the database **Connect** menu, copy the **Internal Database URL** directly to Render's backend `DATABASE_URL` field in step 4. Do not send it in chat or save it in Git. Review external access controls and restrict external IPs to none where available and appropriate. Allow only a trusted source temporarily for a remote backup if needed.
5. Use an external URL only from outside Render's private network, for example an approved workstation taking a backup. Require TLS. Keep database and service within the same workspace and region to use private connectivity. The application requests TLS, defaulting to `sslmode=require` even on the internal connection. Internal certificates can be self-signed. For an external database use verified TLS with a suitable CA when supported. Never downgrade encryption to work around a misconfigured host.

Expect **Available**, the correct region and a private connection option. Share only status, region, PostgreSQL major version and plan. A health request after step 4 confirms whether the application actually reaches the database and reads the expected schema.

## How the application uses the database

SQLAlchemy normalises `postgres://` and `postgresql://` to `postgresql+psycopg://` for psycopg 3. Paste the provider URL as issued. Do not manually decode reserved password characters. The production validator requires host, user, password and database. The pool pre-checks connections, recycles after 900 s, waits up to 3 s for a free connection and uses a 4 s connect timeout. Defaults allow four pooled plus two overflow connections per process. Leave capacity for migration, replacement instances and backups. An error ends that request's session.

Alembic owns all tables. The expected chain is 0001 → 0002 → 0003 → 0004. PostgreSQL upgrades take a transaction-level advisory lock. A competing upgrade exits so you can retry after the first finishes. Do not run the test suite against the production database. Never use `stamp` to hide a failed migration. Run the following only in a configured backend release environment or against an isolated test copy.

```sh
python -m alembic heads
python -m alembic current
python -m alembic upgrade head
python -m alembic current
python -m alembic check
```

The release command already upgrades before serving. No second manual migration is needed. Expect 0004 and no pending operations after upgrade. Use [backup and rollback](backup-and-rollback.md) for any recovery.

## Keep private work separate

Start with an empty hosted database. The sample runs entirely in the frontend. The Phase 5 SQLite upgrade copies to another local SQLite database only. Export PDF and Markdown for authorised document sharing. They cannot reconstruct relational history. A full SQLite-to-hosted import is outside this release. A copied anonymous workspace would still depend on the old cookie, which belongs to another host. Never transfer raw cookies or manufacture approvals. If selected projects must be moved later, require owner verification, an isolated staging restore, consistent ID mapping, idempotent duplicate checks, source and version integrity checks, independent approval provenance and fresh review credentials before making any production changes.

[Render database and connection documentation](https://render.com/docs/postgresql-creating-connecting) · [SQLAlchemy PostgreSQL driver](https://docs.sqlalchemy.org/en/20/dialects/postgresql.html#module-sqlalchemy.dialects.postgresql.psycopg) · [Alembic tutorial](https://alembic.sqlalchemy.org/en/latest/tutorial.html)
