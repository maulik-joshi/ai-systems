# SQLite backup and recovery

The app must be stopped before copying or restoring its database. The default database is `accountable.db` in the workspace; when `ACCOUNTABLE_DB` is set, use that exact path instead.

## Before an upgrade

Make a copy of the database before starting the app with a version that includes migrations. Keep the backup outside any location used by `npm run seed`.

PowerShell:

```powershell
$database = "C:\path\to\accountable.db"
Copy-Item -LiteralPath $database -Destination "$database.pre-upgrade.bak"
```

macOS or Linux:

```sh
database="/path/to/accountable.db"
cp -p "$database" "$database.pre-upgrade.bak"
```

## If startup reports a migration failure

Do not run `npm run seed` or retry startup against the failed database. Preserve the failed file for diagnosis, then restore the backup while the app remains stopped.

PowerShell:

```powershell
Copy-Item -LiteralPath $database -Destination "$database.failed"
Copy-Item -LiteralPath "$database.pre-upgrade.bak" -Destination $database
```

macOS or Linux:

```sh
cp -p "$database" "$database.failed"
cp -p "$database.pre-upgrade.bak" "$database"
```

Start the app again and confirm the preserved records are present. The backup can be checked before use with `uv run python -c "import sqlite3,sys; print(sqlite3.connect(sys.argv[1]).execute('PRAGMA integrity_check').fetchone()[0])" "$database"`; the expected result is `ok`. Keep both the failed file and backup until recovery is confirmed.

This procedure is documented and exercised with isolated SQLite files on Windows. Recovery on macOS and Linux, and restoration from SQLite WAL sidecar files, have not been independently verified.
