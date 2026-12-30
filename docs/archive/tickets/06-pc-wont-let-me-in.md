# 6. This classroom PC won't let me in

**Spoilers.** Id `pc-wont-let-me-in`. Session 10.

**Teaches:** find out exactly what's refusing, and compare with someone or somewhere it works.

**Caller:** Dana. "The teaching PC in Room 12 won't let me in." What the screen says comes out only if she's asked, and it's different each time.

**Chain:** Reach the network (Cable) → Find the domain (Domain controller) → Be trusted by it (Computer account) → Know who Dana is (User account) → Be allowed on this PC (Sign-in rules)

| Round | Cause | Early split | Deciding check |
|---|---|---|---|
| Guided | The PC lost its trust with the domain when it was restored from an old image | Nobody can sign in there, and Dana is fine elsewhere | `Test-ComputerSecureChannel` returns False |
| With hints | The PC is plugged into a socket that isn't wired up. People it remembers can still get in | Priya can sign in and Dana can't | The number on the socket, and the list of sockets |
| On your own | The PC is still filed with the exam PCs, whose policy lets in only administrators and exam candidates | Every instructor is refused, and the message isn't about a password | Allow log on locally on the PC, and `Get-ADComputer` |

**Why it works:** in the second round, "it works for Priya" makes everyone suspect Dana's account. Windows remembers people who have signed in before and lets them in without the network.

**Tempting wrong answers:** a new password for Dana, in every round. Making her an administrator of the PC, which works for her in the third round and for nobody else.

## The cause that was replaced

The third round was going to be a dead battery that set the clock back years. A PC in a domain corrects its own clock soon after it starts, whatever the size of the error, so the fault would fix itself. The step about the clock went with it. A wrong clock is still offered as a cause, and `Get-Date` rules it out.

**A trap for the author:** it's widely repeated that a wrong clock stops people signing in to a domain. Microsoft's own notes say the domain controller sends back the right time, and the PC tries again with it. They were written for older versions. The ticket says only that five minutes is the default limit.

## Checked

Against Microsoft's documentation source on GitHub, because learn.microsoft.com didn't open from the build machine, and against PowerShell's own source.

- The trust message, event 3210, and that a local account still gets in. [Broken trust relationship](https://learn.microsoft.com/en-us/troubleshoot/windows-server/windows-security/broken-trust-relationship-domain-joined-device-its-domain-secure-channel-issues)
- An old image brings back an old password, `-Repair` puts it right, and a restart follows. [Newer password in Active Directory](https://learn.microsoft.com/en-us/troubleshoot/windows-server/windows-security/active-directory-has-newer-password-value-than-client-device)
- “Your domain isn't available”, word for word. [Remote Desktop can't verify the identity](https://learn.microsoft.com/en-us/troubleshoot/windows-server/remote/remote-desktop-cannot-verify-identity-connecting-remote-machine)
- **A PC that starts without a network logs 1129, not 5719.** Windows 8.1 was the last to write 5719 for this. [Netlogon 5719 or Group Policy 1129](https://learn.microsoft.com/en-us/troubleshoot/windows-server/group-policy/netlogon-event-id-5719-or-group-policy-event-1129)
- `nltest /dsgetdc` can answer from memory, so the check has `/force`
- Rules arrive at a restart, with `gpupdate`, or within two hours. [Group Policy processing](https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/group-policy/group-policy-processing)
- Ten people are remembered by default. [Cached domain logon information](https://learn.microsoft.com/en-us/troubleshoot/windows-server/user-profiles-and-logon/cached-domain-logon-information)
- Kerberos allows five minutes by default

## Not confirmed

- “The sign-in method you're trying to use isn't allowed”: several places quote it, with this setting as the reason. No page of Microsoft's that opened has it
- What `Test-ComputerSecureChannel` prints when no domain controller can be found. Its source suggests False. The console prints nothing, and a note says what a False would and wouldn't mean
- What `Resolve-DnsName`, `Test-NetConnection` and `Get-NetIPConfiguration` print without a network. The console says that it doesn't know
- `ipconfig`'s and `ping`'s lines for an unplugged PC, `gpupdate`'s for a success, and the fields of `Get-ADComputer`, except from search results
- Right after a restart, a PC that has lost its trust may still let in someone it remembers. The lab says to wait a minute
- Nobody has run the lab on a real server

## How it plays

- A blind playtester finished all three rounds and named every cause, the second without a hint.
- They had half guessed the third from the list of causes in the first.
- They typed the right fix for the third round, tested it before the restart, and thought they were wrong. A hint and the review now say what's missing, and `gpupdate` works too.
- The first step says that you're signed in with the PC's own administrator account. Without it, using a PC that lets nobody in made no sense.
