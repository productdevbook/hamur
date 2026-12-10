# AngleSlider

## Intro

Picks an angle, such as a direction or a rotation, by turning a thumb around a dial. The value is in degrees, 0 at the top and clockwise, always within one turn: past the last position it continues at 0, so the keys and a drag wrap instead of stopping. The Thumb wraps a native `<input type="range">`, so it takes the keyboard, works in forms and is read as a slider with the unit spelled out ("90 degrees").

A press anywhere on the Control moves the thumb there and a drag follows the pointer around the centre; a press on the Thumb itself keeps it where it is, so it never jumps. `step` sets the positions (pick one that divides 360) and `largeStep` the jump of `Shift` and the Page keys; with `Shift` held, a drag snaps to `largeStep` too. Markers are decorative ticks with `[data-filled]` up to the value. For a number between a minimum and a maximum, use a [Slider](slider).

## Pattern

Slider (one thumb on a circle)

## Keyboard

| Keys                               | Does                                              | Part  | Test                                                                                                   |
| ---------------------------------- | ------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------ |
| `ArrowRight`, `ArrowUp`            | Turns clockwise by `step`, in right-to-left too   | Thumb | `../behavior-tests/src/angle-slider/AngleSlider.test.tsx` "moves 90 to $expected on $key"              |
| `ArrowLeft`, `ArrowDown`           | Turns counterclockwise by `step`                  | Thumb | `../behavior-tests/src/angle-slider/AngleSlider.test.tsx` "moves 90 to $expected on $key"              |
| `Shift` with an arrow              | Turns by `largeStep` (15° by default)             | Thumb | `../behavior-tests/src/angle-slider/AngleSlider.test.tsx` "moves 90 to $expected on Shift+$key"        |
| `PageUp`, `PageDown`               | Turns by `largeStep`                              | Thumb | `../behavior-tests/src/angle-slider/AngleSlider.test.tsx` "moves 90 to $expected on $key"              |
| `Home`, `End`                      | Sets 0° or the last position (359° with `step` 1) | Thumb | `../behavior-tests/src/angle-slider/AngleSlider.test.tsx` "moves 90 to $expected on $key"              |
| Arrows and Page keys past the seam | Wrap: 359° to 0° and 0° to 359°                   | Thumb | `../behavior-tests/src/angle-slider/AngleSlider.test.tsx` "wraps past the seam: $name gives $expected" |

## Accessibility

| Part   | Sets                                                                                     | So that                                                                      |
| ------ | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Thumb  | a nested `<input type="range">` with `min="0"`, `max` the last position, `aria-valuenow` | the angle is read as a slider with its value, never outside its range        |
| Thumb  | `aria-valuetext` with the long unit, or from `getAriaValueText`                          | the value is read as "90 degrees", not "90" or a symbol                      |
| Thumb  | `aria-labelledby` to Label or the Field label                                            | the slider has a name                                                        |
| Root   | `role="group"`, `aria-labelledby` to Label                                               | the dial is read as one named control                                        |
| Marker | `aria-hidden="true"`                                                                     | the ticks are drawn only; the value text already says where the thumb is     |
| Value  | renders an `<output>` for the input                                                      | the value text is tied to the slider without being announced on every change |

- The input has no `aria-orientation`: a circle has none, and the arrow keys work both ways.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the slider has not been tested by hand.

## Focus order

1. The Thumb is one tab stop.
2. Pressing the Control focuses the thumb; clicking Label focuses it too.

## Or something else

Pick by what the value is.

| Component                   | Pick it when                                        |
| --------------------------- | --------------------------------------------------- |
| [Slider](slider)            | the value is a number between a minimum and maximum |
| [NumberField](number-field) | the person needs to type an exact angle             |

## Examples

| Example      | How                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------- |
| `hero`       | A dial at 120° with a tick every 30°, a needle in the Indicator and the value in the middle.         |
| `controlled` | A wind direction held in state with `step` 5; each change shows its reason, and a button sets north. |
| `form`       | A heading in a Field inside a Form; the form submits the degrees by name.                            |

## Animation

```css
.Control::before {
  background: conic-gradient(currentColor var(--angle-slider-angle), transparent 0);
}
```

AngleSlider has no open or close state to animate. The Root sets `--angle-slider-angle` and each Marker `--angle-slider-marker-angle`, so an arc or a rotated part needs no script; style `[data-dragging]` and `[data-focused]` directly.
