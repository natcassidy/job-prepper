import type { RuledOut, Ticket } from '../engine/contract';
import { need } from '../engine/need';
import { classroom } from './shared/classroom';

/**
 * SPOILERS: this file holds the answers.
 *
 * One question cuts the chain in half: do the room's speakers have his voice? How the sound travels
 * is in `src/world/sound.ts`, and what each part shows is in `src/world/things/sound.ts`.
 */

const micSends: RuledOut = {
  says: 'His voice comes out of the room’s speakers, so the mic is on and sending.',
  facts: ['room-hears', 'mic-green', 'radio-good'],
};
const notMuted: RuledOut = {
  says: 'With the pack on mute, he’d be silent in the room as well. His voice comes out of the speakers.',
  facts: ['room-hears', 'mic-green', 'radio-good'],
};
const notMutedThere: RuledOut = {
  says: 'The call’s own list of people shows his mic as on.',
  facts: ['call-mic-on', 'own-mic-heard'],
};
const theirEnd: RuledOut = {
  says: 'All nine lost him at once. Nine computers don’t turn themselves down together.',
  facts: ['all-students'],
};

export const ticket: Ticket = {
  id: 'silent-mic',
  number: 12,
  title: 'Remote students can’t hear me',
  group: 'classroom',
  skills: ['Classroom audio'],
  caller: { name: 'Marcus', role: 'Course coordinator' },
  again: 'They can see me, but they can’t hear me. The people in the room are waiting too.',
  chainIntro: 'For the remote students to hear Marcus, each of these has to work',

  clock: {
    minutes: 10,
    running: [
      { topic: 'sound.tried', what: 'spare', works: true },
      { topic: 'sound.tried', what: 'own mic', works: true },
      { topic: 'sound.heard', voice: 'clear' },
    ],
    first: 'Let the students hear him some other way first',
    ways: ['spare-mic', 'own-mic'],
    started: 'They can hear me now. I’ll make a start, and you carry on.',
    late: 'I’ll type to them until you’re done. Keep going.',
  },

  steps: [
    {
      id: 'live',
      label: 'The mic is on',
      term: 'Battery and mute',
      about:
        'The mic clips to a collar. Its wire goes to a small pack on the belt, with a battery, a light and a mute switch.',
      checks: [
        {
          id: 'mic-light',
          label: 'Look at the mic’s light and its switch',
          action: { do: 'look', at: 'sound/mic' },
          hint: 'The pack on his belt has a light. What does it say?',
          why: 'It’s the cheapest look in the room, and the light has a different colour for ready, muted and low.',
        },
        {
          id: 'mic-power',
          label: 'Hold the mic’s power button',
          action: { do: 'look', at: 'sound/mic/power' },
          hint: 'A dark light has two explanations. What would tell them apart?',
          why: 'A mic that was only switched off comes on and stays on. One with a flat battery can’t.',
        },
        {
          id: 'spare-mic',
          label: 'Lend Marcus the spare mic for now',
          action: { do: 'look', at: 'sound/mic/spare' },
          why: 'The spare goes the same way as his: receiver, mixer, laptop, call. If it gets through, everything that the two share works.',
        },
      ],
    },
    {
      id: 'radio',
      label: 'The receiver hears it',
      term: 'Radio',
      about:
        'The pack sends his voice by radio to a receiver in the lectern. The receiver shows two things: how strong the signal is, and whether there’s any sound in it.',
      checks: [
        {
          id: 'receiver',
          label: 'Watch the receiver while Marcus talks',
          action: { do: 'look', at: 'sound/receiver' },
          hint: 'Which box in the lectern would know if the mic is sending anything?',
          why: 'Bars with no sound means the radio works and the voice is missing: look for mute, and then at the mic’s wire. No bars means nothing arrives: the mic is off, flat, or on another channel.',
        },
      ],
    },
    {
      id: 'mixer',
      label: 'The mixer passes it on',
      term: 'Send',
      about:
        'The mixer has two rows of knobs. TO SPEAKERS decides what the room hears, and TO LAPTOP what the call gets. The second kind is called a send.',
      checks: [
        {
          id: 'speakers',
          label: 'Ask the back row if his voice comes out of the speakers',
          action: { do: 'look', at: 'sound/speakers' },
          hint: 'Where does his voice go in two directions at once?',
          why: 'The sound splits in two at the mixer. If the speakers have his voice, everything before the split works.',
        },
        {
          id: 'mixer',
          label: 'Read the mixer’s levels while Marcus talks',
          action: { do: 'look', at: 'sound/mixer' },
          hint: 'The mixer has a separate knob for each place it sends his voice to.',
          why: 'A meter shows what comes in, and the knobs show what goes out, and where to.',
        },
      ],
    },
    {
      id: 'laptop',
      label: 'The laptop gets it',
      term: 'Input level',
      about:
        'To the laptop, the whole mixer is one microphone, called Room 12 (USB). Windows shows a level for every microphone it knows about.',
      checks: [
        {
          id: 'levels',
          label: 'Watch the laptop’s sound settings while Marcus talks',
          action: { do: 'look', at: 'sound/laptop/levels' },
          hint: 'How could you see whether the laptop hears him, without asking the call?',
          why: 'It splits what’s left. If the level moves, the room has done its part and the call hasn’t.',
        },
      ],
    },
    {
      id: 'call',
      label: 'The call uses it',
      term: 'Call settings',
      about:
        'A call app makes a choice of its own. It can be listening to a different microphone from the one you have in mind, and it doesn’t say so.',
      checks: [
        {
          id: 'call-settings',
          label: 'Open the call’s sound settings',
          action: { do: 'look', at: 'sound/laptop/call' },
          hint: 'The laptop knows several microphones. Which one is the call using?',
          why: 'It names the microphone that the students are hearing.',
        },
        {
          id: 'people',
          label: 'Open the list of people in the call',
          action: { do: 'look', at: 'sound/laptop/people' },
          why: 'A call has a mute button of its own, and the room would never notice. The list shows whose mic is off.',
        },
        {
          id: 'own-mic',
          label: 'Switch the call to the laptop’s own mic for now, with Marcus beside it',
          action: { do: 'look', at: 'sound/laptop/own-mic' },
          why: 'It goes round everything in the room. If they hear him, the call works, and so does their end.',
        },
        {
          id: 'ask-students',
          label: 'Ask the students what they hear',
          action: { do: 'look', at: 'sound/students' },
          why: '“They can’t hear me” can mean silence, or a voice too faint to follow. Those are different faults.',
        },
        {
          id: 'rejoin',
          label: 'Leave the call and join again',
          action: { do: 'look', at: 'sound/laptop/rejoin' },
          why: 'Everybody’s first idea. It helps when the call itself is stuck. It also takes the longest, and the app comes back with the same settings.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'room',
      text: 'Can the people in the room hear you through the speakers?',
      why: 'One question cuts the chain in half. The speakers and the call share the mic, the receiver and the way into the mixer. After that they part.',
    },
    {
      id: 'who',
      text: 'Is it all of the students, or one or two?',
      why: 'One student points to that student’s computer. All of them points to this room.',
    },
    {
      id: 'when',
      text: 'When could they last hear you?',
      why: 'If it used to work, something changed since. It might be something that runs out.',
    },
    {
      id: 'changed',
      text: 'Has anything been different today?',
      why: 'It’s a lead, so check it before you believe it.',
    },
  ],

  facts: [
    {
      id: 'all-students',
      note: 'None of the nine students can hear him',
      means: 'When it’s all of them, look at what they share: this room, and this call.',
    },
    {
      id: 'used-headset',
      note: 'Marcus used a headset with this laptop this morning',
      means: 'A call app can remember what it used, and it may still be there.',
    },
    {
      id: 'sound-person',
      note: 'Somebody else ran the sound in this room last night',
      means: 'So the knobs may not be where they usually are.',
    },
    {
      id: 'worn-all-week',
      note: 'The clip-on mic has been used in every class this week',
      means: 'Its batteries have had a lot of use.',
    },

    {
      id: 'room-hears',
      note: 'His voice comes out of the room’s speakers',
      means:
        'So the mic, the receiver and the way into the mixer all work. If the call has lost him, that’s further on.',
      highlight: 'It comes out of them',
      when: [{ topic: 'sound.speakers', voice: true }],
      shows: { step: 'radio', state: 'working' },
    },
    {
      id: 'room-silent',
      note: 'His voice doesn’t come out of the room’s speakers either',
      means:
        'It’s a small room, so nobody noticed. The speakers and the call have lost him together, so look at the part they share.',
      highlight: 'It doesn’t come out of them',
      when: [{ topic: 'sound.speakers', voice: false }],
    },

    {
      id: 'mic-green',
      note: 'The mic’s light is green',
      means: 'It’s on, it isn’t muted, and its battery isn’t low.',
      highlight: 'Green',
      when: [{ topic: 'sound.mic', light: 'Green' }],
      shows: { step: 'live', state: 'working' },
    },
    {
      id: 'mic-amber',
      note: 'The mic’s light is amber',
      means: 'It’s on, and it’s muted.',
      highlight: 'Amber',
      when: [{ topic: 'sound.mic', light: 'Amber' }],
    },
    {
      id: 'mic-dark',
      note: 'The mic’s light is off',
      means:
        'Either it’s switched off or it has nothing left to run on. The power button would tell you which.',
      highlight: 'Dark',
      when: [{ topic: 'sound.mic', light: 'Dark' }],
    },
    {
      id: 'power-ok',
      note: 'The mic comes on and stays on',
      means: 'So it has a battery that works.',
      when: [{ topic: 'sound.power', starts: true }],
    },
    {
      id: 'power-red',
      note: 'The mic blinks red, and goes dark again',
      means: 'It tries to start and can’t. A mic that was only switched off would have come on.',
      highlight: 'It blinks red',
      when: [{ topic: 'sound.power', starts: false }],
      shows: { step: 'live', state: 'broken' },
    },

    {
      id: 'radio-good',
      note: 'The receiver has a strong signal, with sound in it',
      means: 'The mic is sending, and his voice gets as far as the lectern.',
      highlight: '5 bars of 5',
      when: [{ topic: 'sound.receiver', radio: true, sound: true }],
      shows: { step: 'radio', state: 'working' },
    },
    {
      id: 'radio-silent',
      note: 'The receiver has a signal, with no sound in it',
      means:
        'The mic is on and says nothing. That’s what mute looks like, or a loose wire on the mic.',
      when: [{ topic: 'sound.receiver', radio: true, sound: false }],
    },
    {
      id: 'radio-none',
      note: 'The receiver gets no radio signal',
      means:
        'A muted mic would still show bars. Nothing arrives from this one, so go back to the mic itself.',
      highlight: 'No bars',
      when: [{ topic: 'sound.receiver', radio: false }],
      fails: 'radio',
    },

    {
      id: 'mixer-sends',
      note: 'The mixer gets his voice, and TO LAPTOP is up for his mic',
      means: 'So it passes him on to the laptop.',
      highlight: 'Clip-on mic, TO LAPTOP',
      when: [{ topic: 'sound.mixer', arrives: true, sends: true }],
      shows: { step: 'mixer', state: 'working' },
    },
    {
      id: 'mixer-zero',
      note: 'The mixer gets his voice, and TO LAPTOP is at 0 for his mic',
      means:
        'The room still hears him, because TO SPEAKERS is a separate knob. Nothing of him goes to the laptop. The call’s own row is meant to be at 0 there: it keeps the students from hearing themselves.',
      highlight: 'Clip-on mic, TO LAPTOP',
      when: [{ topic: 'sound.mixer', arrives: true, sends: false }],
      shows: { step: 'mixer', state: 'broken' },
    },
    {
      id: 'mixer-quiet',
      note: 'Nothing from his mic reaches the mixer',
      means: 'The knobs have nothing to pass on, wherever they’re set. Look earlier.',
      highlight: 'Clip-on mic, coming in',
      when: [{ topic: 'sound.mixer', arrives: false }],
      fails: 'mixer',
    },

    {
      id: 'level-moves',
      note: 'The laptop hears him on Room 12 (USB)',
      means: 'The room has done its part. What’s left is what the call does with it.',
      highlight: 'Room 12 (USB)',
      when: [{ topic: 'sound.levels', room: true }],
      shows: { step: 'laptop', state: 'working' },
    },
    {
      id: 'level-still',
      note: 'Room 12 (USB) is there on the laptop, and stays still while he talks',
      means:
        'The cable is in, or the laptop wouldn’t list it. But nothing comes through. The call can’t send what the laptop doesn’t get.',
      highlight: 'Room 12 (USB)',
      when: [{ topic: 'sound.levels', room: false }],
      fails: 'laptop',
    },

    {
      id: 'call-right',
      note: 'The call is listening to Room 12 (USB)',
      means: 'That’s the right one. It would send whatever arrives there.',
      highlight: 'Room 12 (USB)',
      when: [{ topic: 'sound.call', mic: 'Room 12' }],
      shows: { step: 'call', state: 'working' },
    },
    {
      id: 'call-headset',
      note: 'The call is listening to a headset',
      means:
        'The headset is in his bag, still switched on. The students get what that microphone hears, which is nothing.',
      highlight: 'Headset (Bluetooth)',
      when: [{ topic: 'sound.call', mic: 'Headset' }],
      shows: { step: 'call', state: 'broken' },
    },
    {
      id: 'call-laptop',
      note: 'The call is listening to the laptop’s own mic',
      means: 'It hears whoever is nearest the lectern, and the room around them.',
      highlight: 'The laptop’s own',
      when: [{ topic: 'sound.call', mic: 'Laptop' }],
    },

    {
      id: 'spare-heard',
      note: 'The students hear him through the spare mic',
      means:
        'It goes the same way: receiver, mixer, laptop, call. So everything the two share works, and what’s left is his own mic, or its knobs.',
      highlight: 'Marcus, clearly',
      when: [{ topic: 'sound.tried', what: 'spare', works: true }],
      shows: { step: 'call', state: 'working' },
    },
    {
      id: 'spare-silent',
      note: 'The students can’t hear the spare mic either',
      means: 'Two mics and one result, so look at what the two share.',
      highlight: 'Still nothing',
      when: [{ topic: 'sound.tried', what: 'spare', works: false }],
    },
    {
      id: 'own-mic-heard',
      note: 'The students hear him through the laptop’s own mic',
      means:
        'So the call can carry a voice, and their end is fine. It’ll do for now, as long as he stays beside the laptop.',
      highlight: 'Marcus, clearly',
      when: [{ topic: 'sound.tried', what: 'own mic', works: true }],
    },
    {
      id: 'call-mic-on',
      note: 'The call shows his mic as on',
      means:
        'Nobody has pressed mute in the call. It doesn’t say whether any sound is arriving, or from which microphone.',
      highlight: 'Mic on',
      when: [{ topic: 'sound.people', muted: false }],
    },
    {
      id: 'rejoin-nothing',
      note: 'Joining the call again changed nothing',
      means: 'It came back with the settings it had.',
      when: [{ topic: 'sound.rejoined', helped: false }],
    },

    {
      id: 'students-silence',
      note: 'The students get nothing at all from the room',
      means: 'It isn’t faint or broken up. No sound is being sent.',
      highlight: 'Nothing at all',
      when: [{ topic: 'sound.heard', voice: 'nothing' }],
    },
    {
      id: 'students-far',
      note: 'The students hear him, but he sounds far away',
      means:
        'They’re hearing the laptop’s own mic, on the lectern, and not the one on his collar. It hears the room’s speakers too, so the students get their own voices back.',
      highlight: 'far away',
      when: [{ topic: 'sound.heard', voice: 'far away' }],
    },
    {
      id: 'students-hear',
      note: 'The students hear him clearly',
      means: 'It works for the people it failed for.',
      highlight: 'Clear',
      when: [{ topic: 'sound.heard', voice: 'clear' }],
      shows: { step: 'call', state: 'working' },
    },
  ],

  decoys: [
    { id: 'muted', label: 'The clip-on mic is on mute' },
    { id: 'muted-in-call', label: 'He’s muted in the call' },
    { id: 'usb-cable', label: 'The cable from the mixer to the laptop has come out' },
    { id: 'their-end', label: 'The students’ own computers are turned down' },
  ],

  fixes: [
    {
      id: 'room-mic',
      label: 'Set the call’s microphone to Room 12 (USB)',
      actions: [{ do: 'set', thing: 'sound/laptop', control: 'microphone', to: 'Room 12' }],
      risk: 'Very little. The students hear whatever that mic hears, from this moment on, so tell him first.',
      undo: 'Choose the microphone it had.',
    },
    {
      id: 'send-up',
      label: 'Turn his mic up in the mixer’s TO LAPTOP row',
      actions: [{ do: 'set', thing: 'sound/mixer', control: 'mic to laptop', to: '7' }],
      risk: 'Too far up, and his voice distorts for the students. Bring it up slowly, and watch the laptop’s level as you do.',
      undo: 'Turn it back down.',
    },
    {
      id: 'batteries',
      label: 'Put fresh batteries in his mic',
      actions: [{ do: 'set', thing: 'sound/mic', control: 'batteries', to: 'fresh' }],
      risk: 'Nothing. Take the old ones out of the room, so that nobody tries them again.',
      undo: 'There’s nothing to undo.',
    },
    {
      id: 'stay-on-laptop',
      label: 'Leave the call on the laptop’s own mic',
      actions: [{ do: 'set', thing: 'sound/laptop', control: 'microphone', to: 'Laptop' }],
      risk: 'The students lose him every time he walks away from the lectern. And they hear themselves, because this mic also hears the room’s speakers.',
      undo: 'Choose the microphone it had.',
    },
  ],

  healthy: {
    now: '2027-02-04T09:50',
    sound: {
      ...classroom,
      owner: 'Marcus',
      headset: true,
      back: 'Eight people, with notebooks',
    },
  },

  shift: {
    place: 'room 12',
    chases: 'It’s Marcus. I’m typing to them in the chat, and they’re all looking at me.',
  },

  goal: [
    {
      label: 'Ask the students if they can hear Marcus',
      why: 'They’re the ones who couldn’t. If you gave him something to be going on with, take that away first, or that’s what you’d be testing.',
      action: { do: 'look', at: 'sound/students' },
      expect: { topic: 'sound.heard', voice: 'clear' },
    },
    {
      label: 'Ask the back row if they hear him through the speakers',
      why: 'The people in the room need him too, and a change for the call mustn’t cost them anything.',
      action: { do: 'look', at: 'sound/speakers' },
      expect: { topic: 'sound.speakers', voice: true },
    },
  ],

  causes: [
    {
      id: 'wrong-mic',
      round: 'guided',
      label: 'The call is listening to a different microphone',
      breaks: 'call',
      says: 'They can see me, but they can’t hear a thing. I’m covering for Dana, and it starts at ten.',
      thanks: 'They’re all nodding. It was listening to my bag, then.',
      stuck: {
        many: 'some',
        by: 10,
        says: 'Nine remote students couldn’t hear a word, and the class was due in 10 minutes.',
      },
      answers: {
        room: {
          says: 'Oh yes. The back row says it’s almost too loud.',
          facts: ['room-hears'],
        },
        who: { says: 'All nine of them. They’re pointing at their ears.', facts: ['all-students'] },
        when: { says: 'Last Thursday was fine. Same room, same laptop.' },
        changed: {
          says: 'Not in here. I did take a call on this laptop first thing, at my desk, with my headset on. That’s in my bag now, and I picked the room’s speakers again so I could hear them.',
          facts: ['used-headset'],
        },
      },
      change: (world) => {
        need(world.sound, 'sound').call.mic = 'Headset';
      },
      path: [
        { ask: 'room' },
        { ask: 'who' },
        { mark: 'radio', as: 'working' },
        { check: 'levels' },
        { mark: 'laptop', as: 'working' },
        { check: 'call-settings' },
        { mark: 'call', as: 'broken' },
      ],
      provenBy: [['call-headset']],
      doubts: { 'call-headset': 'Which microphone are the students hearing?' },
      notThese: {
        'send-down': {
          says: 'The laptop hears him on Room 12 (USB), so the mixer is sending.',
          facts: ['level-moves', 'mixer-sends'],
        },
        'flat-battery': micSends,
        muted: notMuted,
        'muted-in-call': notMutedThere,
        'usb-cable': {
          says: 'Room 12 (USB) moves on the laptop while he talks, so the cable is in.',
          facts: ['level-moves'],
        },
        'their-end': theirEnd,
      },
      solvedBy: [['room-mic']],
      notYet: [
        {
          after: 'stay-on-laptop',
          says: 'They get something now, and their own voices with it. It’s the laptop’s own mic, on the lectern. The one on his collar is still not the one the call uses.',
        },
      ],
      writeUp: {
        cause:
          'The call was still using the headset from Marcus’s last call, which was in a bag. The room’s own mic worked all along, and nobody was listening to it.',
        fix: 'Chose Room 12 (USB) as the call’s microphone, and asked the students if they could hear.',
        prevent:
          'Put a one-minute sound check on the lectern card: before class, use the call app’s test and see which microphone it names.',
        mention: [
          'The room could hear him, which cleared half the chain',
          'The call names its own microphone',
          'A check before class that would have shown it',
        ],
      },
    },
    {
      id: 'send-down',
      round: 'hints',
      label: 'The mixer isn’t sending his mic to the laptop',
      breaks: 'mixer',
      says: 'They can see me, but they can’t hear a thing. We’re due to start at ten.',
      thanks: 'Thumbs up from all of them. I’d never have thought of a knob.',
      stuck: {
        many: 'some',
        by: 10,
        says: 'Nine remote students couldn’t hear a word, and the class was due in 10 minutes.',
      },
      answers: {
        room: { says: 'Yes, they say I’m loud and clear.', facts: ['room-hears'] },
        who: { says: 'All nine. Not one of them gets a word.', facts: ['all-students'] },
        when: { says: 'Yesterday morning. It was perfect.' },
        changed: {
          says: 'There was a guest speaker in here last night. I think they brought somebody to do the sound.',
          facts: ['sound-person'],
        },
      },
      change: (world) => {
        need(world.sound, 'sound').mixer.laptop.mic = 0;
      },
      path: [
        { ask: 'room' },
        { ask: 'changed' },
        { check: 'levels' },
        { check: 'mixer' },
        { mark: 'mixer', as: 'broken' },
      ],
      provenBy: [['mixer-zero']],
      doubts: { 'mixer-zero': 'Where does his voice stop?' },
      notThese: {
        'wrong-mic': {
          says: 'The call is listening to Room 12 (USB), and that’s the right one. Nothing arrives there.',
          facts: ['call-right'],
        },
        'flat-battery': micSends,
        muted: notMuted,
        'muted-in-call': notMutedThere,
        'usb-cable': {
          says: 'The mixer has nothing of him for that cable to carry. And the laptop still lists Room 12 (USB), so the cable is in.',
          facts: ['mixer-zero', 'level-still', 'spare-heard'],
        },
        'their-end': theirEnd,
      },
      solvedBy: [['send-up']],
      notYet: [
        {
          after: 'stay-on-laptop',
          undo: true,
          says: 'They get something now, but from the laptop’s own mic, on the lectern. The one on his collar still doesn’t reach the laptop.',
        },
      ],
      writeUp: {
        cause:
          'On the mixer, the clip-on mic was turned down to 0 for the laptop. It has a separate knob for the speakers, so the room heard Marcus and the call didn’t.',
        fix: 'Turned it up to 7 in the TO LAPTOP row while watching the laptop’s level, and asked the students.',
        prevent:
          'Mark the usual position of each knob with a dot of tape, and add “knobs at their marks” to the check after an event.',
        mention: [
          'The speakers and the laptop have separate knobs',
          'The laptop had the right microphone, with nothing on it',
          'How the next person will know where the knobs belong',
        ],
      },
    },
    {
      id: 'flat-battery',
      round: 'solo',
      label: 'The mic’s battery is flat',
      breaks: 'live',
      says: 'They can see me, but they can’t hear a thing. I’ve got ten minutes.',
      thanks: 'There we go. And now I can hear myself in the room, too.',
      stuck: {
        many: 'some',
        by: 10,
        says: 'Nine remote students couldn’t hear a word, and the class was due in 10 minutes.',
      },
      answers: {
        room: {
          says: 'Now you mention it, no. It’s only eight people and I talk loudly, so I hadn’t noticed.',
          facts: ['room-silent'],
        },
        who: { says: 'All nine, from the first minute.', facts: ['all-students'] },
        when: {
          says: 'Yesterday. I’ve worn it for every class this week, and it’s been perfect.',
          facts: ['worn-all-week'],
        },
        changed: { says: 'Nothing. I clipped it on, and here we are.' },
      },
      change: (world) => {
        need(world.sound, 'sound').mic.battery = 'flat';
      },
      path: [
        { ask: 'room' },
        { ask: 'when' },
        { check: 'receiver' },
        { check: 'mic-light' },
        { check: 'mic-power' },
        { mark: 'live', as: 'broken' },
      ],
      provenBy: [['power-red']],
      doubts: { 'power-red': 'Is the mic off because someone switched it off?' },
      notThese: {
        'wrong-mic': {
          says: 'The call is listening to Room 12 (USB). And a setting in the call couldn’t silence the room’s own speakers.',
          facts: ['call-right', 'room-silent'],
        },
        'send-down': {
          says: 'His voice never gets as far as the mixer, and the room’s speakers are silent too.',
          facts: ['mixer-quiet', 'room-silent', 'radio-none'],
        },
        'muted-in-call': {
          says: 'The call shows his mic as on. And a mute button there couldn’t silence the room’s own speakers.',
          facts: ['call-mic-on', 'room-silent'],
        },
        muted: {
          says: 'A muted mic has an amber light, and the receiver still gets its signal. This one has neither.',
          facts: ['mic-dark', 'radio-none', 'power-red'],
        },
        'usb-cable': {
          says: 'The room’s speakers don’t need that cable, and they’ve lost him too.',
          facts: ['room-silent', 'spare-heard'],
        },
        'their-end': theirEnd,
      },
      solvedBy: [['batteries']],
      notYet: [
        {
          after: 'stay-on-laptop',
          undo: true,
          says: 'The students get something now, from the laptop’s own mic. His own is still silent, and the back row still hears him only through the air.',
        },
      ],
      writeUp: {
        cause:
          'The batteries in the clip-on mic were flat after a week of classes. The room’s speakers had lost Marcus too, and in a small room nobody noticed.',
        fix: 'Put in fresh batteries. The light went green, the receiver got its signal back, and the students and the back row both heard him.',
        prevent:
          'Look at the mic’s light before every class. Change the batteries on Mondays and Wednesdays, whether or not they’re flat, and keep a set in the lectern.',
        mention: [
          'The room had gone silent too',
          'The receiver had no signal, which isn’t what mute looks like',
          'Batteries that are changed on set days, not when they run out',
        ],
      },
    },
  ],

  sources: [
    {
      title: 'Classroom troubleshooting tips, Austin Peay State University',
      url: 'https://govstech.apsu.edu/TDClient/2071/Portal/KB/PrintArticle?ID=169193',
      checks:
        'Look at the mic’s battery and switch first, and then at the receiver’s bars while someone talks',
    },
    {
      title: 'Microphone, One Button Studio support, Penn State',
      url: 'https://sites.psu.edu/onebuttonsupport/components/microphone/',
      checks:
        'A meter that stays still means a channel that’s turned down or a dead battery. Going round the room’s mic and mixer shows which side the fault is on',
    },
    {
      title: 'Troubleshooting wireless dropouts, Shure',
      url: 'https://www.shure.com/en-US/insights/troubleshooting-wireless-dropouts-10-simple-steps',
      checks:
        'Signal and sound are two separate things on a receiver, and each points somewhere else',
    },
    {
      title: 'Wireless microphone quick guide, Evergreen State College',
      url: 'https://helpwiki.evergreen.edu/wiki/index.php/Shure_Wireless_Microphone_Quick_Guide',
      checks: 'Green is ready, amber is muted, red is low, and flashing red at the start is flat',
    },
    {
      title: 'Audio: default device settings (Windows 11), UW–Madison',
      url: 'https://kb.wisc.edu/smph/161968',
      checks: 'On the Recording tab, the level beside a working microphone moves',
    },
    {
      title: 'Microphone is not picking up audio in a VoIP session, Webex',
      url: 'https://help.webex.com/en-us/article/WBX16596/Microphone-is-not-Picking-up-Audio-in-Voice-Over-Internet-Protocol-VoIP-Session',
      checks:
        'A call app keeps a microphone and a mute of its own, and its list of people shows who’s muted',
    },
  ],
};
