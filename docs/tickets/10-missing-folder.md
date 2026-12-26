# 10. Our course folder is gone

**Spoilers.** Id `missing-folder`. Session 11. Built.

**Teaches:** before restoring anything, ask how old the copy is and what will be missing from it. Then say so.

**Caller:** Priya. "Good morning. I can't find the First Aid folder on the shared drive. I teach from it on Monday."

**Chain:** The shared drive opens (Shared folder) → The folder is somewhere on it (Search) → It's where it belongs (Path) → There's a copy to go back to (Snapshots and backup) → She's allowed to open it (Permissions)

| Round | Cause | Deciding check |
|---|---|---|
| Guided | Deleted this morning | A search finds nothing, and the snapshot from seven has it |
| With hints | Not deleted. Someone dragged it into Fire Safety | A search finds it there |
| On your own | Deleted last week. No snapshot goes back that far, and the backup of this server was switched off nine days ago | No snapshot has it, and the newest backup is nine days old |

**Why it works:** the third round has no perfect answer. The skill is restoring what there is, and telling Priya plainly what's missing. She e-mailed the missing part to Dana, and says so if she's asked.

**Tempting wrong answers:** putting the whole drive back over everyone's work from today. Restoring in the second round, which leaves two versions. Saying "it's all back" in the third.

**Terms introduced:** how much work you can afford to lose (RPO), and how long you can manage without it (RTO).

## Checked

- Windows takes a snapshot at 7:00 and at noon on weekdays unless it's told otherwise, keeps 64 at most, and removes the oldest first. [Volume Shadow Copy Service](https://learn.microsoft.com/en-us/windows-server/storage/file-server/volume-shadow-copy-service)
- Searching with `Get-ChildItem -Recurse -Directory -Filter`, and what it prints
- A file server can hide a folder from people who may not open it. [Access-based enumeration](https://learn.microsoft.com/en-us/windows-server/storage/dfs-namespaces/enable-access-based-enumeration-on-a-namespace)

## Not confirmed

- That a file deleted over the network skips the Recycle Bin on the laptop. Several makers of recovery software say so, and one answer on Microsoft's forum disagrees. No page of Microsoft's that opened settles it, so no round depends on it
- Nobody has run the lab on a real server
