# 9. Nobody can upload anything

**Spoilers.** Id `uploads-fail`. Session 11.

**Teaches:** "not enough space" can mean the drive, a limit someone set, or something filling the drive every night.

**Caller:** Dana. "Students can't hand in their assignments. It says there isn't enough space."

**Chain:** The file reaches the server (Upload) → It's under the size limit (Site setting) → The folder has room (Quota) → The drive has room (Storage) → The site may write there (Permissions)

| Round | Cause | Affected | Deciding check |
|---|---|---|---|
| Guided | Years of web server logs filled the drive | Every course | 0 GB free, and the log folder is the biggest thing on it |
| With hints | One course reached its folder limit | One course | 212 GB free, but that folder is at 100% of its quota |
| On your own | The nightly backup is writing to this drive because its usual storage went offline | Every course, worse each day | Large new files dated each night, and the storage doesn't answer |

**Tempting wrong answers:** deleting the biggest thing you can find. In the third round, deleting the backups and leaving the job as it is. It fills up again tomorrow, and those may be the only recent copies.

**Fixes:** move old logs somewhere else, then set a clean-up. Raise the limit with the owner's agreement. Bring the storage back, point the job at it, confirm a good backup exists there, and only then remove the misplaced files.

**Prevention:** an alert at 80% full. An alert when a backup lands in the wrong place or doesn't run.

**Link:** the third round leads naturally into ticket 10.

## Checked

Nothing yet beyond general knowledge. Check all of it.

## Check before building

- Where IIS keeps logs by default, and how they're cleaned up
- How Windows reports a full folder quota to an app, and whether it really looks like a full disk. The With hints round depends on this
- `Get-Volume`, `Get-PSDrive` and quota commands: exact output
- A sound way to find the biggest folders that fits the console
