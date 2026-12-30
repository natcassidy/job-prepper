// The diagram is drawn by hand. This holds it against the network it's a drawing of.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { cableIn, run } from '../../net/flow';
import { desks, healthy, hosts, nic, uplink } from '../../net/net';
import { Diagram } from './Diagram';

const words = renderToStaticMarkup(createElement(Diagram)).replace(/<[^>]+>/g, '\n');
const net = healthy();
const { rt01, fw01 } = net.routers;
const end = (ip: string) => `.${ip.split('.').at(-1)}`;

describe('the diagram', () => {
  it('has every computer, with its address and where it’s plugged in', () => {
    for (const id of hosts) {
      const { name, lease, typed } = net.hosts[id];
      expect(words).toContain(name);
      expect(words).toContain((typed ?? lease)?.ip);
    }
    for (const desk of desks) {
      const way = run(net, nic(desk))?.map(({ to }) => to) ?? [];
      const socket = way.find(({ device }) => device === 'wall')?.port;
      const port = way.find(({ device }) => device === 'sw01')?.port;
      expect(words).toContain(`socket ${socket}`);
      expect(words).toContain(`Gi1/0/${port}\n`);
    }
  });

  it('has the trunk, and both ends of it', () => {
    const [, cable] = cableIn(net, { device: 'sw01', port: uplink }) ?? [];
    const far = cable?.ends.find((each) => each?.device === 'rt01');
    expect(words).toContain(`Gi1/0/${uplink}\n`);
    expect(words).toContain(`Gi0/${far?.port}\n`);
    expect(words).toContain(`trunk, VLANs ${net.ports[uplink]?.trunk?.join(' and ')}`);
  });

  it('has every address of the router and the firewall', () => {
    for (const { name, vlan, ip, length, relay } of rt01.interfaces) {
      if (vlan) {
        expect(words).toContain(`${name.replace('GigabitEthernet', 'Gi')} is ${ip}`);
        expect(words).toContain(`VLAN ${vlan}, `);
        expect(words).toContain(`passes DHCP on to ${relay}`);
      } else {
        expect(words).toContain(`${ip.replace(/\d+$/, '0')}/${length}`);
        expect(words).toContain(`\n${end(ip)}\n`);
      }
    }
    for (const { ip, length } of fw01.interfaces) {
      expect(words).toContain(length === 30 ? `\n${end(ip)}\n` : `\n${ip}\n`);
    }
  });

  it('has the routes, the ranges, and what the firewall lets in', () => {
    for (const { name, routes } of [rt01, fw01]) {
      const to = routes.map((route) => `${route.to}/${route.length}`).join(' and ');
      expect(words).toContain(`${name}: ${to} go to ${routes[0]?.via}`);
      expect(new Set(routes.map(({ via }) => via)).size).toBe(1);
    }
    for (const { name, first, last, dns } of net.scopes) {
      expect(words).toContain(`${name}: ${first} to ${end(last)}`);
      expect(words).toContain(`DNS server ${dns}`);
    }
    const into = net.rules.filter(({ name }) => name !== 'From the servers');
    expect(into.map(({ service }) => service)).toEqual(['Ping', 'DNS', 'DHCP', 'HTTPS']);
  });
});
