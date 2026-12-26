# 8. Attendance died overnight

**Spoilers.** Id `app-died-overnight`. Session 11. Built.

**Teaches:** what changed last night is a lead, not proof. Compare with a machine that didn't change.

**Caller:** Marcus. "Attendance is down. It was fine when I left. Didn't you do updates last night?"

**Chain:** The server is on (Power and network) → Its updates are finished (Patching) → The app can sign in (Service account) → The app starts (Service) → It answers (App)

Signing in comes before starting, because Windows signs a service in before it runs it.

| Round | Cause | Deciding check |
|---|---|---|
| Guided | Last night's update makes the app crash as it starts | It has crashed at every start since the update. The test server, not yet updated, is fine |
| With hints | A second update went in after the restart, and is only partly in. At four the app saw that a restart was pending, and closed itself | The app's own line in the log, and `RebootPending` |
| On your own | The password of the app's own account expired the same night | The System log says why Windows wouldn't sign it in. The test server, *not* updated, is down too |

**Why it works:** the caller blames the update every time, and is right only once. The test server settles it.

All three rounds are on the same morning, Wednesday 9 December 2026, because the fixes name one update. Both servers restart the app at four every morning, which is why an expired password doesn't show until then.

**Tempting wrong answers:** starting the app again. Taking off a year of updates. Turning updates off for good.

**A restart can be done again.** Someone who restarts before taking the update off has to do it once more, and the app says so.

## Checked

Against Microsoft's documentation source on GitHub, except where it says otherwise.

- What a crash looks like in the Application log, and that it doesn't say why. [Service crashing behaviour](https://learn.microsoft.com/en-us/troubleshoot/windows-server/performance/troubleshoot-application-service-crashing-behavior)
- Event 7038, and that an expired password causes it. [Service start operations](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2008-r2-and-2008/cc756341(v=ws.10)), as quoted by a search
- `wusa /uninstall` can't take off a monthly update, and `DISM /Remove-Package` can. Every update's release notes say so. [KB5064489](https://support.microsoft.com/en-us/topic/6d701323-0247-482a-98ae-6b23032fa45f), as quoted by a search
- `RebootPending` exists only while a restart is needed. [Scripting blog](https://devblogs.microsoft.com/scripting/determine-pending-reboot-statuspowershell-style-part-1/)
- `Get-HotFix` doesn't sort by date

## Not confirmed

- What `wusa` shows when it refuses. The console says that it doesn't know
- The columns of DISM's list, except from people's own print-outs
- That two of the three invented updates, KB5990118 and KB5989904, aren't real. A search for KB5990117 found nothing
- Nobody has run the lab on a real server
