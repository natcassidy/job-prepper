import type { RuledOut, Ticket } from '../engine/contract';
import { need } from '../engine/need';
import { classroom } from './shared/classroom';

/**
 * SPOILERS: this file holds the answers.
 *
 * Whoever hears the echo isn't causing it. One test splits the causes: mute the room's mics, and have
 * a student talk. How the sound travels is in `src/world/sound.ts`, and what each part shows is in
 * `src/world/things/sound.ts`.
 */

const notTheirs: RuledOut = {
  says: 'With the others muted, whoever talks still hears themselves. So no student’s computer is sending it back.',
  facts: ['hold-same', 'all-students'],
};
const cancels: RuledOut = {
  says: 'It’s on. The mixer’s own screen says so.',
  facts: ['cancel-on'],
};
const notSlow: RuledOut = {
  says: 'A slow connection makes a voice late, or breaks it up. It doesn’t send it back to the person who’s talking.',
  facts: ['students-echo', 'all-students'],
};
const nobodyElse: RuledOut = {
  says: 'Nothing else in this room is in the call.',
  facts: ['no-other', 'people-one'],
};
const roomMic: RuledOut = {
  says: 'The call is listening to Room 12 (USB), which is the room’s own mics.',
  facts: ['call-right'],
};
const sendsNothing = (muted: string): RuledOut => ({
  says: 'The mixer sends nothing of the call to the laptop, so it can’t be handing it back.',
  facts: ['return-zero', muted],
});

