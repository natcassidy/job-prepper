import type { FirewallRule, Machine, World } from '../engine/contract';

/**
 * Windows Firewall on a server. It only looks at what comes from other computers, so a test made on
 * the server itself always gets past it.
 * https://github.com/microsoft/CSS_SQL_Networking_Tools/wiki/Determine-if-a-Firewall-is-Blocking-SQL-Server
 *
 * What it drops gets no reply. Neither does a port that nothing is listening on, because of its
 * stealth mode. From another computer the two look the same.
 * https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/disable-stealth-mode
 */
export function letsIn(world: World, from: Machine, ip: string, port: number): boolean {
  const server = Object.values(world.machines ?? {}).find((each) => each.ip === ip);
  if (!server?.firewall?.on || from.ip === ip) return true;
  return server.firewall.lets.some((rule) => allows(rule, from.ip, port));
}

export function allows(rule: FirewallRule, from: string, port: number): boolean {
  return rule.port === port && (!rule.from || rule.from === from);
}
