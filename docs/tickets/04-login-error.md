# 4. I get an error when I log in

**Spoilers.** Id `login-error`. Session 9.

**Teaches:** one symptom can have several causes. Run the same test from both ends to tell them apart.

**Caller:** Marcus. "The learning site opens, but when I sign in it says it can't connect to the database."

**Chain:** Find the database (DNS) → Reach the server (Network) → Get through (Port 1433) → Someone's listening (Database service) → Be let in (Database login)

| Round | Cause | Deciding check |
|---|---|---|
| Guided | Last night's firewall change dropped the rule that let the web server reach the database | The port test fails from `lms01` and succeeds on `db01` itself |
| With hints | The database service didn't start again after a restart | The port test fails on `db01` too, and the service is stopped |
| On your own | The database came back from maintenance listening on a different port | The service is running, 1433 fails even locally, and the log names another port |

**Why it works:** from the web server, all three look identical: ping works and port 1433 fails. The learner has to change *where* they test from.

**Tempting wrong answers:** turning off the firewall "just to see". Opening whatever port it happens to be using today.

**Fixes:** put back a rule for that one server and port. Start the service and set it to start automatically. Set the port back to 1433 and restart the service, which drops anyone connected, so agree a time first.

**Prevention:** test the port from the web server after every firewall change. Check start-up settings after maintenance.

## Checked

- When the ping works but the port test fails, the three likely causes are a firewall, a different port or a stopped service. [NoLongerSet](https://nolongerset.com/tcp-port-test-failures/)
- A firewall doesn't block a test made on the server itself, so comparing local and remote tests shows whether it's to blame. [Microsoft SQL networking wiki](https://github.com/microsoft/CSS_SQL_Networking_Tools/wiki/Determine-if-a-Firewall-is-Blocking-SQL-Server)
- `Test-NetConnection <server> -Port 1433` is Microsoft's suggested test, and the port in use is written in the SQL Server error log. [Microsoft](https://learn.microsoft.com/en-us/troubleshoot/sql/database-engine/connect/consistent-sql-network-connectivity-issue)

## Check before building

- Service name for a default instance, and how its start-up type is shown and set
- Which line of the error log names the port, word for word
- Where the port is set in SQL Server Configuration Manager
- The PowerShell for a firewall rule limited to one source address

**Lab:** any service listening on a port will do. A small web server on port 8080 and Windows Firewall teach the same lesson without installing SQL Server.
