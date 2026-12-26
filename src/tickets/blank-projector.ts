import type { RuledOut, Ticket } from '../engine/contract';
import { need } from '../engine/need';

/**
 * SPOILERS: this file holds the answers.
 *
 * The first classroom ticket. What each thing in the room does, and how long it takes, is in
 * `src/world/things/room.ts`.
 */

const lampFine: RuledOut = {
  says: '“No signal” is the projector’s own message. With a dead lamp you couldn’t read it.',
  facts: ['no-signal', 'room-pc-works'],
};
const sourceFine: RuledOut = {
  says: 'The projector is on HDMI 1, and that’s where the wall panel is plugged in.',
  facts: ['projector-ready', 'room-pc-works'],
};

export const ticket: Ticket = {
  id: 'blank-projector',
  number: 3,
  title: 'Nothing on the projector',
  group: 'classroom',
  skills: ['Classroom video', 'Windows desktops'],
  caller: { name: 'Priya', role: 'Instructor' },
  again: 'There’s nothing on the projector, and people are coming in.',
  chainIntro: 'For the class to see Priya’s slides, each of these has to work',

  clock: {
    minutes: 10,
    running: [
      { topic: 'room.tried', works: true },
      { topic: 'room.picture', ok: true },
    ],
    first: 'Get something on the big screen first',
    ways: ['spare', 'room-pc'],
    started: 'That’ll get us started, thank you. You carry on, I’ll look after the class.',
    late: 'I’ll have to start without it. Keep going, I can talk for a while.',
  },

  steps: [
    {
      id: 'send',
      label: 'Send a picture',
      term: 'Display mode',
      about:
        'Windows has a setting for what a second screen gets: the same picture, extra space, or nothing.',
      checks: [
        {
          id: 'displays',
          label: 'Look at the laptop’s display settings',
          action: { do: 'look', at: 'room/laptop/displays' },
          hint: 'What does the laptop itself think it’s connected to?',
          why: 'One look answers two questions: whether the laptop finds a second screen, and whether it’s sending anything there.',
        },
      ],
    },
    {
      id: 'carry',
      label: 'Carry it',
      term: 'HDMI cable',
      about:
        'The cable takes the picture from the laptop to a socket in the wall. It also lets the laptop know that a screen is there.',
      checks: [
        {
          id: 'cable-ends',
          label: 'Check both ends of the cable',
          action: { do: 'look', at: 'room/cable/ends' },
          hint: 'Where does the cable go when it leaves the laptop?',
          why: 'A plug that’s half out is common and free to fix. You also see which socket it goes into, and you’ll need that.',
        },
        {
          id: 'reseat',
          label: 'Unplug it, wait five seconds and plug it back in',
          action: { do: 'look', at: 'room/cable/reseat' },
          why: 'It clears up a loose plug, and it makes the laptop and the screen introduce themselves again.',
        },
        {
          id: 'spare',
          label: 'Try the spare cable, then put this one back',
          action: { do: 'look', at: 'room/cable/spare' },
          hint: 'How could you find out about the cable without changing anything else?',
          why: 'Swap one thing and leave everything else alone. If the picture comes with one cable and goes with the other, the cable is the difference.',
        },
      ],
    },
    {
      id: 'pass',
      label: 'Pass it on',
      term: 'Wall panel',
      about:
        'Two computers share one projector, and only the one whose button is lit gets through. This panel stays connected to both, so a laptop can find a screen even when the other button is lit.',
      checks: [
        {
          id: 'panel',
          label: 'Look at the wall panel',
          action: { do: 'look', at: 'room/panel' },
          hint: 'Two computers share this projector. Which one is being shown?',
          why: 'It takes a glance, and it changes with every class. That makes it one of the likeliest things to be wrong.',
        },
      ],
    },
    {
      id: 'show',
      label: 'Show it',
      term: 'Projector',
      about:
        'The projector has to be on, and set to the source the panel is plugged into. Then it shows whatever arrives.',
      checks: [
        {
          id: 'screen',
          label: 'Read the big screen',
          action: { do: 'look', at: 'room/screen' },
          why: 'The exact words matter. A message means the projector is working. A black screen or a blinking light means something else.',
        },
        {
          id: 'projector',
          label: 'Check the projector’s light and source',
          action: { do: 'look', at: 'room/projector' },
          why: 'The light tells you if the projector has a fault. The source tells you which of its own sockets it’s showing.',
        },
        {
          id: 'room-pc',
          label: 'Show the room’s own PC on the big screen, then set things back',
          action: { do: 'look', at: 'room/pc' },
          why: 'It sends a second picture down the same last stretch. If that one shows, the projector is fine.',
        },
        {
          id: 'restart',
          label: 'Turn the projector off and on',
          action: { do: 'look', at: 'room/projector/restart' },
          why: 'It feels like doing something. But this projector has a lamp, which has to cool down and warm up again. That makes it the slowest check in the room, and it only helps when the projector is the problem.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'earlier',
      text: 'Was it working for anyone earlier today?',
      why: 'If it worked an hour ago, most of the room is fine. Then you only need to know what’s different now.',
    },
    {
      id: 'before',
      text: 'What happened just before you noticed?',
      why: 'People often leave out the small thing they did. It’s a lead, so check it before you believe it.',
    },
    {
      id: 'says',
      text: 'What does the big screen say?',
      why: 'The exact words tell you which part is working well enough to complain.',
    },
    {
      id: 'tried',
      text: 'Have you tried anything yet?',
      why: 'It saves you doing it twice, and tells you what might have been changed.',
    },
  ],

  facts: [
    {
      id: 'earlier-pc',
      note: 'The last class used the room’s own PC, and it worked',
      means:
        'So the projector was fine an hour ago. What’s different now is that a laptop is being used.',
    },
    {
      id: 'earlier-laptop',
      note: 'Another laptop worked here an hour ago, with the same cable',
      means: 'So the room was fine an hour ago. What’s different now is the laptop.',
    },
    {
      id: 'earlier-this',
      note: 'Priya’s laptop was working here until a few minutes ago',
      means:
        'So everything was set right. Either someone changed something, or something gave out.',
    },
    {
      id: 'never-came-up',
      note: 'Nothing has shown since Priya plugged in',
      means: 'It may have been set wrong before she got here.',
    },
    {
      id: 'pressed-keys',
      note: 'Priya pressed some keys to hide her email',
      means: 'A few key presses can change what a second screen gets.',
    },
    {
      id: 'flickered',
      note: 'The picture flickered and went when Priya moved the laptop',
      means:
        'A wrong setting stays wrong. A picture that comes and goes often means something is losing contact, so look at what moved.',
    },

    {
      id: 'restart-idea',
      note: 'Nobody has turned the projector off and on yet',
      means:
        'Leave it for now. It takes four minutes, and it only helps if the projector is stuck. Look at the quick things first.',
    },

    {
      id: 'no-signal',
      note: 'The big screen says “No signal”',
      means:
        'The projector is on and can show a message. It’s telling you that no picture is reaching it.',
      highlight: 'No signal',
      when: [{ topic: 'room.picture', screen: 'no signal' }],
    },
    {
      id: 'projector-ready',
      note: 'The projector is on, with no fault, and on the right source',
      means: 'It would show a picture if it got one.',
      highlight: 'HDMI',
      when: [{ topic: 'room.projector', ready: true }],
      shows: { step: 'show', state: 'working' },
    },
    {
      id: 'room-pc-works',
      note: 'The room’s own PC shows on the big screen',
      means: 'So the projector works, and so does the way to it from the wall panel.',
      highlight: 'The room PC’s desktop',
      when: [{ topic: 'room.tried', what: 'room PC', works: true }],
      shows: { step: 'show', state: 'working' },
    },
    {
      id: 'restart-nothing',
      note: 'Turning the projector off and on changed nothing',
      means: 'It says the same as before, so the projector wasn’t just stuck.',
      when: [{ topic: 'room.restarted', helped: false }],
    },

    {
      id: 'two-screens',
      note: 'The laptop finds a second screen',
      means:
        'It can only find one through the cable, so the cable is connected at both ends and at least partly working. A bad cable is unlikely now, though not impossible.',
      highlight: 'Two: its own, and one more',
      when: [{ topic: 'room.displays', screens: 2 }],
      shows: { step: 'carry', state: 'working' },
    },
    {
      id: 'one-screen',
      note: 'The laptop finds no screen but its own',
      means:
        'As far as the laptop can tell, nothing is plugged in. In this room that points at the cable, or at the socket at either end. With a simpler wall panel, it can also mean the other button is lit.',
      highlight: 'One: its own',
      when: [{ topic: 'room.displays', screens: 1 }],
    },
    {
      id: 'duplicating',
      note: 'The laptop is set to send its picture to the second screen',
      means: 'Windows is doing its part, so look further along.',
      highlight: 'Duplicate',
      when: [{ topic: 'room.displays', mode: 'Duplicate' }],
      shows: { step: 'send', state: 'working' },
    },
    {
      id: 'not-sending',
      note: 'The laptop is set to “PC screen only”',
      means:
        'It has found a second screen, and it isn’t sending anything there. “PC” is Windows’ word for the laptop itself, not the room’s own PC.',
      highlight: 'PC screen only',
      when: [{ topic: 'room.displays', screens: 2, sending: false }],
      shows: { step: 'send', state: 'broken' },
    },

    {
      id: 'plug-in-1',
      note: 'The laptop is plugged into socket 1',
      means: 'So the wall panel has to be on 1 to show it.',
      highlight: 'socket marked 1',
      when: [{ topic: 'room.plug', into: '1' }],
    },
    {
      id: 'reseat-nothing',
      note: 'Plugging the cable in again changed nothing',
      means: 'So it wasn’t just loose.',
      when: [{ topic: 'room.reseated', flash: false }],
    },
    {
      id: 'reseat-flash',
      note: 'The picture came up for a moment when the cable was moved',
      means:
        'Moving it made contact for a moment. That points at the cable or its sockets, and it doesn’t say which.',
      highlight: 'comes up for a moment',
      when: [{ topic: 'room.reseated', flash: true }],
    },
    {
      id: 'spare-no-help',
      note: 'The spare cable makes no difference',
      means:
        'Changing the cable alone doesn’t bring the picture back, so something else is wrong. It doesn’t prove the first cable is good.',
      when: [{ topic: 'room.tried', what: 'spare', works: false }],
    },
    {
      id: 'spare-works',
      note: 'With the spare cable, Priya’s slides come up',
      means:
        'Only the cable changed, and the picture went again when the first one was put back. That’s as good as proof gets.',
      highlight: 'Priya’s slides',
      when: [{ topic: 'room.tried', what: 'spare', helped: true }],
      shows: { step: 'carry', state: 'broken' },
    },

    {
      id: 'panel-on-1',
      note: 'The wall panel is on 1',
      means: 'It passes on whatever is plugged into socket 1.',
      highlight: '1 is lit',
      when: [{ topic: 'room.panel', input: '1' }],
    },
    {
      id: 'panel-on-2',
      note: 'The wall panel is on 2, the room’s own PC',
      means: 'It passes on whatever is plugged into socket 2, and the room’s own PC is asleep.',
      highlight: '2 is lit',
      when: [{ topic: 'room.panel', input: '2' }],
    },
    {
      id: 'right-input',
      note: 'The panel is on the laptop’s socket',
      means: 'It would pass the laptop’s picture on if it got one.',
      from: ['panel-on-1', 'plug-in-1'],
      shows: { step: 'pass', state: 'working' },
    },
    {
      id: 'wrong-input',
      note: 'The panel is on 2, and the laptop is in 1',
      means:
        'The laptop’s picture gets as far as the wall and stops there. This is the broken step.',
      from: ['panel-on-2', 'plug-in-1'],
      shows: { step: 'pass', state: 'broken' },
    },
  ],

  decoys: [
    { id: 'lamp', label: 'The projector’s lamp has failed' },
    { id: 'wrong-source', label: 'The projector is on the wrong source' },
    { id: 'laptop-socket', label: 'The laptop’s HDMI socket is broken' },
  ],

  fixes: [
    {
      id: 'press-1',
      label: 'Press 1 on the wall panel',
      actions: [{ do: 'set', thing: 'room/panel', control: 'input', to: '1' }],
      risk: 'It takes the room’s own PC off the big screen, so make sure nobody is using it.',
      undo: 'Press 2.',
    },
    {
      id: 'duplicate',
      label: 'Set the laptop to Duplicate',
      actions: [{ do: 'set', thing: 'room/laptop', control: 'display mode', to: 'Duplicate' }],
      risk: 'The class sees everything on her screen, so close email and messages first.',
      undo: 'Press Windows key + P again and choose what it was.',
    },
    {
      id: 'swap-cable',
      label: 'Swap in the spare cable and take the first one out',
      actions: [{ do: 'set', thing: 'room/cable', control: 'in use', to: 'spare' }],
      risk: 'The room has no spare until someone replaces it.',
      undo: 'Put the first cable back.',
    },
    {
      id: 'use-socket-2',
      label: 'Move the laptop’s plug to socket 2',
      actions: [{ do: 'set', thing: 'room/cable', control: 'socket', to: '2' }],
      risk: 'The room’s own PC has to be unplugged to make space.',
      undo: 'Move the laptop back to socket 1, and plug the room’s own PC into 2.',
      harm: 'The room’s own PC is unplugged now, so whoever uses it next will be the one calling you.',
    },
  ],

  healthy: {
    now: '2026-03-11T12:50',
    room: {
      owner: 'Priya',
      laptop: { mode: 'Duplicate', pluggedInto: '1' },
      cable: { name: 'first', good: true },
      spare: { name: 'spare', good: true },
      panel: { input: '1' },
      pc: { awake: false },
      projector: { power: 'on', source: 'HDMI', muted: false },
    },
  },

  shift: {
    place: 'room 12',
    chases: 'Priya here. Everyone’s sitting down. Do I start without my slides?',
  },

  goal: [
    {
      label: 'Look at the big screen with Priya',
      why: 'The big screen is where it failed, so that’s where it has to work. She’ll know if they’re her slides.',
      action: { do: 'look', at: 'room/screen' },
      expect: { topic: 'room.picture', from: 'laptop', ok: true },
    },
  ],

  causes: [
    {
      id: 'panel-input',
      round: 'guided',
      label: 'The wall panel is on the wrong input',
      breaks: 'pass',
      says: 'I’ve plugged my laptop in and there’s nothing on the projector. People are starting to arrive.',
      thanks: 'There they are. I’d never have looked at the wall.',
      stuck: {
        many: 'some',
        by: 10,
        says: 'A room full of people had nothing to look at, and the class was due in 10 minutes.',
      },
      answers: {
        earlier: {
          says: 'Yes, the class before mine. They used the PC that lives in the room, and it was fine when I came in.',
          facts: ['earlier-pc'],
        },
        before: {
          says: 'Nothing to notice. I plugged in and it never came up.',
          facts: ['never-came-up'],
        },
        says: { says: 'Just “No signal”, in the middle.', facts: ['no-signal'] },
        tried: {
          says: 'Not yet. Marcus always turns the projector off and on. Should I?',
          facts: ['restart-idea'],
        },
      },
      change: (world) => {
        need(world.room, 'room').panel.input = '2';
      },
      path: [
        { ask: 'earlier' },
        { ask: 'says' },
        { check: 'displays' },
        { mark: 'send', as: 'working' },
        { check: 'cable-ends' },
        { mark: 'carry', as: 'working' },
        { check: 'panel' },
        { mark: 'pass', as: 'broken' },
      ],
      provenBy: [['panel-on-2', 'plug-in-1']],
      doubts: {
        'panel-on-2': 'Which of the two computers is the panel passing on?',
        'plug-in-1': 'How do you know the panel isn’t already on the laptop?',
      },
      notThese: {
        'pc-screen-only': {
          says: 'The laptop is set to Duplicate, so it is sending its picture.',
          facts: ['duplicating'],
        },
        'bad-cable': {
          says: 'The laptop finds a second screen through that cable, so a dead cable is unlikely. Look for something you can see is set wrong.',
          facts: ['two-screens'],
        },
        lamp: lampFine,
        'wrong-source': sourceFine,
        'laptop-socket': {
          says: 'The laptop finds a second screen through that socket, so a broken socket is unlikely.',
          facts: ['two-screens'],
        },
      },
      solvedBy: [['press-1']],
      writeUp: {
        cause:
          'The wall panel was still on 2, the room’s own PC, from the class before. Priya’s laptop was in socket 1, so its picture stopped at the wall.',
        fix: 'Pressed 1 on the wall panel, and saw her slides on the big screen.',
        prevent:
          'Label the two buttons “Laptop” and “Room PC”. A number means nothing to someone who’s never been told.',
        mention: [
          'The panel was passing on the room’s own PC',
          'Where the laptop was plugged in',
          'A change to the room, so the next person can work it out',
        ],
      },
    },
    {
      id: 'pc-screen-only',
      round: 'hints',
      label: 'Windows is keeping the picture on the laptop',
      breaks: 'send',
      says: 'I can see my slides on the laptop, but there’s nothing on the projector. I start at one.',
      thanks: 'That’s it. So it was me all along.',
      stuck: {
        many: 'some',
        by: 10,
        says: 'A room full of people had nothing to look at, and the class was due in 10 minutes.',
      },
      answers: {
        earlier: {
          says: 'It was. The person before me had their own laptop on this same cable, and I watched them finish.',
          facts: ['earlier-laptop'],
        },
        before: {
          says: 'Now you ask, my email came up on the big screen when I plugged in. I pressed a few keys to get rid of it, and it did go.',
          facts: ['pressed-keys'],
        },
        says: { says: '“No signal”.', facts: ['no-signal'] },
        tried: {
          says: 'Not yet. I was about to turn the projector off and on.',
          facts: ['restart-idea'],
        },
      },
      change: (world) => {
        need(world.room, 'room').laptop.mode = 'PC screen only';
      },
      path: [
        { ask: 'earlier' },
        { ask: 'before' },
        { check: 'displays' },
        { mark: 'carry', as: 'working' },
        { mark: 'send', as: 'broken' },
      ],
      provenBy: [['not-sending']],
      doubts: { 'not-sending': 'What is the laptop doing with its picture?' },
      notThese: {
        'panel-input': {
          says: 'The panel is on 1, and that’s where the laptop is plugged in.',
          facts: ['right-input', 'panel-on-1'],
        },
        'bad-cable': {
          says: 'The laptop finds a second screen through that cable, so a dead cable is unlikely. Look for something you can see is set wrong.',
          facts: ['two-screens'],
        },
        lamp: lampFine,
        'wrong-source': sourceFine,
        'laptop-socket': {
          says: 'The laptop finds a second screen through that socket, so a broken socket is unlikely.',
          facts: ['two-screens'],
        },
      },
      solvedBy: [['duplicate']],
      writeUp: {
        cause:
          'Windows on Priya’s laptop was set to “PC screen only”. It could see the second screen, but it wasn’t sending anything there.',
        fix: 'Pressed Windows key + P, chose Duplicate, and saw her slides on the big screen.',
        prevent:
          'Put a card on the lectern that says what Windows key + P does. Then someone who hides their screen can also get it back.',
        mention: [
          'Windows was set to use only the laptop’s own screen',
          'It could see a second screen, so the cable was connected',
          'Something in the room that tells the next person',
        ],
      },
    },
    {
      id: 'bad-cable',
      round: 'solo',
      label: 'The HDMI cable has failed',
      breaks: 'carry',
      says: 'There’s nothing on the projector, and my slides are ready to go. The first few people are here.',
      thanks: 'Lovely, and it’s holding steady this time.',
      stuck: {
        many: 'some',
        by: 10,
        says: 'A room full of people had nothing to look at, and the class was due in 10 minutes.',
      },
      answers: {
        earlier: {
          says: 'It was working for me. I had my first slide up a few minutes ago.',
          facts: ['earlier-this'],
        },
        before: {
          says: 'I moved the laptop over a little. The picture flickered a couple of times, then it went.',
          facts: ['flickered'],
        },
        says: { says: '“No signal”.', facts: ['no-signal'] },
        tried: {
          says: 'Nothing yet. Would it help to turn the projector off and on?',
          facts: ['restart-idea'],
        },
      },
      change: (world) => {
        need(world.room, 'room').cable.good = false;
      },
      path: [
        { ask: 'earlier' },
        { ask: 'before' },
        { check: 'displays' },
        { check: 'spare' },
        { mark: 'carry', as: 'broken' },
      ],
      provenBy: [['spare-works']],
      doubts: {
        'spare-works': 'Would another cable work, with everything else left as it is?',
      },
      notThese: {
        'panel-input': {
          says: 'The panel is on 1, and that’s where the laptop is plugged in.',
          facts: ['right-input', 'panel-on-1'],
        },
        'pc-screen-only': {
          says: 'With the spare cable in, the same laptop fills the big screen, and nobody touched its settings.',
          facts: ['spare-works'],
        },
        lamp: lampFine,
        'wrong-source': sourceFine,
        'laptop-socket': {
          says: 'A different cable in the same socket works.',
          facts: ['spare-works'],
        },
      },
      solvedBy: [['swap-cable']],
      writeUp: {
        cause:
          'The HDMI cable had failed. With it, nothing reached the projector. With the spare, and nothing else changed, the picture came up.',
        fix: 'Swapped in the spare and saw Priya’s slides on the big screen. Labelled the old cable “faulty” and took it out of the room.',
        prevent:
          'Order a new spare today, and add the spare cable to the weekly room check: it’s there, and it works.',
        mention: [
          'The spare worked where the first cable didn’t',
          'The bad cable is labelled and out of the room',
          'The spare gets replaced',
        ],
      },
    },
  ],

  sources: [
    {
      title: 'Troubleshooting “No HDMI Signal Detected”, New Hampshire',
      url: 'https://td.usnh.edu/TDClient/60/Portal/KB/ArticleDet?ID=5387',
      checks: 'What “PC screen only” does to a classroom screen, and how to undo it',
    },
    {
      title: 'Common classroom issues, Penn State',
      url: 'https://sites.psu.edu/wsithelp/common-classroom-issues',
      checks: 'Wrong inputs, Windows key + P, and how a failed lamp shows',
    },
    {
      title: 'Check your connections, UW–Madison',
      url: 'https://av.fpm.wisc.edu/welcome-to-the-classroom-av-system-tutorial/check-your-connections/',
      checks: 'Unplugging a video cable and plugging it back in',
    },
    {
      title: 'How to use multiple monitors in Windows, Microsoft',
      url: 'https://support.microsoft.com/en-us/windows/how-to-use-multiple-monitors-in-windows-329c6962-5a4d-b481-7baa-bec9671f728a',
      checks: 'Windows key + P and its four choices',
    },
  ],
};
