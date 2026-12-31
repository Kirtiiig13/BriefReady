> Historical release notes. Use [Phase 3 Windows setup](windows-setup.md) for the current installation.

# BriefReady 2.1 for an existing Phase 2 workspace

Use this procedure if the project already runs from your Windows home folder. For a new installation, use the [full Windows guide](windows-setup.md) and skip the updater.

## Install the update

1. Save any open work, then stop both Vite and Uvicorn with **Ctrl+C**. Answer **Y** if PowerShell asks to terminate a batch job. Leave the existing project directory in place.
2. Download the ZIP into Downloads. Open **a new PowerShell window** and run the command below. Use a new destination if an older update folder exists.

```powershell
Expand-Archive -LiteralPath "$HOME\Downloads\BriefReady-Phase2.1.zip" -DestinationPath "$HOME\BriefReady-Update"
```

A return to the prompt with no error is normal. The new directory contains the complete release, quick instructions and an updater.

3. Apply the update. Use the installed Python 3.11 launcher.

```powershell
py -3.11 "$HOME\BriefReady-Update\apply_update.py"
```

The updater shows the backup location and prints **BriefReady 2.1 installed** or **already installed**. Only continue on success. The default target is `$HOME\BriefReady-Phase2\BriefReady`. If the project is elsewhere, append `--target "D:\YourFolder\BriefReady"` with the actual location. Add `--check` for a dry run.

The updater checks the supplied source files and compares the installed files to the original 2.0 release and 2.1. It tolerates CRLF changes. Existing PostCSS configuration is kept. The update ignores environment files, dependencies, SQLite files and browser cookies. It never connects to a database or an AI provider. A local edit to a file being updated stops the installation before any writes. Compare the named files with the supplied source and merge intentional changes before proceeding. Keep the old working directory intact. Backups contain the replaced source only. Protect database backups separately.

4. Launch from your original project.

```powershell
Set-Location "$HOME\BriefReady-Phase2\BriefReady"
.\Start-BriefReady.cmd
```

The launcher may download existing dependencies and check the migration state. Keep both consoles open. Expected addresses are [the website](http://127.0.0.1:5173) and [API health](http://127.0.0.1:8000/api/v1/health). The bare API root may return 404. The website runs on port 5173.

## Update a saved brief

1. Use the same browser profile and hostname as before. Keep the existing workspace cookie. If projects are missing, first check the profile, exact hostname and database location.
2. Under **My Projects**, open the saved project without editing it. Choose **View analysis history** and the completed analysis for the current version.
3. Select **Project brief**. Choose the latest revision, then **Regenerate from evidence** or **Update brief** if answers have changed. Confirm with **Generate revision**.
4. If the newest draft was Revision 2, the result is Revision 3. The selector retains the earlier drafts and their manual edits. Regeneration uses recorded evidence and skips manual prose. It works locally without a new AI request. If a run is marked outdated, it stays read-only.
5. Expand **Evidence** under a generated section to read the source request or the original question and saved answer. Review the pending items before agreeing on scope. Save edits or export the latest revision.

## Changes and limits

| Area | Behaviour |
| --- | --- |
| Document text | A confirmed amount such as ₹80,000 appears under Budget. Values with caps, qualifiers, currency or ranges retain those constraints. Question wording stays in evidence and open questions. |
| Requirement classification | A confirmed statement can supply facts to several sections. Customer and admin workflows can be derived from explicit acceptance tests. |
| Responsibilities | Statements assigning assets, approvals or other inputs to a person or organisation are surfaced separately. |
| Dependencies | Integrations described in answers can appear in both functional scope and dependencies, even when the earlier extraction labelled the gap as an objective. |
| Pending information | Final rules due later, undefined test conditions and some incomplete compliance answers remain visible for review. No specific standard is assumed. |
| Interview quality | New analyses use shorter prompts and compare related decisions using wording, subject, dates, amounts, milestones and other qualifiers. A vague launch request plus a missing deadline can become one question. Distinct targets and binding dates can stay separate. |

The original interview is retained as evidence. Existing questions keep their IDs, answers and order. To see the new question generation, use a separate test project and approve a new analysis only if you want to contact the provider. That action can use provider credits. Regenerating a document alone does not create a new interview.

The local rules focus on English and common project terminology. They can miss paraphrases, split clauses imperfectly or classify unusual requests incorrectly. Verify against the sources. A brief edit does not establish client approval. A short answer such as “yes” may require a full, explicit decision. Stored interviews and exports can contain private data. Review before sharing.

## Recovery

The updater prints a source backup path next to your project. If you need to reverse an update, stop both servers first. Restore the backed-up source files to their corresponding project paths. The backup's `new-files.txt` lists additions for review. Keep your environment and data in place. The database schema remains at Alembic 0002 in both versions. Revisions created after the upgrade remain in the database.
