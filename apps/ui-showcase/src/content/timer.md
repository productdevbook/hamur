# Timer

## Intro

A countdown or a stopwatch read from the wall clock. `Root` holds the run: `mode` is `countdown` (the default, over `duration` milliseconds) or `stopwatch`, and `target` counts down to an instant instead, from mount. `Value` draws the time ("4:59") and gives a screen reader the long form ("4 minutes, 59 seconds"); `Segment`, `Separator` and `SegmentLabel` draw it one unit at a time when the drawn text needs its own layout. `Label` names the Value, and each `Trigger` performs one `action`: `toggle` starts, pauses, resumes or restarts by the status, and its name follows what it will do.

The time is computed from `now()` (`Date.now` by default) on every tick, so a late tick, a throttled background tab or a sleeping laptop never makes it drift; it never moves backwards when the clock is set back. `value` is `{ elapsed, startedAt }` and changes only on a press, an action from `actionsRef` or the completion, never per tick, so it can be stored or rendered on the server. `add` only gives more time: a negative amount changes nothing. `interval` sets the step of the shown time and `largestUnit` the unit it is balanced from. At the end the parts show `data-completed`, `onComplete` fires once, and a status region inside the Root says "Time is up"; `announce` adds milestones such as "1 minute left", `overtime` keeps counting past zero, and `labels` translate every text.

## Pattern

A timer (`role="timer"`) with buttons that control it

## Keyboard

Timer has no keys of its own. Each Trigger is a native button, so `Enter` and `Space` press it, and `Tab` moves through them in the order placed. A Trigger whose action does not apply (Reset before a start, Add after the end) stays in the Tab order and ignores the press.

## Accessibility

| Part         | Sets                                                                                                                                                | So that                                                                                    |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Value        | a `time` with `role="timer"`, `aria-live="off"`, `aria-atomic="true"` and `datetime` (`PT4M59S`), named by the Label through `aria-labelledby`      | the time is read on demand, under a name that never changes, and is never spoken each tick |
| Value        | a visually hidden span with the long form, and the drawn text or the Segments in an `aria-hidden="true"` span                                       | "4 minutes, 59 seconds" is read instead of an ambiguous "4:59"                             |
| Label        | a `span` whose `id` names the Value                                                                                                                 | the Value says what the time measures                                                      |
| Trigger      | a `button` of type `button` named by its text, or "Start", "Pause", "Resume", "Restart", "Reset" or "Add 1 minute" (`labels`); never `aria-pressed` | the name says what the press will do, and its change is the feedback for the press         |
| Trigger      | `aria-disabled="true"` while its action does not apply or the Root is `disabled`; it stays focusable                                                | focus stays on the button when it stops applying under it, such as Pause at the end        |
| Root         | a `div` with no role, and a visually hidden polite, atomic status region as its last child, empty until a message                                   | the completion and the milestones are announced once, without moving focus (WCAG 4.1.3)    |
| Segment      | a `span` with the unit's value, inside the hidden span                                                                                              | the digits are drawn one unit at a time and read once, in the long form                    |
| SegmentLabel | a `span` with the unit's word in the locale ("minutes", "min"), inside the hidden span                                                              | the drawn units can be labelled without being read twice                                   |
| Separator    | a `span` with the locale's time separator, inside the hidden span                                                                                   | the separator is drawn but never read                                                      |

- Moving content (WCAG 2.2.2): a timer that starts by itself and runs more than five seconds needs a pause control, a `toggle` Trigger, or a coarser `interval`; a pause freezes the shown time, and with `target` a resume jumps to the current time.
- Time limits (WCAG 2.2.1): an `add` Trigger extends a countdown, and `announce` warns before the end, so a person can ask for more time before it runs out.
- Server rendering: a `duration` countdown or a stopwatch renders its `value` on the server; a `target` countdown renders no time and `data-pending` until it mounts, since the server's clock is not the browser's.
- Screen readers: how VoiceOver, NVDA and JAWS read the Value and the region has not been tested by hand.

## Focus order

1. Each Trigger is one Tab stop, in the order placed; the Value and the Label take no focus.
2. Focus stays on a Trigger through the press, the change of its name and the end of the run.
3. Nothing takes focus on mount, at a milestone or at the end.

## Or something else

| Component            | Pick it when                                                            |
| -------------------- | ----------------------------------------------------------------------- |
| [Progress](progress) | the progress of a task is shown, not the time it takes                  |
| [Meter](meter)       | a measurement within a known range is shown, with no clock behind it    |
| [Toast](toast)       | a message disappears by itself after a while, and the time is not shown |

## Examples

| Example     | How                                                                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------------------- |
| `hero`      | A 25-minute countdown with an icon toggle and a reset Trigger, and a bar drawn from `--timer-progress`.          |
| `stopwatch` | A stopwatch drawn in Segments to the hundredth; a Lap button reads the time from `actionsRef`, Reset clears it.  |
| `target`    | A countdown to midnight UTC in hours, minutes and seconds with their SegmentLabels, and a toggle that pauses it. |
| `extend`    | A sign-out countdown that starts on mount, says "1 minute left" and can be extended by a minute.                 |

## Animation

```css
.Value[data-completed] {
  animation: blink 1s steps(2) 3;
}
```

Timer has no open or close state; each status is a data attribute on every part while it lasts, and `--timer-progress` on the Root goes from 0 to 1 with the shown time, so a bar or a ring can follow it with a transition.
