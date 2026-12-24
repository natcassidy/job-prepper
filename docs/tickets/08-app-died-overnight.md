# 8. Attendance died overnight

**Spoilers.** Id `app-died-overnight`. Session 11.

**Teaches:** what changed last night is a lead, not proof. Compare with a machine that didn't change.

**Caller:** Marcus. "Attendance is down. It was fine when I left. Didn't you do updates last night?"

**Chain:** Server is up (Power and network) → Updates finished (Patching) → The app starts (Service) → It can sign in (Service account) → It answers (App)

| Round | Cause | Deciding check |
|---|---|---|
| Guided | Last night's update broke the app | It crashes at start, from the first restart after the update. The test server, not yet updated, is fine |
| With hints | The update is only half finished. Windows is waiting for a second restart | A restart is pending, and the app is waiting on something that needs it |
| On your own | The app's own account had its password expire the same night | The log says sign-in failed. The test server, *not* updated, is down too |

**Why it works:** the caller blames the update every time, and is right only once. In the third round the test server settles it.

**Tempting wrong answers:** uninstalling everything. Turning updates off for good.

**Fixes:** remove that one update, hold it back, and tell the app's supplier. Agree a time and restart. Give the account a new password in both places, or move to an account whose password Windows manages.

**Prevention:** update the test server first and wait a day. Keep a list of service accounts and when their passwords expire.

## Checked

- `wusa /uninstall` doesn't work on current cumulative updates, because they're packaged with a servicing update that can't be removed. Use `DISM /Online /Get-Packages`, then `/Remove-Package`. Most guides still give the old command. Let the learner try it and see the failure. [Microsoft community, quoting the release notes](https://techcommunity.microsoft.com/discussions/windowsserver/why-no-longer-using-wusa-to-uninstall-windows-updates/4023020)
- `Get-HotFix` doesn't sort by date. [Microsoft community](https://techcommunity.microsoft.com/blog/windows-itpro-blog/uninstalling-windows-updates-on-managed-devices-using-intune/3778267)

## Check before building

- What `wusa` shows when it refuses, on Windows Server 2025
- Event numbers and wording for a service that crashes at start, and one whose account can't sign in
- How to show that a restart is pending
- That the invented KB number doesn't exist