export const ticket: Ticket = {
  id: 'echo',
  number: 11,
  title: 'Remote students hear themselves',
  group: 'classroom',
  skills: ['Classroom audio'],
  caller: { name: 'Dana', role: 'Instructor' },
  again:
    'My online students hear themselves again, a second after they talk. Is it their computers?',
  chainIntro: 'For the remote students not to hear themselves, each of these has to be true',
  places: true,

  clock: {
    minutes: 10,
    running: [
      { topic: 'sound.tried', what: 'hold', works: true },
      { topic: 'sound.heard', echo: 'none', muted: false },
    ],
    first: 'Find a way for the class to start with the echo still there',
    ways: ['hold'],
    started: 'All right, I’ve started. Take your time with the rest.',
    late: 'I’m starting. They’ll type their questions until you’re done.',
  },

  steps: [
    {
      id: 'theirs',
      label: 'The students’ computers are fine',
      term: 'The far end',
      about:
        'An echo has been somewhere and come back. A computer doesn’t play you your own voice, so something at another end picked it up and returned it.',
      checks: [
        {
          id: 'hold',
          label: 'Have the students stay muted unless they’re talking',
          action: { do: 'look', at: 'sound/students/hold' },
          hint: 'What if only one student’s mic were open at a time?',
          why: 'It does two things. With one voice at a time, the class can start. And if the echo is still there for the one student who isn’t muted, no other student’s mic is making it.',
        },
        {
          id: 'headphones',
          label: 'Ask one student to put headphones on, and talk',
          action: { do: 'look', at: 'sound/students/headphones' },
          why: 'It’s what people try first, and it’s good advice for a different fault. Headphones stop that student’s mic from hearing the others. They can’t stop what comes back from here.',
        },
        {
          id: 'ask-students',
          label: 'Ask the students what they hear',
          action: { do: 'look', at: 'sound/students' },
          why: 'You can’t hear an echo from this side. The only people who can tell you about it are the ones who have it.',
        },
      ],
    },
    {
      id: 'once',
      label: 'Only the room’s speakers play the call',
      term: 'Devices',
      about:
        'The room’s mixer knows what it sends to its own speakers, and takes that out of what the mics hear. It knows nothing about anything else that plays the call.',
      checks: [
        {
          id: 'people',
          label: 'Open the list of people in the call',
          action: { do: 'look', at: 'sound/laptop/people' },
          why: 'It lists everyone who has joined, and whether their mic is on. It doesn’t say where they’re sitting, or whether their speakers are on.',
        },
        {
          id: 'back-row',
          label: 'Walk to the back, and see which laptops have the call open',
          action: { do: 'look', at: 'sound/back' },
          hint: 'What else in this room could be playing the students’ voices?',
          why: 'Two devices in one room is a very common way to get an echo. A muted mic doesn’t make a laptop harmless, because it’s the speakers that matter here.',
        },
      ],
    },
    {
      id: 'mic',
      label: 'The call listens to the room’s own mics',
      term: 'Call settings',
      about:
        'The call app chooses its microphone and its speakers separately. It works best when both are the room’s, because one box then knows what’s played and what’s heard.',
      checks: [
        {
          id: 'call-settings',
          label: 'Open the call’s sound settings',
          action: { do: 'look', at: 'sound/laptop/call' },
          hint: 'The call has two settings for sound. Do they belong together?',
          why: 'It names the microphone and the speakers that the call uses. If one of them isn’t the room’s, the mixer can’t do its part.',
        },
        {
          id: 'rejoin',
          label: 'Leave the call and join again',
          action: { do: 'look', at: 'sound/laptop/rejoin' },
          why: 'Everybody’s first idea. It takes the longest, and the app comes back with the same settings.',
        },
      ],
    },
    {
      id: 'cancels',
      label: 'The mixer cleans up what its mics hear',
      term: 'Echo cancelling',
      about:
        'The mics hear the speakers, always. The mixer takes that back out, a bit like comparing a file with a known copy and keeping only the difference.',
      checks: [
        {
          id: 'mixer',
          label: 'Read the mixer’s levels and settings',
          action: { do: 'look', at: 'sound/mixer' },
          hint: 'The mixer shows what goes to the speakers, what goes to the laptop, and whether it cancels echo.',
          why: 'It says whether echo cancelling is on. The rows for TO LAPTOP say what the call gets from this room.',
        },
      ],
    },
    {
      id: 'return',
      label: 'The call isn’t sent back to itself',
      term: 'Mix-minus',
      about:
        'What goes back to a call should be everything in the room, minus the call. If the call is in there too, everyone gets their own voice returned.',
      checks: [
        {
          id: 'mics-muted',
          label: 'Mute the room’s mics, and have a student talk',
          action: { do: 'look', at: 'sound/mixer/muted' },
          hint: 'Take the mics out of it for a minute. What does the student hear then?',
          why: 'One test, and three possible answers. The echo stops: it came in through the mics. It goes on, and Dana falls silent: it was never in the air. It goes on, and they still hear Dana: the call has another mic.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'who',
      text: 'Is it all of them, or one or two?',
      why: 'If one student’s computer sent the sound back, that student would be the one who doesn’t hear it. So who hears it says a lot about where it is.',
    },
    {
      id: 'you',
      text: 'Do you hear an echo of yourself?',
      why: 'Whoever hears it isn’t causing it. The answer tells you which end to look at.',
    },
    {
      id: 'sound',
      text: 'How do you sound to them?',
      why: 'It’s a clue about which microphone they’re hearing.',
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
      note: 'All nine hear it. Whoever talks hears themselves, and the rest hear that student twice',
      means:
        'If it came from one student’s computer, that student wouldn’t hear it. They all do, so look at what they share: this room.',
    },
    {
      id: 'dana-fine',
      note: 'Dana doesn’t hear an echo',
      means:
        'So nothing at the students’ end sends sound back. Their voices come into this room, and leave it again.',
    },
    {
      id: 'dana-twice',
      note: 'Dana hears a second Dana in the room, a beat behind',
      means:
        'A call never plays you your own voice. So something in this room is in the call as somebody else, and it plays everyone but its owner.',
    },
    {
      id: 'sounds-twice',
      note: 'The students hear Dana twice, the second time fainter',
      means:
        'The mic on Dana’s collar sends that voice once. So the mics pick it up again a moment later, from something else.',
    },
    {
      id: 'sounds-clear',
      note: 'Dana sounds clear to the students',
      means: 'So they’re probably hearing the mic that Dana wears.',
    },
    {
      id: 'sounds-far',
      note: 'Dana sounds far away to the students',
      means: 'Dana’s own mic is on a collar, close by. Is that the one they’re hearing?',
    },
    {
      id: 'sitting-in',
      note: 'Marcus is sitting in today',
      means: 'That’s one thing that’s different. Whether it matters is for you to see.',
    },
    {
      id: 'joined-early',
      note: 'Dana joined the call before plugging in the room’s cable',
      means: 'The app had to choose from what was there at the time.',
    },
    {
      id: 'recorded',
      note: 'Yesterday’s class was recorded in here, and Marcus turned something up afterwards',
      means: 'So the mixer may not be how it usually is.',
    },

    {
      id: 'hold-same',
      note: 'With the other students muted, the one who talks still hears an echo',
      means:
        'No other student’s mic is open, so none of their computers is sending it back. The only microphones left are in this room.',
      highlight: 'still hears themselves',
      when: [{ topic: 'sound.hold', echo: true }],
      shows: { step: 'theirs', state: 'working' },
    },
    {
      id: 'headphones-same',
      note: 'With headphones on, the student still hears it',
      means: 'So it isn’t that student’s own speakers. Headphones for everyone wouldn’t cure this.',
      when: [{ topic: 'sound.headphones', echo: true }],
    },
    {
      id: 'students-echo',
      note: 'Their own voices come back a moment later',
      means: 'It’s a whole voice, returned. It’s late because it has been through the call twice.',
      highlight: 'Comes back',
      when: [{ topic: 'sound.heard', echo: 'clear' }],
    },
    {
      id: 'students-quieter',
      note: 'The echo is quieter, and it’s still there',
      means: 'Less of it gets into the mic. It’s the same fault.',
      highlight: 'only quieter',
      when: [{ topic: 'sound.heard', echo: 'quieter' }],
    },
    {
      id: 'students-none',
      note: 'The students don’t hear themselves',
      means: 'That comes from the people who had the echo, so it counts.',
      highlight: 'Doesn’t come back',
      when: [{ topic: 'sound.heard', echo: 'none', muted: false }],
    },
    {
      id: 'students-muted',
      note: 'The students can’t say anything',
      means: 'There’s no echo, because there’s nothing left to echo.',
      highlight: 'all muted',
      when: [{ topic: 'sound.heard', muted: true }],
    },

    {
      id: 'people-one',
      note: 'Nobody in this room is in the call, apart from Dana',
      means: 'So there’s one device here, and it plays the call through the room’s speakers.',
      when: [{ topic: 'sound.people', fromRoom: 1 }],
      shows: { step: 'once', state: 'working' },
    },
    {
      id: 'people-two',
      note: 'Marcus is in the call as well',
      means:
        'And Marcus is in this room, so there are two devices here in one call. The mic is off on that one. Its speakers may not be.',
      highlight: 'Marcus',
      when: [{ topic: 'sound.people', fromRoom: 2 }],
    },
    {
      id: 'other-laptop',
      note: 'Marcus’s laptop is in the call too, with its sound on',
      means:
        'It plays the whole call into the room, Dana included. The mics hear that, and the mixer can’t be counted on to take it out, because it isn’t what the mixer played.',
      highlight: 'its sound is on',
      when: [{ topic: 'sound.back', guest: true, sound: true }],
      shows: { step: 'once', state: 'broken' },
    },
    {
      id: 'other-quiet',
      note: 'Marcus’s laptop is in the call, with its sound off',
      means: 'It can stay. Nothing comes out of it for the mics to hear.',
      highlight: 'its sound is off',
      when: [{ topic: 'sound.back', guest: true, sound: false }],
      shows: { step: 'once', state: 'working' },
    },
    {
      id: 'no-other',
      note: 'Nobody at the back has the call open',
      means: 'So only the room’s own speakers play it.',
      highlight: 'None',
      when: [{ topic: 'sound.back', guest: false }],
      shows: { step: 'once', state: 'working' },
    },

    {
      id: 'call-right',
      note: 'The call uses Room 12 (USB) for its microphone and its speakers',
      means: 'Both are the room’s, so the mixer knows what’s played and what’s heard.',
      highlight: 'Room 12 (USB)',
      when: [{ topic: 'sound.call', mic: 'Room 12', speakers: 'Room 12' }],
      shows: { step: 'mic', state: 'working' },
    },
    {
      id: 'call-laptop',
      note: 'The call listens to the laptop’s own mic, and plays through the room’s speakers',
      means:
        'The laptop’s mic hears those speakers. This app’s own echo cancelling is off, because the mixer does it, and the mixer only cleans up its own mics.',
      highlight: 'The laptop’s own',
      when: [{ topic: 'sound.call', mic: 'Laptop', speakers: 'Room 12' }],
      shows: { step: 'mic', state: 'broken' },
    },
    {
      id: 'rejoin-nothing',
      note: 'Joining the call again changed nothing',
      means: 'It came back with the settings it had.',
      when: [{ topic: 'sound.rejoined', helped: false }],
    },

    {
      id: 'cancel-on',
      note: 'Echo cancelling is on, for the room’s mics',
      means:
        'It takes out what the mixer’s own speakers play. It can’t take out anything else, and it does nothing for a mic that isn’t plugged into it.',
      highlight: 'Echo cancelling, on the mics',
      when: [{ topic: 'sound.mixer', cancels: true }],
      shows: { step: 'cancels', state: 'working' },
    },
    {
      id: 'return-zero',
      note: 'The mixer doesn’t send the call to the laptop',
      means: 'So nobody gets their voice back by that way.',
      highlight: 'The call, TO LAPTOP',
      when: [{ topic: 'sound.mixer', returns: false }],
      shows: { step: 'return', state: 'working' },
    },
    {
      id: 'return-up',
      note: 'The call is turned up in the mixer’s TO LAPTOP row',
      means:
        'TO LAPTOP is what the call hears. With the call itself in there, everyone gets their own voice returned.',
      highlight: 'The call, TO LAPTOP',
      when: [{ topic: 'sound.mixer', returns: true }],
      shows: { step: 'return', state: 'broken' },
    },
    {
      id: 'muted-stops',
      note: 'With the room’s mics muted, the student hears no echo',
      means:
        'The mixer adds nothing by itself. So the echo comes in through the mics. Either something else in the room is playing the students, or the mixer isn’t taking out its own speakers.',
      highlight: 'Doesn’t hear themselves',
      when: [{ topic: 'sound.muted', echo: false, meter: false }],
      shows: { step: 'return', state: 'working' },
    },
    {
      id: 'muted-far',
      note: 'With the room’s mics muted, the students still hear the room',
      means:
        'Then it isn’t the room’s mics that they’re hearing. The call has a microphone somewhere else.',
      highlight: 'from far away',
      when: [{ topic: 'sound.muted', echo: true, voice: true, meter: false }],
      shows: { step: 'mic', state: 'broken' },
    },
    {
      id: 'muted-meter',
      note: 'With every mic muted, the TO LAPTOP meter still moves when a student talks',
      means:
        'Dana has gone silent, so nothing is coming in from the air. The mixer itself is handing the call its own sound.',
      highlight: 'Moves',
      when: [{ topic: 'sound.muted', meter: true }],
      shows: { step: 'return', state: 'broken' },
    },

    {
      id: 'back-hears',
      note: 'The back row can hear the students',
      means: 'A class goes both ways. A cure that silences the students isn’t one.',
      highlight: 'easy to hear',
      when: [{ topic: 'sound.speakers', students: true }],
    },
    {
      id: 'back-lost',
      note: 'The back row can’t follow the students',
      means: 'They were easy to hear before. Something you changed has cost the room that.',
      when: [{ topic: 'sound.speakers', students: false }],
    },
  ],

  decoys: [
    { id: 'their-computers', label: 'One of the students’ computers is sending the sound back' },
    { id: 'cancel-off', label: 'The mixer’s echo cancelling is switched off' },
    { id: 'slow-internet', label: 'The internet connection is too slow for the call' },
  ],

  fixes: [
    {
      id: 'others-quiet',
      label: 'Have every other laptop in the room turn its sound off',
      actions: [{ do: 'set', thing: 'sound/back', control: 'laptop sound', to: 'off' }],
      risk: 'Nothing is lost. They can still see the call, and they hear it from the room’s speakers.',
      undo: 'Turn it on again.',
    },
    {
      id: 'room-mic',
      label: 'Set the call’s microphone to Room 12 (USB)',
      actions: [{ do: 'set', thing: 'sound/laptop', control: 'microphone', to: 'Room 12' }],
      risk: 'Very little. The students hear whatever the room’s mics hear, from this moment on, so tell Dana first.',
      undo: 'Choose the microphone it had.',
    },
    {
      id: 'return-down',
      label: 'Turn the call down to 0 in the mixer’s TO LAPTOP row',
      actions: [{ do: 'set', thing: 'sound/mixer', control: 'call to laptop', to: '0' }],
      risk: 'If someone turned it up for a reason, such as a recording, they’ll miss it. Find out who.',
      undo: 'Turn it back up.',
    },
    {
      id: 'speakers-down',
      label: 'Turn the students down in the room’s speakers',
      actions: [{ do: 'set', thing: 'sound/mixer', control: 'call to speakers', to: '2' }],
      risk: 'The back row may not hear the students any more.',
      undo: 'Turn them back up.',
    },
    {
      id: 'mute-all',
      label: 'Keep the students muted for the whole class',
      actions: [{ do: 'set', thing: 'sound/students', control: 'muted', to: 'all' }],
      risk: 'Nobody at home can ask a question, or answer one.',
      undo: 'Let them unmute.',
      harm: 'There’s no echo, because nobody at home can say anything. They’re in the class to take part in it.',
    },
  ],

  healthy: {
    now: '2027-03-09T12:50',
    sound: { ...classroom, owner: 'Dana', back: 'Seven students, with notebooks' },
  },

  shift: {
    place: 'room 12',
    chases: 'Dana here. They’ve all gone quiet. Nobody likes hearing themselves.',
  },

  goal: [
    {
      label: 'Ask the students to talk, and what they hear',
      why: 'They’re the ones who had the echo. From this room you can’t tell whether it’s gone.',
      action: { do: 'look', at: 'sound/students' },
      expect: { topic: 'sound.heard', voice: 'clear', echo: 'none', muted: false },
    },
    {
      label: 'Ask the back row if they can hear the students',
      why: 'The quickest ways to stop an echo also stop the students from being heard. Make sure that this one didn’t.',
      action: { do: 'look', at: 'sound/speakers' },
      expect: { topic: 'sound.speakers', students: true },
    },
  ],

  causes: [
    {
      id: 'second-laptop',
      round: 'guided',
      label: 'Another laptop in the room is playing the call',
      breaks: 'once',
      says: 'My online students say they hear themselves, about a second after they talk. Is it their computers?',
      thanks: 'All nine say it’s gone. And I hadn’t even noticed that laptop.',
      stuck: {
        many: 'some',
        by: 10,
        says: 'Nine remote students heard themselves whenever they talked, and the class was due in 10 minutes.',
      },
      answers: {
        who: {
          says: 'All nine. Whoever’s talking hears themselves again, and the rest hear them twice.',
          facts: ['all-students'],
        },
        you: {
          says: 'Not over the call. But there’s a second me in here somewhere, a beat behind.',
          facts: ['dana-twice'],
        },
        sound: {
          says: 'They hear me, and then a fainter me right after. It’s the same with their own voices.',
          facts: ['sounds-twice'],
        },
        changed: {
          says: 'Not that I know of. Marcus is sitting in at the back, but only to watch.',
          facts: ['sitting-in'],
        },
      },
      change: (world) => {
        const sound = need(world.sound, 'sound');
        sound.guest = { whose: 'Marcus', sound: true };
        sound.back = 'Seven students, and Marcus with a laptop open';
      },
      path: [
        { ask: 'who' },
        { ask: 'you' },
        { check: 'hold' },
        { mark: 'theirs', as: 'working' },
        { check: 'mics-muted' },
        { mark: 'return', as: 'working' },
        { check: 'back-row' },
        { mark: 'once', as: 'broken' },
      ],
      provenBy: [['other-laptop']],
      doubts: {
        'other-laptop': 'What in this room is playing the students, apart from its speakers?',
      },
      notThese: {
        'laptop-mic': roomMic,
        'sent-back': sendsNothing('muted-stops'),
        'their-computers': notTheirs,
        'cancel-off': cancels,
        'slow-internet': notSlow,
      },
      solvedBy: [['others-quiet']],
      notYet: [
        {
          after: 'speakers-down',
          undo: true,
          says: 'It did nothing for the echo, so that isn’t the room’s own speakers. And now the back row can’t follow the students. Turn them back up.',
        },
      ],
      writeUp: {
        cause:
          'Marcus had joined the call from a laptop at the back, with its mic off and its sound on. The room’s mics heard the call from it, Dana and the students both, and sent it all back. The mixer can only be counted on to take out what its own speakers play.',
        fix: 'Turned that laptop’s sound off, and left it in the call. Asked the students to talk, and the back row to listen.',
        prevent:
          'Put a line on the lectern card, and say it when a class starts: one device in the room has its sound on, and anyone else joins without.',
        mention: [
          'The people who hear the echo aren’t the ones who cause it',
          'A muted mic wasn’t enough. It was the speakers',
          'The rule for next time: one device with its sound on',
        ],
      },
    },
    {
      id: 'laptop-mic',
      round: 'hints',
      label: 'The call is listening to the laptop’s own mic',
      breaks: 'mic',
      says: 'My online students hear themselves, about a second after they talk. Could it be their computers? We start at one.',
      thanks: 'It’s gone, and they say I sound a lot closer too.',
      stuck: {
        many: 'some',
        by: 10,
        says: 'Nine remote students heard themselves whenever they talked, and the class was due in 10 minutes.',
      },
      answers: {
        who: {
          says: 'All nine. Whoever talks hears themselves, and the others get them twice.',
          facts: ['all-students'],
        },
        you: { says: 'No, never. I only hear them.', facts: ['dana-fine'] },
        sound: {
          says: 'Far away, somebody said. As if I were in the next room.',
          facts: ['sounds-far'],
        },
        changed: {
          says: 'I joined before I’d plugged the room’s cable in. I couldn’t hear them, so I picked the room’s speakers myself.',
          facts: ['joined-early'],
        },
      },
      change: (world) => {
        need(world.sound, 'sound').call.mic = 'Laptop';
      },
      path: [
        { ask: 'sound' },
        { ask: 'changed' },
        { check: 'call-settings' },
        { mark: 'mic', as: 'broken' },
      ],
      provenBy: [['call-laptop']],
      doubts: { 'call-laptop': 'Which microphone are the students hearing?' },
      notThese: {
        'second-laptop': nobodyElse,
        'sent-back': {
          says: 'The students don’t get the mixer’s sound at all. They hear the laptop’s own mic, which doesn’t go through it.',
          facts: ['call-laptop', 'muted-far', 'return-zero'],
        },
        'their-computers': notTheirs,
        'cancel-off': {
          says: 'Even if it were off, it isn’t in the way of this one. The call listens to the laptop’s own mic, which doesn’t go through the mixer.',
          facts: ['call-laptop', 'muted-far', 'cancel-on'],
        },
        'slow-internet': notSlow,
      },
      solvedBy: [['room-mic']],
      notYet: [
        {
          after: 'speakers-down',
          undo: true,
          says: 'It only made the echo quieter. And now the back row can’t follow the students. Turn them back up.',
        },
      ],
      writeUp: {
        cause:
          'The call was using the laptop’s own mic with the room’s speakers. That mic heard the students from the speakers, and the mixer’s echo cancelling works only on its own mics. It had picked the laptop’s mic because the room’s cable wasn’t in yet.',
        fix: 'Set the call’s microphone to Room 12 (USB), the same as its speakers. The echo stopped, and Dana sounded close again.',
        prevent:
          'Plug in the room’s cable first, and then join. Put that on the lectern card, in that order.',
        mention: [
          'The mic and the speakers have to belong together',
          'Sounding far away was the first clue',
          'What to do first next time, and why',
        ],
      },
    },
    {
      id: 'sent-back',
      round: 'solo',
      label: 'The mixer is sending the call back into the call',
      breaks: 'return',
      says: 'My online students say they hear themselves a second after they talk. Is something wrong with their computers?',
      thanks: 'Not a trace of it, they say. I’ll tell Marcus what that knob does.',
      stuck: {
        many: 'some',
        by: 10,
        says: 'Nine remote students heard themselves whenever they talked, and the class was due in 10 minutes.',
      },
      answers: {
        who: {
          says: 'All nine. It started with the first one who spoke.',
          facts: ['all-students'],
        },
        you: { says: 'No. It’s perfectly normal from here.', facts: ['dana-fine'] },
        sound: { says: 'Perfectly clear. I asked.', facts: ['sounds-clear'] },
        changed: {
          says: 'We recorded yesterday’s class on this laptop, and the online students weren’t on it. Marcus turned something up afterwards, so that they will be next time.',
          facts: ['recorded'],
        },
      },
      change: (world) => {
        need(world.sound, 'sound').mixer.laptop.call = 7;
      },
      path: [
        { ask: 'who' },
        { ask: 'changed' },
        { check: 'mics-muted' },
        { check: 'mixer' },
        { mark: 'return', as: 'broken' },
      ],
      provenBy: [['muted-meter'], ['return-up']],
      doubts: {
        'muted-meter': 'Does the sound come in through a mic, or does it never leave the mixer?',
        'return-up': 'What does the mixer send to the laptop, apart from the mics?',
      },
      notThese: {
        'second-laptop': nobodyElse,
        'laptop-mic': roomMic,
        'their-computers': notTheirs,
        'cancel-off': cancels,
        'slow-internet': notSlow,
      },
      solvedBy: [['return-down']],
      notYet: [
        {
          after: 'speakers-down',
          undo: true,
          says: 'It did nothing for the echo, so that doesn’t come from the speakers. And now the back row can’t follow the students. Turn them back up.',
        },
      ],
      writeUp: {
        cause:
          'In the mixer’s TO LAPTOP row, the call itself was turned up. Marcus did that after yesterday’s recording, to get the online students on the next one. So the call was sent its own sound, and each student got their voice back.',
        fix: 'Turned the call down to 0 in the TO LAPTOP row. With every mic muted, the meter had still moved when a student talked, and now it stays still.',
        prevent:
          'Put tape over that knob, marked “0 during calls”. And record with the call app’s own button, which has everybody on it already.',
        mention: [
          'The echo was there with every mic muted, so it was never in the air',
          'Why the knob was up, and what the person needed',
          'A way to record that doesn’t need the knob',
        ],
      },
    },
  ],

  sources: [
    {
      title: 'How to fix echo and calibrate meeting room audio, Shure',
      url: 'https://www.shure.com/en-US/insights/how-to-fix-echo-and-calibrate-meeting-room-audio',
      checks:
        'Echo is made at the other end from the people who hear it. Echo cancelling without the right sound to compare with is one cause',
    },
    {
      title: 'Echo in a room with several devices, a guide for remote assessments (PDF), AISC',
      url: 'https://www.aisc.org/globalassets/certification/files/remote-assessments/zoom-av-guide---echo.pdf',
      checks: 'Muting a second laptop’s mic isn’t enough. Its speakers have to be off too',
    },
    {
      title: 'Webex: troubleshooting guide when hearing an echo, UW–Madison',
      url: 'https://kb.wisc.edu/page.php?id=89584',
      checks: 'Use the mic and speakers of one device in a room, and mute the rest',
    },
    {
      title: 'AEC and conferencing, part 4, Q-SYS training',
      url: 'https://training.qsc.com/mod/book/view.php?id=1624',
      checks:
        'Mute the room’s mics: if the far end still hears itself, its sound is being looped back and doesn’t come through the air',
    },
    {
      title: 'AEC troubleshooting, Q-SYS',
      url: 'https://help.qsys.com/Content/Application_Integration/AEC/AEC_Troubleshooting.htm',
      checks: 'What comes from the far end mustn’t be sent back to it. One echo canceller, not two',
    },
    {
      title: 'Mix-minus, Sound On Sound',
      url: 'https://www.soundonsound.com/glossary/mix-minus',
      checks: 'What the word means, and what happens when a caller is sent their own voice',
    },
  ],
};
