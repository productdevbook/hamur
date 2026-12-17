# SegmentGroup

## Intro

One choice out of a few, drawn as a bar of segments with a pill under the chosen one. `Root` holds the value and is the radio group, each `Item` is a radio named by its text, and `Indicator` is the pill: it is measured against the checked `Item` and placed with six CSS variables, so it can slide from one segment to the next.

`value`, `defaultValue` and `onValueChange` hold the checked segment; `null` checks none, and then no `Indicator` is drawn. Once a segment is checked the user cannot uncheck it: an optional choice is a "None" or "Any" segment of its own. `orientation` stacks the segments on the block axis. `disabled` on the `Root` or on one `Item` takes it out of reach, and `readOnly` keeps the value while the arrow keys still move focus.

Inside a Field the `Root` is its control, named by the Field label, and its hidden radio inputs submit `name` with the checked value. A form reset brings back `defaultValue` through `onValueChange`.

A group that saves to a server takes `valueChangeAction`: an async function called after `onValueChange` with the new value and the same details, plus a `signal`. While its promise is pending, the group and its `Indicator` get `data-pending`, and the new segment is checked and submitted. When it resolves, the value is kept; when it rejects or throws, the group shows the last confirmed value again and `onActionError` is called with the reason (without it, the browser's reportError gets it). A change made while one is pending waits for it, and a later change replaces the waiting one. `details.cancel()` in `onValueChange` stops the action. A controlled group shows its `value` prop again once nothing is pending, so update your state inside the action. In React the action runs inside a Transition (startTransition).

```tsx
<SegmentGroup.Root
  defaultValue={view}
  valueChangeAction={async (next, { signal }) => {
    const response = await fetch('/api/view', {
      method: 'PUT',
      body: JSON.stringify({ view: next }),
      signal,
    })
    if (!response.ok) throw new Error('Could not save.')
  }}
  onActionError={() => setError('Could not save. The view is back to its last saved value.')}
>
  <SegmentGroup.Item value="day">Day</SegmentGroup.Item>
  <SegmentGroup.Item value="week">Week</SegmentGroup.Item>
</SegmentGroup.Root>
```

## Pattern

A radio group (`role="radiogroup"`) whose radios are drawn as segments, with selection following focus

## Keyboard

| Keys                                              | Does                                                                                        | Part | Test                                                                                                                                        |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown` | Moves to the previous or next segment and checks it, wrapping at the ends, in either layout | Item | `../behavior-tests/src/segment-group/SegmentGroup.test.tsx` "wraps from the last Item to the first with ArrowRight and back with ArrowLeft" |
| `ArrowRight`                                      | Skips a disabled segment                                                                    | Item | `../behavior-tests/src/segment-group/SegmentGroup.test.tsx` "skips a disabled Item"                                                         |
| `Space`                                           | Checks the focused segment                                                                  | Item | `../behavior-tests/src/segment-group/SegmentGroup.test.tsx` "checks a focused unchecked Item with Space"                                    |
| `Enter`                                           | Changes nothing and submits nothing                                                         | Item | `../behavior-tests/src/segment-group/SegmentGroup.test.tsx` "changes nothing and submits nothing with Enter"                                |
| `Home`, `End`                                     | Change nothing                                                                              | Item | `../behavior-tests/src/segment-group/SegmentGroup.test.tsx` "changes nothing with $key"                                                     |
| `Tab`                                             | Enters the group on the checked segment, then leaves it in one step                         | Root | `../behavior-tests/src/segment-group/SegmentGroup.test.tsx` "enters on the checked Item with Tab"                                           |

## Accessibility

| Part      | Sets                                                                                                                                    | So that                                                              |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Root      | `role="radiogroup"` and `aria-orientation`, named by the Field label, a Fieldset legend, or the app's `aria-labelledby` or `aria-label` | the segments are said as one set, with its question                  |
| Root      | `aria-disabled`, `aria-readonly`, `aria-required` from `disabled`, `readOnly` and `required`                                            | the group's constraints are said                                     |
| Item      | `role="radio"` with `aria-checked`, the roving `tabindex`, and a hidden radio input beside it                                           | each segment is said as a choice with its state, and submits a value |
| Item      | its text as its name; an icon-only `Item` takes the app's `aria-label`                                                                  | every segment has a name                                             |
| Indicator | `role="presentation"`, no text, never focused; `hidden` until measured                                                                  | the pill is drawing only, and nothing jumps on the first paint       |

- Selection follows focus: an arrow key moves focus and checks the segment it lands on, as native radios do.
- The pill is a second cue besides colour (WCAG 1.4.1); the focus ring is on the `Item`, never on the `Indicator` (WCAG 2.4.7).
- Server rendering: the `Indicator` is rendered `hidden` with no variables until the browser has measured it; `renderBeforeHydration` places it before hydration.
- Screen readers: how VoiceOver, NVDA and JAWS say `aria-orientation` on the group has not been tested by hand.
- Pending sets no `aria-busy` and announces nothing, and a pending group stays focusable and operable.
- A rejected action rolls the group back, which a screen reader reads as a plain state change. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. The group is one tab stop: the checked segment, or the first enabled one while none is checked.
2. The arrow keys move focus and the choice together; disabled segments are skipped.
3. Tab leaves the group in one step. Nothing takes focus on mount or on a form reset.

## Or something else

| Component                   | Pick it when                                                    |
| --------------------------- | --------------------------------------------------------------- |
| [RadioGroup](radio-group)   | the choices are a list, each with a label of its own            |
| [ToggleGroup](toggle-group) | the buttons are pressed on their own, or several can be pressed |
| [Tabs](tabs)                | the choice switches which panel is shown                        |

## Examples

| Example      | How                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------ |
| `hero`       | Day, Week and Month, named by a heading, with the pill under Week.                                     |
| `vertical`   | A row density choice stacked in a column; the pill moves on the block axis.                            |
| `disabled`   | A billing period whose third segment is disabled; the arrow keys skip it.                              |
| `controlled` | Icon-only alignment segments named by `aria-label`, with the value held by the app and a Reset button. |
| `form`       | In a Field labelled "Default view", submitted with its form and brought back to Week by a reset.       |

## Animation

```css
.Indicator {
  translate: var(--active-segment-left) var(--active-segment-top);
  width: var(--active-segment-width);
  height: var(--active-segment-height);
  transition:
    translate 200ms,
    width 200ms,
    height 200ms;
}
.Indicator[data-resizing] {
  transition: none;
}
@media (prefers-reduced-motion: reduce) {
  .Indicator {
    transition: none;
  }
}
```

The `Indicator` is shown in the frame it is first measured, so nothing slides in on mount. A change of value moves it, and `data-activation-direction` says which way. A re-measure that is not a change of value (a segment's text grows, a font loads, the layout direction turns) sets `data-resizing` until the next animation frame, so the pill can jump there without a transition.
