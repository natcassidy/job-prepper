# 3. Nothing on the projector

**Spoilers.** Id `blank-projector`. Session 5.

**Teaches:** follow the picture from the laptop to the wall, and try the cheapest check first.

**Caller:** Priya, with a class arriving. The clock starts at 10 minutes.

**Chain:** Send a picture (Display mode) → Carry it (HDMI cable) → Pass it on (Wall panel input) → Show it (Power and source)

| Round | Cause | Early split | Deciding check |
|---|---|---|---|
| Guided | The wall panel is still on the last class's input | It worked an hour ago | The panel shows input 2, and the laptop is in input 1 |
| With hints | Windows is set to "PC screen only" | The panel is right | The laptop sees a second screen but isn't using it |
| On your own | The HDMI cable has failed | It flickered, then went | The laptop doesn't see a second screen, and the spare cable works |

**Tempting wrong answer:** turning the projector off and on. It feels active, costs four minutes of warm-up, and fixes none of these.

**Get the class going:** swap in the spare cable, or use the room's own PC. In the third round the spare gets the class going *and* proves the cause. Closing still needs the write-up to deal with the bad cable: label it, take it out of the room, replace the spare.

**Suggested costs in story minutes:** look at anything, a half. Change an input or display mode, a half. Swap a cable, 1. Restart the laptop, 3. Restart the projector, 4. These are your call.

## Checked

- When a classroom projector shows the wrong thing or nothing, the usual cause is an input nobody changed on the remote or switcher. If the desktop is blank, the advice is Windows key + P, then Duplicate. A failed lamp shows as a blinking orange light with no image, which rules the lamp in or out quickly. [Penn State IT](https://sites.psu.edu/wsithelp/common-classroom-issues)
- "No HDMI Signal Detected" usually means "PC screen only", and the laptop isn't sending a signal. That's round two almost exactly. [New Hampshire](https://td.usnh.edu/TDClient/60/Portal/KB/ArticleDet?ID=5387)
- Unplugging the video cable, waiting five seconds and plugging it back in is standard first advice. [UW–Madison](https://av.fpm.wisc.edu/welcome-to-the-classroom-av-system-tutorial/check-your-connections/)
- The four names in the Windows key + P menu: PC screen only, Duplicate, Extend, Second screen only. [Microsoft](https://support.microsoft.com/en-us/windows/how-to-use-multiple-monitors-in-windows-329c6962-5a4d-b481-7baa-bec9671f728a)
- A lamp projector needs up to two minutes to cool down and as long to warm up. A laser one is close to instant, so the ticket says this one has a lamp.
- Windows restores the last display choice for a set of screens it has seen before.

All of these were read as search extracts. The network here blocks the sites themselves.

## True here, not everywhere

- **The wall panel keeps both computers connected,** so a laptop finds a second screen whichever button is lit. Some switchers do this. Simpler ones don't, and then the wrong button looks just like a dead cable. The ticket says so, in the Wall panel step.
- **A failing cable is found by nothing.** A real one can be found and still carry no picture, because the two use different wires. So finding a second screen makes a bad cable unlikely, not impossible, and the ticket says that too.
- **The room's own PC is asleep.** With it awake, the wrong button would show its desktop and not "No signal".
- **"No signal" comes from the projector itself,** so the lamp and the projector are working. Some projectors show a plain blue or black screen.

This ticket was also used to test the contract. The engine needs only the parts in `VideoRoom`.
