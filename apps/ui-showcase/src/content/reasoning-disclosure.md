# ReasoningDisclosure

## Intro

The "thinking" or tool-call block of a reply: it opens while output streams in, closes a moment after the work is done, measures how long it took and says once that it ended. A reader who opens or closes it, or is using what is inside, is never overridden. Despite its name it serves a tool call as well as a model's reasoning.

The platform alone is often enough. Output that is complete before anyone reads it is a `details` element with a `summary`, or a [Collapsible](collapsible) where the panel has to animate. Use ReasoningDisclosure when the work is still running while the block is on screen.

The work is yours: set `status` to `running`, then to `done` or `error`. A block opens when it runs and closes `closeDelay` after it is done; it stays open on `error`. A block that mounts finished stays closed, announces nothing and shows a time only from `duration`. A run that should start fresh, with no memory of what the reader did, is a new `key`.

What Root takes:

- `status` is `done` by default.
- `open`, `defaultOpen` and `onOpenChange` work as in Collapsible. The reasons are `trigger-press`, `none` (find in page), `run-start` and `run-end`.
- `openWhileRunning` and `closeWhenDone`, both on by default, are whether a run opens the block and whether a block that a run opened closes when it is done. `closeDelay` (1000) is the milliseconds before it closes.
- `duration` is how long the work took, in milliseconds. It wins over the measured time, so a stored message shows its own.
- `startedAt` is when the run started, in milliseconds since the epoch, for a run that began before the block was mounted.
- `onDurationChange` is called once when a run ends, with the measured time: store it with the message.
- `labels` are the texts of the announcement, in English by default: `done`, `error`, `doneUntimed` and `errorUntimed`. `{time}` is replaced and an empty text says nothing.
- `locale` is the language of the time, the runtime's by default. A list is tried in order.

`Trigger` holds your label, and `Time` inside it writes the elapsed time in whole seconds. `Panel` is the collapsible part, with `hiddenUntilFound` and `keepMounted`. `Viewport` is optional: a scroller that stays at its end while the work runs, until the reader scrolls back; `endThreshold` (16) is how close counts as the end. `Status` is the announcement.

A controlled `open` is asked for with `run-start` and `run-end`, and no more once the reader has chosen; `cancel()` on the event details refuses. A change you make yourself is not the reader's choice.



## Pattern

The WAI-ARIA disclosure: a button with `aria-expanded` over a panel. The pattern says nothing about content that opens by itself; the rule here is that the component only undoes what it did.

## Keyboard

| Keys | Does | Part | Test |
| --- | --- | --- | --- |
| `Enter`, `Space` | Opens or closes the panel, and keeps it so | Trigger | `../../ui/src/reasoning-disclosure/ReasoningDisclosure.test.tsx` "is not overridden after closing the block" |
| `Tab`, `Shift+Tab` | Reaches the Trigger, then the Viewport while it overflows, then what is inside | Viewport | `../../ui/src/reasoning-disclosure/ReasoningDisclosure.test.tsx` "has a role, a name and a tab stop only while it overflows" |
| Arrows, `Page Up`, `Home` | Scrolls back, which stops following | Viewport | `../../ui/src/reasoning-disclosure/ReasoningDisclosure.test.tsx` "stays at its end while running, until the reader scrolls back" |

The scrolling keys are the browser's own.

## Accessibility

| Part | Sets | So that |
| --- | --- | --- |
| Trigger | `aria-expanded`, and `aria-controls` while open | the state of the panel is known |
| Time | `aria-hidden="true"` while running | a focused Trigger does not change its name every second |
| Viewport | `role="group"`, `tabindex="0"` and the Trigger's name, only while it overflows | a long trace can be scrolled by keyboard |
| Status | `role="status"`, polite and atomic, visually hidden | the end of a run is announced once |

- Nothing ever moves focus, and the block does not close by itself while focus or a selection is inside it, or after the reader scrolled back.
- Nothing is announced for the start of a run, for opening and closing, for the streamed text or for a block that mounts finished. Name the tool in `labels` if the message should.
- Render Status outside the Trigger and the Panel. Leave it out inside a [Log](log), so that the thread has one voice: a Log leaves the Panel out of the text it announces. With `announce="native"` the browser reads the panel all the same.
- An automatic close is not a time limit: one press opens the block again.
- Give the Trigger at least 24 by 24 CSS pixels, and animate only under `prefers-reduced-motion: no-preference`.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read a block that opens and closes by itself has not been tested by hand.

## Focus order

1. Nothing takes focus on mount, when a run starts or when the block opens or closes.
2. The Trigger is a tab stop, followed by the Viewport while it overflows and then by the controls inside the Panel.

## Or something else

| Component | Pick it when |
| --- | --- |
| [Collapsible](collapsible) | the content is already there and only the reader opens it |
| [Accordion](accordion) | several sections, or only one open at a time |
| [Log](log) | the output is the page's own, not a detail of one reply |
| [Progress](progress) | the length of the task is known |

## Examples

| Example | How |
| --- | --- |
| `hero` | A stored trace with its time, a run that streams steps and closes when it is done, and one that fails and stays open. |
| `chat` | A tool call inside a Log item: found by find in page while closed, with no Status of its own. |

## Animation

The Panel has `data-starting-style` and `data-ending-style` and the variables `--reasoning-disclosure-panel-height` and `--reasoning-disclosure-panel-width`. A shimmer is CSS on `[data-status='running']`, and a maximum height is CSS on the Viewport.

```css
.Panel {
  height: var(--reasoning-disclosure-panel-height);
  overflow: hidden;
}
.Panel[data-starting-style],
.Panel[data-ending-style] {
  height: 0;
}
.Viewport {
  max-height: 10rem;
  overflow-y: auto;
}
@media (prefers-reduced-motion: no-preference) {
  .Panel {
    transition: height 0.2s;
  }
}
```
