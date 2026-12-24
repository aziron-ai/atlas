# Upgrade and recovery

Update Atlas, check your index and get your assistant working again.

**Keep your existing index.** A routine upgrade does not require a full rebuild. Leave `.atlas` in place. If your results are current and the checks pass, you are done.

## Upgrade Atlas

### Check your installation

Run these commands from the checkout you use with Atlas. Save the current version, install channel and database location so you can return to them.

```sh
atlas version
atlas update status
atlas --read-only status --schema
```

Look for the expected repository and a saved snapshot. If an older version lacks a command, use the original installer and record the version and index location manually. For a shared service, ask the owner to manage the upgrade and backup.

### Protect your work

Finish active indexing. Close connected assistants and stop any Atlas service writing to this index. Back up the entire `.atlas` folder, your user settings in `~/.atlas`, and the client configuration you customized. Keep the previous installer or verified archive.

For a default local index on macOS or Linux, run this from the repository root. It creates a private copy outside the checkout. Check that the printed folder contains the complete copy before continuing.

```sh
backup=$(mktemp -d "$HOME/atlas-backup.XXXXXXXX") &&
cp -Rp .atlas "$backup/" &&
test -s "$backup/.atlas/atlas.db" &&
printf 'Backup saved in %s\n' "$backup"
```

On Windows, use File Explorer to copy the same folders to a private backup location. For a custom database, back up the actual store and associated files. If you cannot verify your backup or disk space is low, stop here.

### Update through your original channel

Choose the installation method reported above. Run only the commands for that method.

#### Atlas updater

For supported installs on 0.1.58 or later, review the proposed update and confirm it. This can run your package manager. If you use Homebrew, read the privacy note under Homebrew first.

```sh
atlas update apply
```

#### npm

For a global install, upgrade through npm. For a project dependency, update it in that project and use its local Atlas command for every check.

```sh
npm install -g @aziron/atlas@latest
```

#### Python (pip or pipx)

Activate the environment you used for installation. `atlas update status` may show `unknown-managed`. Confirm the package with `python -m pip show aziron-atlas` and upgrade in the same environment.

```sh
python -m pip install --upgrade aziron-atlas
python -m aziron_atlas --version
atlas --version
```

If you used pipx, run `pipx upgrade aziron-atlas` and check `atlas --version`. Reconnect assistants after updating. If the versions differ, check the executable path before touching the index.

#### Homebrew

