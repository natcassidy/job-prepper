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
    do: 'If you’ve set up the domain for another lab, skip the next three steps. If not, open Windows PowerShell as administrator, and make this server a domain controller for a new domain. It asks for a password that’s only for repairs.',
    type: [
      'Install-WindowsFeature AD-Domain-Services -IncludeManagementTools',
      'Install-ADDSForest -DomainName lab.test -InstallDns',
    ],
    expect:
      'The server restarts by itself. From then on you sign in as LAB\\Administrator, with the password you had before.',
  },
  {
    on: 'The server',
    do: 'Note its name and its address. Below, type them wherever it says SERVER or ADDRESS.',
    type: [
      'hostname',
      'Get-NetIPAddress -AddressFamily IPv4 | Format-Table InterfaceAlias, IPAddress',
    ],
  },
  {
    on: 'The PC',
    do: 'Point the PC at the server for DNS, then join the domain. It asks for the password of LAB\\Administrator.',
    type: [
      'Get-NetAdapter -Physical | Set-DnsClientServerAddress -ServerAddresses ADDRESS',
      'Add-Computer -DomainName lab.test -Credential LAB\\Administrator -Restart',
    ],
    expect: 'The PC restarts. The sign-in screen has a choice called Other user.',
  },
];
