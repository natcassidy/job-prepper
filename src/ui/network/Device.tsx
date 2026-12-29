import { type KeyboardEvent, type ReactNode, useId, useRef } from 'react';
import { type DeviceId, type HostId, isHost, type RouterId } from '../../network/net';
import { type Do, names, type Play } from '../../network/play';
import { TermText } from '../parts/TermText';
import { Browser, NetworkSettings } from './Computer';
import { Front } from './Front';
import styles from './Network.module.css';
import { kinds } from './Plan';
import { Prompt } from './Prompt';
import { ArpTable, BlockedTraffic, PingFrom, RouteTable, Rules } from './Router';
import { Dhcp, Records } from './Server';
import { Ports, Remembered } from './Switch';

export interface Opened {
  play: Play;
  send: (action: Do) => void;
  open: (device: DeviceId, tab?: string) => void;
}

interface Tab {
  id: string;
  label: string;
  about: string; // what it is, and how to read it. The same whether or not it's where the fault is
  body: ReactNode;
}

function tabsOf(id: DeviceId, opened: Opened): Tab[] {
  const front = {
    id: 'box',
    label: isHost(id) ? 'The back' : 'The front',
    about:
      'The box itself. A light is on when there’s something live at both ends of the cable. Choose a socket to see what’s in it, and where that goes.',
    body: <Front {...opened} on={id} />,
  };
  if (id === 'sw01') {
    return [
      front,
      {
        id: 'ports',
        label: 'Ports and VLANs',
        about:
          'A switch joins the devices in one place. Each port belongs to one VLAN, and only ports in the same VLAN can talk to each other. A port that goes to a router can carry several.',
        body: <Ports {...opened} />,
      },
      {
        id: 'remembered',
        label: 'MAC address table',
        about:
          'Which MAC address the switch has heard on which port, and in which VLAN. ipconfig /all shows a computer’s own one as its Physical Address. If a device isn’t in here, the switch hasn’t heard from it.',
        body: <Remembered {...opened} />,
      },
    ];
  }
  if (!isHost(id)) {
    const on: RouterId = id;
    const tabs = [
      front,
      {
        id: 'routes',
        label: 'Route table',
        about:
          'Where it sends traffic. It looks for the network an address is in and passes it to the next hop, the next router on the way. With no match, it’s dropped. Replies need a route back too.',
        body: <RouteTable {...opened} on={on} />,
      },
      {
        id: 'neighbours',
        label: 'ARP table',
        about:
          'The devices on its own networks that it has talked to lately: which MAC address belongs to which IP address. If one is missing, ping it and look again. Still missing means that the two can’t reach each other directly.',
        body: <ArpTable {...opened} on={on} />,
      },
      {
        id: 'ping',
        label: 'Ping from here',
        about:
          'Tests from the middle of the network. If something answers here, the way there works for this device. Replies to the caller’s own network can still get lost.',
        body: <PingFrom {...opened} on={on} />,
      },
    ];
    if (on === 'rt01') return tabs;
    return [
      ...tabs,
      {
        id: 'rules',
        label: 'Firewall rules',
        about:
          'Who may go through, to where, and for what. It reads from the top, and the first rule that fits decides. If none fits, it’s denied. Replies to something that was allowed are let back by themselves.',
        body: <Rules {...opened} />,
      },
      {
        id: 'stopped',
        label: 'Blocked traffic',
        about: 'Its log of what it denied, newest first, and the rule that decided.',
        body: <BlockedTraffic {...opened} />,
      },
    ];
  }
  const on: HostId = id;
  const console = {
    id: 'console',
    label: 'Command line',
    about: `You’re typing on ${names[on]}. Type help to see the commands.`,
    body: <Prompt {...opened} on={on} />,
  };
  if (on === 'lms01') return [front, console];
  if (on === 'dns01') {
    return [
      front,
      console,
      {
        id: 'records',
        label: 'DNS records',
        about: 'Which address each name points to. A type A record is a name with an IPv4 address.',
        body: <Records {...opened} />,
      },
      {
        id: 'dhcp',
        label: 'DHCP',
        about:
          'The DHCP server hands out addresses. Each network has a scope, which is the range it may hand out there. A lease is an address lent to one computer for a set time. It stays taken after the computer has left.',
        body: <Dhcp {...opened} />,
      },
    ];
  }
  return [
    front,
    console,
    {
      id: 'settings',
      label: 'Network settings',
      about:
        'Windows can ask for its address, or use one that somebody typed in. What’s typed in wins.',
      body: <NetworkSettings {...opened} on={on} />,
    },
    {
      id: 'browser',
      label: 'Browser',
      about:
        'What the person at this computer sees. A call is over when the site opens on a computer where it didn’t before.',
      body: <Browser {...opened} on={on} />,
    },
  ];
}

/** One device, open: the box itself, and everything it would show on your own screen. */
export function Device(
  props: Opened & { id: DeviceId; tab: string | undefined; setTab: (tab: string) => void },
) {
  const { id, tab, setTab, ...opened } = props;
  const key = useId();
  const list = useRef<HTMLDivElement>(null);
  const tabs = tabsOf(id, opened);
  const now = tabs.find((each) => each.id === tab) ?? tabs[0];
  if (!now) return null;
  const { says } = opened.play;

  function keys(event: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step || !now) return;
    event.preventDefault();
    const at = (tabs.indexOf(now) + step + tabs.length) % tabs.length;
    const to = tabs[at];
    if (!to) return;
    setTab(to.id);
    list.current?.querySelectorAll<HTMLElement>('[role=tab]')[at]?.focus();
  }

  return (
    <section aria-labelledby="device" className={styles.window}>
      <h2 id="device" tabIndex={-1}>
        {names[id]} <span className={styles.what}>{kinds[id]}</span>
      </h2>
      <div ref={list} role="tablist" aria-label={names[id]} className={styles.tabs}>
        {tabs.map((each) => (
          <button
            key={each.id}
            type="button"
            role="tab"
            id={`${key}${each.id}`}
            aria-selected={each === now}
            aria-controls={`${key}panel`}
            tabIndex={each === now ? 0 : -1}
            onClick={() => setTab(each.id)}
            onKeyDown={keys}
          >
            {each.label}
          </button>
        ))}
      </div>
      <div
        key={now.id}
        role="tabpanel"
        id={`${key}panel`}
        aria-labelledby={`${key}${now.id}`}
        className={styles.panel}
      >
        <p className={styles.about}>
          <TermText>{now.about}</TermText>
        </p>
        {now.body}
      </div>
      <p id="says" tabIndex={-1} role="status" className={styles.says} data-ok={says?.ok}>
        {says && (
          <>
            <b>{says.ok ? 'Done.' : 'Not changed.'}</b> {says.text}
            {!/[.?!]$/.test(says.text) && '.'}
            {says.ok && ' Now test again.'}
          </>
        )}
      </p>
    </section>
  );
}