Homebrew can drop settings that disable install analytics. To avoid the install event, use a verified archive instead. If Homebrew asks for trust, [review the cask](https://github.com/aziron-ai/homebrew-atlas/blob/main/Casks/atlas.rb) before approving it.

```sh
brew update
brew upgrade --cask aziron-ai/atlas/atlas
```

#### Archive

Download the [release archive](https://github.com/aziron-ai/atlas/releases/latest) for your operating system and processor, plus `checksums.txt` from the same release. Compare the file hash using `shasum -a 256 FILE` on macOS, `sha256sum FILE` on Linux or `Get-FileHash FILE -Algorithm SHA256` in PowerShell.

If the hashes differ, stop. Extract the verified archive into a new directory. Run the new executable by its full path to check the version before switching paths. Keep the previous copy for rollback.

### Verify the result

Open a new terminal in the same checkout. Confirm the expected version, the same project and a healthy index. If a check fails, use the index guide below before opening your assistant.

```sh
atlas version
atlas --read-only doctor --verify
atlas --read-only status --schema
```

Replace `FindInvoice` with a function you recognize. Run the query twice in separate invocations. Check that the file and definition match the code you have open.

```sh
atlas --read-only code-query --query 'symbols | where name in ("FindInvoice") | select name, definition | limit 5' --json
```

### Reconnect your assistant

Preview any integration changes with `atlas bootstrap --dry-run`. If the client still points to the old Atlas or needs updated instructions, run `atlas bootstrap --review` and review the changes.

Reconnect Atlas or fully quit and reopen the client. In Codex, review pending hooks with `/hooks`. In Claude Desktop, review Atlas tool permissions. In Claude Code, check `/mcp`. Ask the assistant for the same function and compare the file and definition with your terminal result.

## What to do with your index

Use the least disruptive action that fits the result. For a custom database, use the same database selection for every check and repair.

### Healthy and current

**Keep it.** When the project, snapshot and known definition all match, no indexing command is needed.

### New checkout or missing index

**Check the root first.** Confirm the repository, worktree and database. A wrong folder can make a healthy index appear to be missing. For a new project or a confirmed missing index, run `atlas index .` from the intended checkout.

### Recently changed files

**Refresh the checkout.** Save edits, run `atlas index .` and repeat the known-function check. Reconnect the client if its answer still differs.

### A migration is requested

**Back up before migrating.** Stop writers and verify the backup. Only when Atlas asks for a storage upgrade, run `atlas migrate` for the affected store. Repeat the health checks before considering a rebuild.

### Incompatible index or failed refresh

**Rebuild only the affected checkout.** Check free space and the backup first. If Atlas requests a rebuild or a normal refresh still fails, run `atlas index . --reindex`. Allow time for large projects. Verify the saved index in a new terminal.

### Unreadable or damaged data

**Stop writes.** Keep a separate copy of the affected files. Avoid repeated migrations and rebuilds. Follow recovery below or contact the owner of the shared store.

## Troubleshoot by symptom

Open the symptom closest to what you see. Check the result after each change.

### The old version still runs

Another installation may appear first on your path. Use `type -a atlas` on macOS or Linux, or `Get-Command atlas -All` in PowerShell. Check the executable in your assistant settings and any `ATLAS_BINARY` override. Run the expected executable by its full path, correct the path if needed and reopen your terminal.

### The download fails or the checksum differs

If a direct 0.1.60 or 0.1.61 install reports `has no artifact` for 0.1.62, run `atlas update connection` to check the source. With `aziron-ai/atlas` on GitHub, the updater looks for a standalone executable. The [0.1.62 release](https://github.com/aziron-ai/atlas/releases/tag/v0.1.62) provides compressed archives. Follow the Archive steps above, keep the old binary for rollback, then verify the new version and reopen the same project. This download error does not require reindexing.

Check your connection, available space and the selected platform. For npm, compare `npm view @aziron/atlas version` with the release. A new package can take a few minutes to appear. Retry through the original channel. Never bypass a checksum failure. Keep using your verified version until the download checks out.

### Atlas cannot find the project or asks for a workspace

Open the specific checkout you want to search. Use `git rev-parse --show-toplevel` to confirm the root. Set the assistant’s `workspace` to that exact path. For a linked worktree, use the worktree you are editing. If several choices appear, choose the matching path and retry once.

### A definition is stale or a search returns no results

A saved edit can take time to appear. If you edit a linked worktree, verify the second saved change as well as the first. Check that the result points to that worktree. Confirm the current file and compare a text search with the symbol result. Replace `FindInvoice` with your own name.

```sh
atlas code-query --query 'text literal "FindInvoice" | limit 5' --json
```

Check the checkout and refresh it once. Reconnect Atlas and verify again. If coverage is partial, zero results do not prove the text is absent. If results still disagree, check the file directly and report the mismatch.

### Indexing stopped, ran out of space or is still running

Check whether indexing is still active before retrying. Do not start a second run against the same store. Make room on the data and temporary volumes without deleting the index. After a failed run has stopped, retry with fewer workers.

```sh
atlas index . --workers 2
```

Wait for completion. Check the saved result in a new terminal. If no snapshot appears, keep the error and the backup for recovery.

### The database is locked or a health check fails

Close other clients and writers. Check free space and your permission to access the selected folder. Do not delete lock files. For a local index, run `atlas --read-only doctor --deep`. If Atlas reports damage or cannot open the data, stop and use your backup.

### Your assistant still launches a copy you removed

Removing the Homebrew, npm or Python package does not change your assistant settings. After switching install methods, point your assistants at the new copy and restart them. List only the assistants you use.

```sh
atlas install skill --agent claude,claude-desktop,cursor,gemini,codex,copilot-user --command "$(command -v atlas)"
```

For Codex, also run `atlas install policy --agent codex --command "$(command -v atlas)"` and review the hooks.

### Atlas is missing, disconnected or asking for permission

Check that the terminal query works. Preview the registration with `atlas bootstrap --dry-run`. If the path is outdated, run `atlas bootstrap --review`, then reconnect the client. Review new permissions in that client. If the terminal works, rebuilding the index will not repair a disconnected client.

## Recover or roll back

### Preserve both copies

Stop Atlas and connected clients. Move the affected local index to a separate private folder so you can investigate it later. Keep your original backup untouched. If the update failed before changing the data, check the original version first.

### Restore the matching version

Use your previous verified installer or [release archive](https://github.com/aziron-ai/atlas/releases). For a global npm install, pin the version you recorded. For example, use `npm install -g @aziron/atlas@0.1.61` only if 0.1.61 was your working version. Homebrew reinstall normally selects the current release.

For pip, check that your previous version has a compatible wheel in the [PyPI release history](https://pypi.org/project/aziron-atlas/#history). Replace `VERSION` with the recorded version in `python -m pip install "aziron-atlas==VERSION"`. If you switched from a different installation method, restore that original installation instead.

If you have a backup, copy the complete pre-upgrade `.atlas` folder back into its original location. Never merge old and new index files or open upgraded data with an older binary. Restore only the client settings you changed.

### Check before resuming

Use the restored executable to repeat the read-only checks and known-function query. Confirm the intended checkout and reconnect one client first. Check the update policy with `atlas update status` before resuming automatic upgrades.

Without a usable backup, keep the affected files separate. For a source-only project, create a fresh index from the checkout in an empty location. Rebuilding cannot recover local history, settings or other saved data. Ask the service owner for help with shared stores.

### Still blocked

[Report a problem](https://github.com/aziron-ai/atlas/issues) with the old and new versions, operating system, install channel, failed step, exact error and whether the checkout is linked. Remove private paths, repository names, source, tokens and personal data. Keep logs, configuration and backups private.

## Release history

### 0.1.62

With a local Atlas service running, `atlas index .` or another relative path could index the folder where the service was started. Atlas now uses the folder you run the command from. If you indexed that way before, run `atlas index .` from the intended checkout and confirm the project with `atlas status`. Atlas also stops an update if its release source changes before installation. [Release notes](https://github.com/aziron-ai/atlas/releases/tag/v0.1.62)

### 0.1.61

Repeated searches in large projects could be slow, and an assistant could cite a definition when you asked for a specific call. Atlas now groups matching lines by file and improves searches in edited worktrees. Reconnect the assistant and check the exact text in the file you changed. Keep the existing index if the checks pass. [Release notes](https://github.com/aziron-ai/atlas/releases/tag/v0.1.61)

### 0.1.60

Old setup instructions and ambiguous project folders could cause searches to fail. Atlas now refreshes recognized Claude and Codex instructions together, asks for the right project when needed and accepts more search requests. [Release notes](https://github.com/aziron-ai/atlas/releases/tag/v0.1.60)

### 0.1.59

Some C++ projects could stop indexing when type names referred back to each other. Atlas now handles those loops and reduces memory pressure when saving large indexes. [Release notes](https://github.com/aziron-ai/atlas/releases/tag/v0.1.59)

### 0.1.58

Supported Homebrew and global npm installs gained `atlas update apply`. You can request an upgrade even when background updates are off. [Release notes](https://github.com/aziron-ai/atlas/releases/tag/v0.1.58)

### 0.1.57

The npm installer improved download compatibility on managed networks and fixed launcher permissions. [Release notes](https://github.com/aziron-ai/atlas/releases/tag/v0.1.57)

## Uninstall safely

Preview what Atlas manages, then remove those integrations only if you intend to uninstall. Keep your data and backups.

```sh
atlas uninstall --dry-run
```

After review, run `atlas uninstall`. Remove the package using `npm uninstall -g @aziron/atlas`, `brew uninstall --cask aziron-ai/atlas/atlas`, `python -m pip uninstall aziron-atlas` or `pipx uninstall aziron-atlas` as appropriate. For a direct download, remove only that executable. Reopen the terminal and check for other copies. Avoid purge options during recovery.
