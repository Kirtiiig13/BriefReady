# Backup and recovery

Save the Phase 5 ZIP, original directory, browser profile and private configuration. Before each release record deployment IDs, production domains, Git commit, branch, schema and time in a private release record. Use an approved secret manager to back up values. The deployment notes contain variable names only.

## Local

Stop Vite and Uvicorn. For default SQLite use `upgrade.py` from a separate empty extraction. It validates the source revision and two configuration files, saves a source snapshot and SQLite backup and verifies the copy and foreign keys. Retain the originals. To revert, stop both new processes and launch the original from its folder in the same browser profile. Work since the copy stays in the new database. For a PostgreSQL-backed laptop use the distinct backup route in the Windows guide.

## Hosted PostgreSQL

Check backup features and expiration for the selected plan. For an authorised export use the external hostname, a time-limited allow-list for your IP and a matching or newer pg_dump client. Avoid passwords in connection strings on the command line. Use a protected folder outside the repository. The example is PowerShell 5.1. Supply individual values from the database Connect panel and type the password only at the interactive prompts.

```powershell
$bin = Read-Host "PostgreSQL bin folder"
$env:PGSSLMODE = "require"
$server = Read-Host "External database host only"
$port = Read-Host "Port"
$user = Read-Host "Database user"
$name = Read-Host "Source database name"
$dump = "$HOME\BriefReady-private-$(Get-Date -Format yyyyMMdd-HHmmss).dump"
& "$bin\pg_dump.exe" -h $server -p $port -U $user -W -Fc -f $dump $name
if ($LASTEXITCODE -ne 0) { throw "Backup failed" }
& "$bin\pg_restore.exe" --list $dump
if ($LASTEXITCODE -ne 0) { throw "Unreadable backup" }
```

Verify that the archive has the expected table data. A listing alone cannot prove restoration. Restore only your own trusted dump to a distinct empty authorised destination. Never target the source. Stop if creating a destination would incur an unapproved charge.

```powershell
$target = Read-Host "External host of the separate empty recovery database"
$targetPort = Read-Host "Recovery database port"
$targetUser = Read-Host "Recovery user"
$targetDb = Read-Host "Recovery database name"
if ($target -eq $server -and $targetDb -eq $name) { throw "Refusing source database" }
& "$bin\pg_restore.exe" -h $target -p $targetPort -U $targetUser -W --no-owner --no-privileges --exit-on-error --single-transaction -d $targetDb $dump
if ($LASTEXITCODE -ne 0) { throw "Recovery failed" }
& "$bin\psql.exe" -h $target -p $targetPort -U $targetUser -W -d $targetDb -c "SELECT version_num FROM alembic_version; SELECT count(*) FROM projects; SELECT count(*) FROM scope_versions;"
Remove-Item Env:PGSSLMODE -ErrorAction SilentlyContinue
```

Compare source and restored counts, version history, relationships, approval records and an authorised sample export. Close the temporary IP allow-list entry. Keep backups encrypted and out of Git. A restored copy can resurrect previously revoked links or sessions. Review and invalidate them as appropriate before any traffic switch.

## Release reversal

1. Freeze writes and new inference during investigation. Keep the old DB and a current backup. Capture sanitised error categories and commit IDs.
2. **Frontend** — In Vercel deployments choose the verified previous production build and use rollback if available. Otherwise redeploy the known-good commit. Check that its rewrite points at the intended API.
3. **Backend** — Use Render's previous successful deploy or redeploy a known-good production commit. Restore compatible settings privately. Do not expose a local-only Phase 5 server as a public fallback.
4. **Schema** — A code rollback leaves data untouched. Phase 5 and 6 both use 0004. For incompatible later schemas review a forward fix or a separately restored database. Never automatically downgrade, truncate or stamp.
5. **Recovery** — Only after approval, point the backend at the verified recovery database, redeploy and retest health, cookie isolation, approvals and history. Reconcile any newer changes before reopening writes.

A local PostgreSQL 16.2 custom dump was restored to a separate database and all public table row counts and the revision were checked. This does not establish that a managed backup or account restore works.

[pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html) · [pg_restore](https://www.postgresql.org/docs/current/app-pgrestore.html) · [Render rollback](https://render.com/docs/rollbacks) · [Vercel rollback](https://vercel.com/docs/instant-rollback)
