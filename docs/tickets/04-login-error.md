# 4. I get an error when I log in

**Spoilers.** Id `login-error`. Session 9.

**Teaches:** one symptom can have several causes. Run the same test from both ends to tell them apart.

**Caller:** Marcus. "The learning site opens, but when I sign in it says it can't connect to the database."

**Chain:** Find the database (DNS) → Reach the server (Network) → Get through (Port 1433) → Someone's listening (Database service) → Be let in (Database login)

| Round | Cause | Deciding check |
|---|---|---|
| Guided | Last night's firewall change dropped the rule that let the web server reach the database | The port test fails from `lms01` and succeeds on `db01` itself |
| With hints | Someone stopped and disabled the database service before the updates, and nobody set it back | The port test fails on `db01` too, and the service is stopped and Disabled |
| On your own | The database came back from maintenance listening on port 14330 | The service is running, 1433 fails even locally, and the log names the other port |

**Why it works:** from the web server, all three look identical: ping works and port 1433 fails. The learner has to change *where* they test from.

**Tempting wrong answers:** turning off the firewall "just to see". Opening whatever port it happens to be using today.

**Fixes:** put back a rule for that one server and port. Start the service and set it to start automatically. Set the port back to 1433 and restart the service, which drops anyone connected, so agree a time first.

**Prevention:** test the port from the web server after every firewall change. Check start-up settings after maintenance.

## Checked

- A firewall doesn't block a test made on the server itself, so comparing local and remote tests shows whether it's to blame. [Microsoft SQL networking wiki](https://github.com/microsoft/CSS_SQL_Networking_Tools/wiki/Determine-if-a-Firewall-is-Blocking-SQL-Server)
- `Test-NetConnection <server> -Port 1433` is Microsoft's suggested test, and the port in use is written in the log. [Microsoft](https://learn.microsoft.com/en-us/troubleshoot/sql/database-engine/connect/consistent-sql-network-connectivity-issue)
- With the firewall on, a port nobody listens on gives no reply either, so all three causes end in the same timeout. [Microsoft](https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/disable-stealth-mode)
- The default instance runs as `MSSQLSERVER`. A named one is `MSSQL$` and its name. The three log lines, and their numbers: 17148 for a stop someone asked for, 17147 for a shutdown, 26022 for a port. [Microsoft](https://learn.microsoft.com/en-us/sql/relational-databases/errors-events/database-engine-events-and-errors-16000-to-17999)
- SQL Server 2022 and later end the port line with “accept sockets 1”. The older wording stops at the port.
- The port is set under SQL Server Network Configuration, on the IP Addresses tab, at IPAll. A change takes effect when the service restarts. [Microsoft](https://learn.microsoft.com/en-us/sql/database-engine/configure-windows/configure-a-server-to-listen-on-a-specific-tcp-port)
- Two servers on the same stretch of network have no router between them, so a ping between them shows TTL=128. From a laptop it's 127.

## Not confirmed

- In the lab, that nothing at all listens on port 80 once the web server's service has stopped
- In the lab, that the web server's firewall rule has the same display name on Server 2025
- Nobody has run the lab on a real server

## How it plays

- The database log is busy on a real server, so the check asks only for the events that matter.
- Pings go through to `db01` because its firewall has a rule for them. On many servers they don't, and that's no fault.
- The lab uses the web server role on port 80, so nobody has to install SQL Server.
