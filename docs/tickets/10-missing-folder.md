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

**Restoring takes two moves.** Out of the copy into a folder nobody else sees, and then into place. The second one *copies*, because a folder that's moved can keep the permissions of the place it came from. Somebody who types `Move-Item` still gets there, with a note.

**Telling Priya is part of the fix.** In the third round, if she opens the folder before anyone has said how old it is, she finds that out by herself, and the ticket won't close.

**Terms introduced:** how much work you can afford to lose (RPO), and how long you can manage without it (RTO).

## Checked

- Windows takes a snapshot at 7:00 and at noon on weekdays unless it's told otherwise, keeps 64 at most, and removes the oldest first. [Volume Shadow Copy Service](https://learn.microsoft.com/en-us/windows-server/storage/file-server/volume-shadow-copy-service)
- Searching with `Get-ChildItem -Recurse -Directory -Filter`, and what it prints
- A file server can hide a folder from people who may not open it. [Access-based enumeration](https://learn.microsoft.com/en-us/windows-server/storage/dfs-namespaces/enable-access-based-enumeration-on-a-namespace)

- Permissions are worked out when a folder is created, not when it's moved. [File security and access rights](https://learn.microsoft.com/en-us/windows/win32/fileio/file-security-and-access-rights). Another page of Microsoft's says that moves have inherited since Vista, so the ticket says “can keep”

## Not confirmed

- That a file deleted over the network skips the Recycle Bin on the laptop. Several makers of recovery software say so, and one answer on Microsoft's forum disagrees. No page of Microsoft's that opened settles it, so no round depends on it
- That Previous Versions opens for a folder on this computer by way of `\\localhost\C$`, which the lab uses
- Nobody has run the lab on a real server

## How it plays

- A blind playtester finished all three rounds and named every cause.
- In the third round they restored the folder and closed the ticket without a word to Priya. That's why telling her is now a fix of its own.
- One of the fixes used to name the place where the folder was. It doesn't any more.
