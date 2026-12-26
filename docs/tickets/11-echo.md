# 11. Remote students hear themselves

**Spoilers.** Id `echo`. Session 12. Built.

**Teaches:** whoever hears the echo isn't causing it. Look in the *other* room.

**Caller:** Dana. "My online students say they hear themselves, about a second after they talk. Is it their computers?"

**Chain:** The students' computers are fine (The far end) → Only the room's speakers play the call (Devices) → The call listens to the room's own mics (Call settings) → The mixer cleans up what its mics hear (Echo cancelling) → The call isn't sent back to itself (Mix-minus)

The brief's first chain followed the sound round. But an echo is something that's there and shouldn't be, so each step now says what has to be true for there to be none. They're places to look, in any order.

| Round | Cause | Deciding check |
|---|---|---|
| Guided | Marcus's laptop has joined the same call, with its sound on | A walk to the back row |
| With hints | The call is using the laptop's own mic with the room's speakers, so the echo cancelling can't do its job | The call's sound settings |
| On your own | The mixer sends the call's own sound back into the call | With every mic muted, the meter for the laptop still moves when a student talks |

**The test worth knowing:** mute the room's mics and have a student talk. The echo stops, or it goes on while Dana falls silent, or it goes on and they still hear Dana. Each points somewhere else.

**A clue that only the first round has:** a second device plays the whole call, Dana included. So the students get her twice as well, and she hears a second self in the room.

**Tempting wrong answers:** asking the students to fix it. Turning the speakers down, which makes it quieter in one round and does nothing in the others, and costs the back row the students every time. Keeping everyone muted, which stops the echo and the class.

**Get the class going:** have remote students stay muted unless they're speaking.

**Prevention:** a card on the lectern: one device per room has its sound on, and anyone else joins without.

## Checked

- Echo starts when a mic in one room picks up sound from that room's speakers and sends it back, so the people in the other room hear themselves. [Shure](https://www.shure.com/en-US/insights/how-to-fix-echo-and-calibrate-meeting-room-audio)
- Use the mic and speakers of one device per room, and mute the rest. [UW–Madison](https://kb.wisc.edu/page.php?id=89584). Muting only the second one's mic isn't enough. [AISC](https://www.aisc.org/globalassets/certification/files/remote-assessments/zoom-av-guide---echo.pdf)
- Mute every mic in the room: if the far end still hears itself, its sound is being looped back and isn't coming through the air. [Q-SYS training](https://training.qsc.com/mod/book/view.php?id=1624)
- One echo canceller, not two. The far end's sound mustn't be sent back to it. [Q-SYS](https://help.qsys.com/Content/Application_Integration/AEC/AEC_Troubleshooting.htm)
- "Mix-minus" is what engineers call it. [Sound On Sound](https://www.soundonsound.com/glossary/mix-minus), and Biamp uses it for rooms with calls

## Not confirmed

- How much of a second laptop a mixer's canceller might take out by luck. The ticket says only that it can't be counted on
- The Shure and Q-SYS pages were read as a search engine quotes them. They didn't open from the build machine

## How it plays

- A blind playtester finished all three rounds and named every cause.
- They learned most from the mute test.
- They reached the last round's cause partly by crossing off the ones they'd had.
- With every student muted, the back row could still hear them. Now it can't.
