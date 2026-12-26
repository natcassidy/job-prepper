/** Common Windows commands this console leaves out, so it can say so instead of denying them. */
export const real = new Set(
  `arp assoc attrib certlm certmgr certutil rasdial rasphone rrasmgmt get-remoteaccess set-remoteaccess get-adgroup chkdsk clear-host cls cmd control copy echo eventvwr explorer findstr format-volume fsutil get-acl set-date   get-credential get-dnsclient get-eventlog get-item
  get-itemproperty get-member get-module get-netadapter get-netipaddress
  get-netroute get-nettcpconnection get-process get-smbshare   gpresult icacls import-module inetmgr install-windowsfeature klist mmc mmsys more   msinfo32 mstsc nbtstat net net1 netstat new-item new-pssession notepad pathping
  powershell reg regedit register-dnsclient repadmin   route runas sc schtasks set-content add-content set-item set-itemproperty sfc shutdown
  where-object start-process stop-process systeminfo taskkill tasklist taskmgr telnet
  test-connection tracert tree w32tm wf whoami winrm
  write-host write-output xcopy add-computer remove-computer netdom msg query qwinsta rwinsta secedit secpol
  measure-object foreach-object group-object tree dirquota wbadmin vssadmin copy-item rename-item get-smbopenfile
  auditpol dsregcmd get-adobject get-adorganizationalunit enable-adaccount disable-adaccount
  get-localgroupmember remove-localgroupmember get-localuser reset-computermachinepassword stop-computer
  get-windowspackage remove-windowspackage get-windowsupdatelog usoclient sconfig set-aduser get-ciminstance get-wmiobject`.split(
    /\s+/,
  ),
);
