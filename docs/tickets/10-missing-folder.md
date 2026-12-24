# 10. Our course folder is gone

**Spoilers.** Id `missing-folder`. Session 11.

**Teaches:** before restoring anything, ask how old the copy is and what will be missing from it. Then say so.

**Caller:** Priya. "The whole course folder has disappeared from the shared drive. We teach from it tomorrow."

**Chain:** It's really gone (Search) → A recent snapshot has it (Previous Versions) → A backup has it (Backup) → It's put back safely (Restore) → People can open it (Permissions)

| Round | Cause | Deciding check |
|---|---|---|
| Guided | Deleted this morning | This morning's snapshot has it |
| With hints | Not deleted. Someone dragged it into the folder next door | A search finds it |
| On your own | Deleted last week. Snapshots have rolled over, and the backup has been failing for nine days | The backup list stops nine days ago |

**Why it works:** the third round has no perfect answer. The skill is restoring what exists and telling Priya plainly what's missing.

**Tempting wrong answers:** restoring the whole drive over everyone's work from today. Restoring in the second round, which leaves two versions. Saying "it's all back" in the third.

**Fixes:** restore to a separate place, look inside, then move it in. Move the folder back. Restore the nine-day-old copy, list what changed since from email and laptops, and fix the backup job.

**Prevention:** an alert when a backup fails. A practice restore every term, because a backup nobody has restored isn't proven.

**Terms to introduce:** how much work you can afford to lose (RPO), and how long you can afford to be without it (RTO).

## Checked

- Previous Versions needs snapshots turned on at the file server. They're read-only, and old ones are removed over time. [Microsoft](https://learn.microsoft.com/en-us/previous-versions/orphan-topics/ws.10/dd145381(v=ws.10)?redirectedfrom=MSDN)
- Files deleted from a network folder don't go to the Recycle Bin. [Atera](https://www.atera.com/blog/how-to-recover-deleted-files-windows-11/)
- Windows Server Backup restores through its Recovery Wizard or `wbadmin start recovery`. [Microsoft](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2008-R2-and-2008/dd364911(v=ws.10))

## Check before building

- `wbadmin get versions` output, and how to restore to a different folder
- What happens to permissions when a folder is moved rather than copied
- How a run of failed backups appears in the logs
