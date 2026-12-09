# Scheduler

## Intro

A calendar of events in time: a day, a work week or a week as a time grid, a month as a grid of days, or the next days as an agenda. `Root` holds the view, the date and the events; `Grid` hands its children the model of the view (the days, the rows of slots and the events that start in each), and the app draws it with `GridHeader`, `GridBody`, `GridRow`, `HeaderCell`, `RowHeader` and one `Slot` per time or day. An `Event` is drawn in the `Slot` it starts in and placed over the rows it covers by four CSS variables, and events that overlap share the day in columns. `Agenda` hands its children the days instead, each an `AgendaDay` named by its `AgendaHeading`.

Values are floating wall-clock strings (`'2026-11-10T09:30'`, an all-day event `'2026-11-12'`), and every `end` is exclusive. The events are never changed by the Scheduler: a drag, a resize or a grabbed handle asks with `onEventChange`, and the app writes the change into its own list. `MoveHandle` and `ResizeHandle` move and resize an event from the keyboard (pick up with `Enter`, move with the arrows, drop with `Enter`) as well as with the pointer. A click or `Enter` on a slot selects `defaultEventDuration` minutes (`value`, `onValueChange`), a drag over slots selects a longer range, and `isSlotUnavailable` closes slots to both. `view` and `date` are controlled or not, `PrevButton`, `NextButton` and `TodayButton` move the range, and the view switch is the app's own, such as a Toggle Group bound to `view`. `slotDuration`, `snapDuration`, `minTime` and `maxTime` shape the grid; `today` and `now` are read from the clock after mount unless you pass them.

## Pattern

Layout grid (APG grid pattern) of slots as gridcells with a roving tab stop, events as buttons inside them; the agenda a list of named groups

## Keyboard

