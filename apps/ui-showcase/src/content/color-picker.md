# ColorPicker

## Intro

A color editor: a two-dimensional `Area` with its `AreaThumb`, `ChannelSlider`s for the hue, the alpha or any other channel, a hue `Wheel`, a text `Input`, a number `ChannelInput` per channel, a `Swatch` and a `Value` that show the color, and an `EyeDropper` that picks one from the screen. With a `Trigger` the editor parts live in a popup (`Portal`, `Positioner`, `Popup` and `Close` are the [Popover](popover)'s); without one they render in place. A [Color Swatch Picker](color-swatch-picker) inside the Root sets the picker's value from preset colors.

The value is a string in the Root's `format` (`hex` by default, lowercase, `#rrggbbaa` below alpha 1; also `rgb`, `hsl`, `hwb`, `lab`, `lch`, `oklab`, `oklch`, `srgb` and `display-p3`), or `null`; `defaultValue` is `null` and the controls show opaque black until a color is set. Any CSS color is accepted in `value`, and the picker keeps working in `colorSpace` (`hsv` by default, `hsl` or `oklch`), so the thumbs do not jump when a parent echoes the string back. The hue is kept at grays and black: dragging to black and back returns to the hue you had. With `oklch`, `gamut` (`srgb` or `display-p3`) maps a position outside the gamut into it, keeps the hue, and marks the `AreaThumb` with `data-out-of-gamut`.

`onValueChange` reports every change with its reason (`track-press`, `drag`, `keyboard`, `input-blur`, `input-paste`, `input-clear`, `item-press`, `eye-dropper`, or `none` for a form reset) and the working color; `onValueCommitted` fires once at the end of an interaction: a pointer release, a key press, an `Input` or `ChannelInput` commit, a swatch press or an eyedropper pick. The `Input` keeps typed text until `Enter`, blur or a paste commits it, so a controlled parent never rewrites what is being typed; empty text commits `null`, and `Escape` restores the text before it closes anything. The Root sets `--color` and `--color-opaque`; the `Area`, `ChannelSlider` and `Wheel` set the gradients they draw (`--area-background`, `--channel-gradient`, `--wheel-gradient`).

`labels` sets every text in one place (the channel names, the role description of the area, the value text templates and about 30 color words), and `getColorName` replaces the generated color names. `readOnly` keeps every input focusable and the value submitted; `disabled` takes them out of the Tab order and out of the form. In a [Field](field) the Root takes its label, its description, its errors and `required`; with `name` a hidden input submits the string, or an empty string for `null`.

## Pattern

Group of sliders (the APG color viewer slider and the multi-thumb slider), with a dialog when there is a Trigger

## Keyboard

| Keys                            | Does                                                                                           | Part               | Test                                                                                                                                           |
| ------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `Tab`                           | Moves to the area's x input, its one Tab stop; the y input is reached with the vertical arrows | AreaThumb          | `../behavior-tests/src/color-picker/ColorPickerArea.test.tsx` "is one Tab stop: the x input"                                                   |
| `ArrowLeft`, `ArrowRight`       | Lowers or raises the x channel (mirrored in RTL), with focus on the x input                    | AreaThumb          | `../behavior-tests/src/color-picker/ColorPickerArea.test.tsx` "$key from the x input emits $expected"                                          |
| `ArrowUp`, `ArrowDown`          | Raises or lowers the y channel and moves focus to the y input                                  | AreaThumb          | `../behavior-tests/src/color-picker/ColorPickerArea.test.tsx` "raises y with Up Arrow on the x input and moves focus to the y input"           |
| `Home`, `End`                   | Sets the x channel to its lowest or highest                                                    | AreaThumb          | `../behavior-tests/src/color-picker/ColorPickerArea.test.tsx` "$key from the x input emits $expected"                                          |
| `PageUp`, `PageDown`            | Raises or lowers the y channel by its large step                                               | AreaThumb          | `../behavior-tests/src/color-picker/ColorPickerArea.test.tsx` "$key from the x input emits $expected"                                          |
| `Shift` + arrows                | Moves by the channel's large step                                                              | AreaThumb          | `../behavior-tests/src/color-picker/ColorPickerArea.test.tsx` "$key from the x input emits $expected"                                          |
| Arrows, `PageUp`, `Home`, `End` | Change the slider's channel; the hue stays 360 at its end, not 0                               | ChannelSliderThumb | `../behavior-tests/src/color-picker/ColorPickerSliders.test.tsx` "$key on the hue slider sets $now"                                            |
| Arrows, `Shift` + arrows        | Move the alpha by 1% and by 10%                                                                | ChannelSliderThumb | `../behavior-tests/src/color-picker/ColorPickerSliders.test.tsx` "moves alpha by 0.01 and by 0.1 with Shift"                                   |
| Arrows, `PageUp`, `Home`, `End` | Turn the hue; not mirrored in RTL                                                              | WheelThumb         | `../behavior-tests/src/color-picker/ColorPickerSliders.test.tsx` "$key sets the hue to $now"                                                   |
| `Enter`                         | Commits the typed color and fires `onValueCommitted`                                           | Input              | `../behavior-tests/src/color-picker/ColorPickerInput.test.tsx` "commits on Enter and fires onValueCommitted"                                   |
| `Escape` in an edited `Input`   | Restores the text and keeps the popup open; a second `Escape` closes it                        | Input              | `../behavior-tests/src/color-picker/ColorPickerPopup.test.tsx` "restores edited Input text with Escape and stays open; a second Escape closes" |
| `ArrowUp`, `ArrowDown`          | Step the channel; `Shift` by the large step, `Alt` by a tenth; the value clamps on commit      | ChannelInput       | `../behavior-tests/src/color-picker/ColorPickerInput.test.tsx` "steps with the arrow keys"                                                     |
| `Enter`, `Space`                | Opens the popup and focuses the area's x input, else the first input                           | Trigger            | `../behavior-tests/src/color-picker/ColorPickerPopup.test.tsx` "opens from the Trigger, reports trigger-press and focuses the Area x input"    |
| `Escape`                        | Closes the popup and returns focus to the `Trigger`                                            | Popup              | `../behavior-tests/src/color-picker/ColorPickerPopup.test.tsx` "closes with Escape and returns focus to the Trigger"                           |
| `Enter`, `Space`                | Opens the browser's eyedropper; the picked hex keeps the current alpha                         | EyeDropper         | `../behavior-tests/src/color-picker/ColorPickerPopup.test.tsx` "sets the picked hex, keeps the alpha and reports eye-dropper"                  |

## Accessibility

| Part               | Sets                                                                                                                                                            | So that                                                                             |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Root               | `role="group"` named by `Field.Label`, `aria-label` or `aria-labelledby`                                                                                        | the controls are read as one color with its name                                    |
| AreaThumb          | two visually hidden `input type="range"`, horizontal and vertical, each named by its channel, with its own `aria-valuenow` and the role description "2D slider" | each axis is a real slider with the keys and gestures a screen reader already knows |
| AreaThumb          | `aria-valuetext` that names both channels and the color on focus ("Saturation: 50%, Brightness: 80%, blue"), then only the changed channel                      | the value is heard as words and numbers, not as colour alone                        |
| ChannelSliderThumb | one `input type="range"` named by its channel ("Hue", "Alpha"), with `aria-valuetext` "210°, blue" or "50%"                                                     | a slider says its channel and the color it gives                                    |
| WheelThumb         | one `input type="range"` named "Hue"                                                                                                                            | the wheel is the hue slider it looks like                                           |
| Input              | a text input named "Color" (`labels.input`), `autocomplete` and spell check off, `aria-invalid` while the text is not a color                                   | a color can be typed or pasted in any CSS syntax                                    |
| ChannelInput       | a [Number Field](number-field) input named by its channel, with the role description "Number field"                                                             | each channel can be typed exactly                                                   |
| Trigger            | a `button` with `aria-haspopup="dialog"`, named "Choose color" with the color ("Choose color, blue") unless it has text or `aria-label`                         | the button says what it opens and the current color                                 |
| Popup              | `role="dialog"`, named like the Root                                                                                                                            | the popup is read with the field it belongs to                                      |
| Swatch             | `role="img"` named by the color ("blue", "red, 50% transparent", "No color")                                                                                    | the color shown is also said                                                        |
| Value              | the color as text, not a live region                                                                                                                            | the value can be read without a change being announced on every drag step           |
| EyeDropper         | a `button` named "Pick a color from the screen"; `aria-disabled` and `data-unsupported` where the browser has no eyedropper                                     | the button stays reachable and says it cannot be used                               |

- Not colour alone (WCAG 1.4.1): every color has a name, from about 30 words in Oklch ("dark blue", "vibrant yellow", "grayish purple") or from `getColorName`; a transparent color says how transparent it is. The examples dash a thumb that is out of the gamut and ring a checked swatch.
- Target size: the examples draw every thumb at 24 by 24 CSS px and every swatch at 32 by 32; the sliders take the whole width.
- Dragging (WCAG 2.5.7): every pointer gesture has a key equivalent on the thumb's inputs, and a press anywhere on the `Area`, a `ChannelSlider` or the `Wheel` sets the value without a drag.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack speak the "2D slider" role description, the order of the channels in the value text and the swipe adjustment on phones have not been tested by hand.
- Rounding: hex rounds each channel half up; the HTML color input rounds towards +∞, which differs only at exact halves.
- Server rendering: the parts, the thumbs' positions, the names and the hidden input are rendered on the server, and the `EyeDropper` is unsupported there and while hydrating.

## Focus order

1. Inline, the `Area` is one Tab stop (its x input), then each `ChannelSlider`, the `Wheel`, the `Input`, each `ChannelInput`, a [Color Swatch Picker](color-swatch-picker) (one Tab stop) and the `EyeDropper`, in document order. Nothing takes focus on mount.
2. With a `Trigger`, opening moves focus to the area's x input, else the `Input`, else the popup; `Escape`, `Close` and a press outside close it and return focus to the `Trigger`. An outside press commits edited `Input` text first.
3. A key on the area's x input that changes y moves focus to the y input, and a horizontal key there moves it back.
4. A read-only picker keeps its Tab stops; a disabled one has none. A required, empty picker in a [Form](form) gets focus on submit: the area's x input, else the `Trigger`, else the `Input`.

## Or something else

| Component                                  | Pick it when                                                    |
| ------------------------------------------ | --------------------------------------------------------------- |
| [Color Swatch Picker](color-swatch-picker) | the choice is one of a few preset colors, such as design tokens |
| [Color Swatch](color-swatch)               | the color is only shown, with its name                          |
| [Slider](slider)                           | the value is one number on a scale, not a color                 |
| [Input](input)                             | a color is only typed as text and nothing else edits it         |

## Examples

| Example    | How                                                                                                                                                                                 |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`     | A `Trigger` with a `Swatch` named by a Field label, `Value` beside it, and a popup with the `Area`, hue and alpha sliders, the `Input`, six presets and Done.                       |
| `inline`   | No `Trigger`: the `Area`, the hue slider, a `Swatch`, the `Input` and an `EyeDropper` in place, with the last committed color under them from `onValueCommitted`.                   |
| `oklch`    | `colorSpace="oklch"` with `gamut="display-p3"` and `format="oklch"`: chroma by lightness, the thumb dashed outside the gamut, and the value as `oklch()` and `color(display-p3 …)`. |
| `wheel`    | A hue `Wheel` with its thumb on the ring, 0° at the top and clockwise, and a `Swatch` and `Value` under it.                                                                         |
| `channels` | Red, green and blue `ChannelInput`s clamped to 0–255, the `Input`, and a [Toggle Group](toggle-group) that sets `format` to hex, RGB or HSL.                                        |
| `form`     | A required picker in a [Field](field) of a [Form](form) with an `Input` and presets: Send without a color shows "Choose a brand color before you send.", a preset submits `brand=`. |

## Coming from @base-ui/react

ColorPicker takes Popover's Positioner, so decision 91 applies (`BREAKING.md`, and [Popover](popover)'s section): a Positioner written without its Portal renders in place in the browser's top layer instead of throwing "<ColorPicker.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<ColorPicker.Root>
  <ColorPicker.Trigger>Open</ColorPicker.Trigger>
  <ColorPicker.Positioner>
    <ColorPicker.Popup>…</ColorPicker.Popup>
  </ColorPicker.Positioner>
</ColorPicker.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.

## Animation

The popup animates as the [Popover](popover)'s does: style `data-starting-style` and `data-ending-style` on the `Popup`, and use `--transform-origin` from the `Positioner`. The thumbs move by their inline `left`, `top` and `inset-inline-start`; leave them without a transition, or a drag lags behind the pointer.
