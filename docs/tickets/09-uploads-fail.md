# 9. My students can't hand in their work

**Spoilers.** Id `uploads-fail`. Session 11. Built.

The first title was "Nobody can upload anything". It isn't true in every round, and it would have settled the first question.

**Teaches:** "not enough space" can mean the drive, a limit someone set, or something that fills the drive every night.

**Caller:** Dana. "My students can't hand in their work. It says there isn't enough space."

**Chain:** The file reaches the server (Upload) → It isn't too big for the site (Upload limit) → The course's folder has room (Quota) → The drive has room (Storage) → The site may write there (Permissions)

| Round | Cause | Affected | Deciding check |
|---|---|---|---|
| Guided | Years of web server logs filled the drive | Every course | 0 GB free, and the logs are two thirds of it |
| With hints | One course reached the limit on its folder | One course | Another course can still save, and the limit's window shows 20 GB of 20 |
| On your own | The nightly backup has been kept on this drive since its own storage was switched off | Every course | The biggest folder is backups dated this week, and `nas01` doesn't answer |

**Tempting wrong answers:** deleting the biggest thing there is. In the third round those are the only recent copies, and tomorrow night it fills up again.

**The careful order** is in every fix: copy, check, then remove. `robocopy /MOV` and `/MOVE` do it in one go.

**Last night's backup is only a piece of one.** It stopped when the drive filled up. The log says so, and it's a note of its own, because the playtester missed it.

**The backup** is a script that copies to dated folders on `nas01`, and not Windows Server Backup, because its print-out couldn't be checked.

## Checked

- A program gets the same error for a full quota as for a full disk: 112, “There is not enough space on the disk.” The second round depends on it. [Disk quotas](https://learn.microsoft.com/en-us/windows/win32/fileio/user-level-administration-of-disk-quotas), and for a folder's limit, [one person's print-out](https://computingforgeeks.com/fsrm-quotas-file-screens)
- Where IIS keeps its logs, that it never clears them, and clearing them on a schedule. [Managing IIS log file storage](https://learn.microsoft.com/en-us/iis/manage/provisioning-and-managing-iis/managing-iis-log-file-storage)
- How `Get-PSDrive`, `Get-Volume` and `Get-ChildItem` lay out what they print
- The options of [`robocopy`](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/robocopy)

## Not confirmed

- What `robocopy` prints at the end. The console says that it prints a long report, and gives the count
- Nobody has run the lab on a real server

## How it plays

- A blind playtester finished all three rounds and named every cause, with no hints after the first.
- They deleted things on purpose, to see what happened. The app said there was no way back and then offered Undo. It now says that going back is something only the app can do.
- By the last round they were crossing causes off a list they'd seen twice. That's D48.