| Keys                                     | Does                                                                                                    | Part         | Test                                                                                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ArrowLeft`, `ArrowRight`                | Moves focus to the same time on the previous or next day; swapped in right to left                      | Slot         | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "moves focus and the tab stop with $key $init to $target"                                         |
| `ArrowUp`, `ArrowDown`                   | Moves focus a slot; in the month view, a week; unavailable slots are skipped                            | Slot         | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "skips unavailable slots"                                                                         |
| `Home`, `End`                            | Moves focus to the first or last day at the same time; with Ctrl, to the first or last slot of the grid | Slot         | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "moves focus and the tab stop with $key $init to $target"                                         |
| `PageUp`, `PageDown`                     | Shows the previous or next range at the same slot (`onDateChange`, reason keyboard)                     | Slot         | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "moves to the next and previous range at the same slot with Page Down and Page Up, with keyboard" |
| `Enter`, `Space`                         | Selects `defaultEventDuration` from the focused slot, or commits a pending range                        | Slot         | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "commits defaultEventDuration from the focused slot on Enter, with keyboard"                      |
| `Shift`+`ArrowDown`, `Shift`+`ArrowUp`   | Extends or shrinks a pending range by a slot                                                            | Slot         | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "extends a pending range with Shift+Down and commits it with Enter, once"                         |
| `Escape`                                 | Clears a pending range; not handled when there is none                                                  | Slot         | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "clears a pending range on Escape, prevented, and commits nothing"                                |
| `Tab`                                    | Moves from the focused slot into its events and their handles, then out of the grid                     | Event        | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "tabs from the active slot to its Event, then its handles, then out of the Grid"                  |
| `Enter`, `Space` on an event             | Calls `onAction`; the arrows keep moving through the grid                                               | Event        | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "calls onAction for Enter and Space on an Event, with keyboard"                                   |
| `Enter`, `Space` on a handle             | Picks the event up (`aria-pressed`), and drops it on the second press                                   | MoveHandle   | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "picks up on Enter: aria-pressed, data-grabbed, data-moving, a move Placeholder"                  |
| Arrows while grabbed                     | Move the event by `snapDuration` or a day, with `Shift` by `largeStep`; `Enter` drops it                | MoveHandle   | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "moves the Placeholder with $key $init and drops $start to $end with keyboard"                    |
| `ArrowUp`, `ArrowDown` on a grabbed edge | Move the start or the end by `snapDuration`, never past the other edge                                  | ResizeHandle | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "resizes the end by snapDuration and stops one snap after the start"                              |
| `Escape` while grabbed                   | Cancels the move or the resize; nothing is called and focus stays on the handle                         | MoveHandle   | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "cancels on Escape: prevented, “Move canceled”, nothing called"                                   |
| `Tab` in the agenda                      | Moves from event to event; the agenda has no arrow keys                                                 | Event        | `../behavior-tests/src/scheduler/Scheduler.test.tsx` "makes each agenda Event a Tab stop in order"                                                     |

## Accessibility

| Part         | Sets                                                                                                                                                      | So that                                                                                             |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Root         | `role="group"` named by the Heading; its last child is a visually hidden status region                                                                    | the scheduler is one named region, and picks up, moves and drops are announced                      |
| Heading      | `h2`, `aria-live="polite"` and `aria-atomic`, the range as text ("November 8 – 14, 2026")                                                                 | a new range is announced once when the buttons or `PageDown` change it, and not on the first render |
| PrevButton   | a `button` named from `labels` by the view ("Previous week", "Next month") when its content has no text                                                   | an icon-only button says where it goes                                                              |
| NextButton   | as PrevButton ("Next week", "Next 7 days")                                                                                                                | as PrevButton                                                                                       |
| TodayButton  | as PrevButton, `labels` "Today"                                                                                                                           | as PrevButton                                                                                       |
| Grid         | `role="grid"` named by the Heading (an `aria-label` without one), `aria-readonly` with `readOnly`                                                         | the grid is read by its range, and a read-only one says so                                          |
| HeaderCell   | `role="columnheader"`, the short day as text and the full date as `aria-label` and `abbr`, `aria-current="date"` today                                    | a column is read "Tuesday, November 10", not "Tue 10"                                               |
| Slot         | `role="gridcell"`, roving `tabindex`, `aria-label` the date and time with the count of its events, `aria-selected`, `aria-disabled` when unavailable      | the focused slot says when it is, whether it is chosen and whether it can be                        |
| Event        | `role="button"`, `aria-label` the title, times and date ("Standup, 9:30 AM to 10:00 AM, Tuesday, November 10, 2026"), a Tab stop only in the focused slot | an event is read with its time, and the grid stays one Tab stop                                     |
| MoveHandle   | a `button` named "Move event" and its event, `aria-pressed` while grabbed, `touch-action: none`                                                           | the drag has a keyboard alternative (WCAG 2.5.7) whose state is read                                |
| ResizeHandle | as MoveHandle, named "Resize start of event" or "Resize end of event" by `edge`                                                                           | the start and the end can each be moved by keys                                                     |
| MoreButton   | a `button` named "2 more events on Tuesday, November 10"                                                                                                  | the hidden events of a month cell are counted with their date                                       |
| Placeholder  | `aria-hidden="true"`                                                                                                                                      | the preview of a drag only shows; the status region speaks                                          |
| NowIndicator | `aria-hidden="true"`                                                                                                                                      | the line of now only shows                                                                          |
| AgendaDay    | `role="group"` named by its `AgendaHeading` (`h3`)                                                                                                        | each day of the agenda is a named list of buttons                                                   |

- Dragging alternative (WCAG 2.5.7): every move and resize can be done with the handles and the keyboard, and with a press on a handle, then on a slot.
- Unavailable slots (`isSlotUnavailable`) are `aria-disabled`, have no `aria-selected`, are skipped by the arrows, and a drop over one is refused and announced.
- Server rendering: `today` and `now` are read after mount unless passed, so pass them from the server to render today's column and the line of now; every example pins `today="2026-11-10"`.
- The events are never written by the Scheduler; an app that does not apply `onEventChange` keeps them where they were.
- Screen readers: the grid follows the tested grid pattern; how VoiceOver, NVDA and JAWS read the grabbed handles and the agenda groups has not been tested by hand.

## Focus order

1. The navigation buttons and the Heading, in the order you render them; the app's view switch where you put it.
2. The grid is one Tab stop: the last focused slot, else today's slot holding now, else today's first visible slot, else the first slot. Nothing takes focus on mount.
3. `Tab` from the focused slot reaches its events, each followed by its handles, then leaves the grid. A drop leaves focus on the handle.
4. In the agenda every event is a Tab stop, in time order.

## Or something else

| Component                          | Pick it when                                                  |
| ---------------------------------- | ------------------------------------------------------------- |
| [Calendar](calendar)               | the choice is a day, with no events in time                   |
| [Date Time Field](date-time-field) | a single start time is typed, such as in an event's edit form |
| [Data Table](data-table)           | the events are records to sort and read, not to place in time |

## Examples

| Example       | How                                                                                                                    |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `hero`        | A week of events with Previous, Today and Next, and a Toggle Group that switches between day, work week and week.      |
| `drag`        | Events moved and resized by the pointer and by their handles; `onEventChange` writes the change into the app's events. |
| `month`       | A month that draws two events a day and a MoreButton for the rest, which shows them all.                               |
| `agenda`      | The next seven days as day groups; `Enter` on an event calls `onAction`, and an empty range shows `Empty`.             |
| `unavailable` | A booking grid whose lunch hour and Friday afternoon are unavailable; a selection reads back from `value`.             |

## Animation

```css
.Slot {
  position: relative;
}
.Event {
  position: absolute;
  inset-block-start: calc(var(--scheduler-event-offset) * 100%);
  block-size: calc(var(--scheduler-event-span) * 100%);
  inset-inline-start: calc(var(--scheduler-event-column) / var(--scheduler-event-columns) * 100%);
  inline-size: calc(100% / var(--scheduler-event-columns));
}
.NowIndicator {
  position: absolute;
  inset-block-start: calc(var(--scheduler-now-offset) * var(--scheduler-slot-count) * 100%);
}
```

Scheduler has no open or close state and runs no animation. The CSS above is all its layout needs: an `Event` and its handles carry `--scheduler-event-offset` and `--scheduler-event-span` in slots and `--scheduler-event-column` of `--scheduler-event-columns`, the Root `--scheduler-slot-count` and `--scheduler-day-count`, and a `Slot` keeps its box the whole row (draw its lines as inset shadows, not borders) so the percentages line up. A moving event keeps its place with `data-moving` while the `Placeholder` shows where it goes.
