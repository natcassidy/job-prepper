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
- Unplugging the video cable, waiting five seconds and plugging it back in is standard first advice. [UW–Madison](https://av.fpm.wisc.edu/welcome-to-the-classroom-av-system-tutorial/check-your-connections/)
- Windows offers Extend and "Second screen only", among others. [Dell](https://www.dell.com/support/kbdoc/en-us/000132851)

## Check before building

- The exact four names in the Windows 11 Win+P menu
- Whether a laptop still sees a second screen when the wall panel is on another input. It depends on the equipment. The ticket assumes yes, so say that the panel keeps the connection alive
- What "No signal", a black screen and a blanked projector look like, and how they differ

This ticket was also used to test the contract. The engine needs only the parts in `VideoRoom`.
