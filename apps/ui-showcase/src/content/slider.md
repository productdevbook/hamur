# Slider

## Intro

An easily stylable range input. Each thumb wraps a native `<input type="range">`, so it takes the keyboard, works in forms and is read as a slider.

A slider that saves to a server takes `valueCommittedAction`: an async function called after `onValueCommitted` with the committed value and the same details, plus a `signal`, so dragging stays local and only the value the person lets go at is sent. While its promise is pending, its parts get `data-pending` and it can still be changed. When it resolves, the value is kept; when it rejects or throws, an uncontrolled slider shows the last confirmed value again and `onActionError` is called with the reason (without it, the browser's reportError gets it). A controlled slider keeps showing its `value` prop, so put the earlier value back in `onActionError`. A commit made while one is pending waits for it, and a later commit replaces the waiting one. In React the action runs inside a Transition (startTransition).

## Range variables

The Root carries two CSS variables that every part inherits: `--slider-range-start`, the first value as a percentage of `min` to `max` (`0%` with one value), and `--slider-range-end`, the last value as a percentage measured from `min`, so the inset from the far end is `calc(100% - var(--slider-range-end))`. They are in the server HTML and follow the value while dragging. They are places on the value scale, not of the thumbs: whatever is drawn over the same scale can show the range from CSS alone. With `thumbAlignment="edge"`, inset that drawing by half a thumb on each side.

A histogram over a price filter needs nothing else. The bars are your data, drawn twice outside the Control with the second copy clipped to the range:

```css
.bars-selected {
  clip-path: inset(0 calc(100% - var(--slider-range-end)) 0 var(--slider-range-start));
}
.bars-selected:dir(rtl) {
  clip-path: inset(0 var(--slider-range-start) 0 calc(100% - var(--slider-range-end)));
}
```

The bars are a picture, so hide them with `aria-hidden="true"` and say in text what they show: keep the range and the number of matches visible, and announce the number once, in a `role="status"` element, from `onValueCommitted`. People often misread two thumbs, and a slider is slow for an exact amount, so offer a [NumberField](number-field) for each end beside it. If the value only has to be picked, the two thumbs or the two fields alone are enough and need no variable and no script of yours.

## Pattern

Slider (one or more thumbs)

## Keyboard

| Keys                                 | Does                                                          | Part  | Test                                                                                            |
| ------------------------------------ | ------------------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------- |
| `ArrowRight`, `ArrowUp`              | Increases the value by `step` (`ArrowLeft` in right-to-left)  | Thumb | `src/slider/root/SliderRoot.test.tsx` "increments the value"                                    |
| `ArrowLeft`, `ArrowDown`             | Decreases the value by `step` (`ArrowRight` in right-to-left) | Thumb | `src/slider/root/SliderRoot.test.tsx` "decrements the value"                                    |
| `Shift+ArrowUp`, `Shift+ArrowRight`  | Increases the value by `largeStep`, stopping at `max`         | Thumb | `src/slider/root/SliderRoot.test.tsx` "increments the value by largeStep when Shift is pressed" |
| `Shift+ArrowDown`, `Shift+ArrowLeft` | Decreases the value by `largeStep`, stopping at `min`         | Thumb | `src/slider/root/SliderRoot.test.tsx` "decrements the value by largeStep when Shift is pressed" |
| `PageUp`                             | Increases the value by `largeStep`                            | Thumb | `src/slider/root/SliderRoot.test.tsx` "increments the value by largeStep"                       |
| `PageDown`                           | Decreases the value by `largeStep`                            | Thumb | `src/slider/root/SliderRoot.test.tsx` "decrements the value by largeStep"                       |
| `Home`                               | Sets the value to `min`                                       | Thumb | `src/slider/root/SliderRoot.test.tsx` "sets value to min in a single value slider"              |
| `End`                                | Sets the value to `max`                                       | Thumb | `src/slider/root/SliderRoot.test.tsx` "sets value to max in a single value slider"              |

## Accessibility

| Part  | Sets                                                                     | So that                                                                      |
| ----- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Thumb | a nested `<input type="range">` with `aria-valuenow`, `aria-orientation` | each thumb is read as a slider with its value                                |
| Thumb | `aria-valuetext` from `getAriaValueText` or `format`                     | the value is read as written, such as "40 °C"                                |
| Thumb | `aria-labelledby` to Label, or the name from `getAriaLabel`              | each thumb has a name, also in a range slider                                |
| Root  | `role="group"`, `aria-labelledby` to Label                               | the thumbs are read as one control                                           |
| Value | renders an `<output>`                                                    | the value text is tied to the slider without being announced on every change |

- Pending sets no `aria-busy` and announces nothing, and a pending slider stays focusable and operable.
- A rejected action rolls the slider back, which a screen reader reads as a plain value change or not at all. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. Each Thumb is one tab stop.
2. Pressing the Control focuses the thumb it moves; clicking Label focuses the thumb of a single-value slider.

## Or something else

Pick by how exact the value has to be.

| Component                   | Pick it when                                     |
| --------------------------- | ------------------------------------------------ |
| [NumberField](number-field) | the person needs to type an exact number         |
| [Meter](meter)              | the value is shown, not set                      |
| [RadioGroup](radio-group)   | there are only a few named levels to choose from |

## Examples

| Example          | How                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------ |
| `hero`           | A single thumb along a track with a filled indicator.                                                  |
| `range-slider`   | Two thumbs set a range; `thumbCollisionBehavior` decides what happens when they meet.                  |
| `range-slider-histogram` | A price range over a histogram colored by the range variables, with a NumberField for each end. |
| `steps`          | `step` snaps the value; `largeStep` sets the jump of `PageUp`, `PageDown` and `Shift` with the arrows. |
| `marks`          | Tick marks placed along the track, paired with `step`.                                                 |
| `edge-alignment` | `thumbAlignment` keeps the thumb inside the control at `min` and `max`.                                |
| `vertical`       | `orientation` makes a vertical slider.                                                                 |

## Animation

Slider has no open or close state to animate; style `data-dragging` and `data-focused` directly.
