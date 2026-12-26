import type { Lab } from '../../engine/contract';

/** A domain of your own, on two virtual machines. The labs about signing in share it. */

export const practiceNeeds: Lab['needs'] = [
  'A Windows Server virtual machine that isn’t used for anything else, with an address that doesn’t change',
  'A second virtual machine with Windows 11 Pro, on the same network, to be the PC',
  'A local administrator account on the PC, and its password',
];

export const practiceDomain: Lab['setUp'] = [
  {
    on: 'The server',
    do: 'If you’ve set up the domain for another lab, skip this step and the next two. If not, open Windows PowerShell as administrator, and make this server a domain controller for a new domain. It asks twice for a password that’s only for repairs, then whether it may restart.',
    type: [
      'Install-WindowsFeature AD-Domain-Services -IncludeManagementTools',
      'Install-ADDSForest -DomainName lab.test -InstallDns',
    ],
    expect:
      'The server restarts by itself. From then on you sign in as LAB\\Administrator, with the password you had before.',
  },
  {
    on: 'The server',
    do: 'Note its name and its address. Everywhere else in this lab, type them where it says SERVER or ADDRESS.',
    type: [
      'hostname',
      'Get-NetIPAddress -AddressFamily IPv4 | Format-Table InterfaceAlias, IPAddress',
    ],
  },
  {
    on: 'The PC',
    do: 'Open Windows PowerShell as administrator. Point the PC at the server for DNS, then join the domain. If the first command shows another name than Ethernet, use that one in the second. The last one asks for the password of LAB\\Administrator.',
    type: [
      'Get-NetAdapter -Physical | Format-Table Name, Status',
      'Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses ADDRESS',
      'Add-Computer -DomainName lab.test -Credential LAB\\Administrator -Restart',
    ],
    expect: 'The PC restarts. The sign-in screen has a choice called Other user.',
  },
];
