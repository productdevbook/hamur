# WheelPicker

## Intro

Columns of values that scroll, where the value of each column is the option at its centre: the hour and minute of an alarm, a date, a size and its unit. Each column is a list box in a native scroll-snap container, so momentum, trackpads and screen reader scrolling are the platform's. It adds what CSS cannot: a scroll selects once it has come to rest, keys and typing move the value, a mouse can drag, and a value that leaves its column is repaired.

The platform alone is often enough. A date or a time is best taken with `<input type="date">` or `<input type="time">`, which a phone shows in its own picker, and one short list of values is a `<select>`. A list that only needs to snap while it scrolls, without selecting, is `scroll-snap-type` in CSS. Use WheelPicker when the columns are yours, depend on each other or have to look and behave the same everywhere.

It is inline. To show it on demand, put it in a [Drawer](drawer), [Popover](popover) or [Dialog](dialog). To type a time or date, or to pick one by pressing, see [TimePicker](time-picker) and [DatePicker](date-picker).

Each column owns one value: `value`, or `defaultValue`, and `onValueChange`. Without either, the first item that is not disabled becomes the value and nothing is reported. A scroll or a drag reports once, when the column has come to rest; a key or a press reports at once and the column scrolls after. A press on a column that is still moving only stops it. A press outside a moving column, a form submit and `actionsRef.settle()` settle it first, so the value read is the one on screen.

Columns that depend on each other are linked by the app: pass each column its `items`, worked out from the values of the others. When the new items no longer hold the value, the column takes the item at the same position, else the last, passing over disabled ones, and reports it with the reason `none`. A disabled item cannot be chosen by the user, and a scroll that rests on one goes on to the next; a disabled value set by the app is kept.

The column's height, its padding and its snapping are inline styles computed from two custom properties of your CSS: `--wheel-picker-item-height`, `2.5rem` by default, and `--wheel-picker-visible-count`, an odd number, `5` by default. The Indicator is as high as a row; where it goes is your CSS. A column does not repeat its items in an endless loop.

With `renderBeforeHydration`, server HTML carries an inline script that scrolls a column to its value before the page is hydrated.



## Pattern

[Listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/), one per column, with selection that follows focus

## Keyboard

| Keys                      | Does                                                       | Part   | Test                                                                                                     |
| ------------------------- | ---------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------- |
| `Tab`, `Shift+Tab`        | One stop per column, on the selected option                | Column | `../../ui/src/wheel-picker/WheelPicker.test.tsx` "tabs through the columns, one stop each"               |
| `ArrowUp`, `ArrowDown`    | Selects the previous or next item that is not disabled     | Column | `../../ui/src/wheel-picker/WheelPicker.test.tsx` "passes over a disabled item and stops at the ends"     |
| `PageUp`, `PageDown`      | Moves by one row less than the rows in view                | Column | `../../ui/src/wheel-picker/WheelPicker.test.tsx` "$key selects $expected at once and moves focus to it"  |
| `Home`, `End`             | Selects the first or last item                             | Column | `../../ui/src/wheel-picker/WheelPicker.test.tsx` "$key selects $expected at once and moves focus to it"  |
| `ArrowLeft`, `ArrowRight` | Moves to the column beside, mirrored in right-to-left text | Column | `../../ui/src/wheel-picker/WheelPicker.test.tsx` "moves between columns with the arrows in $direction"   |
| Printable characters      | Selects the next item whose text starts so; "8" finds "08" | Column | `../../ui/src/wheel-picker/WheelPicker.test.tsx` "finds a typed number with or without its leading zero" |

`Enter` and `Space` select nothing, since the focused option is already the value, and `Enter` is left to the form or dialog around.

## Accessibility

| Part        | Sets                                                    | So that                                                |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| Root        | `role="group"`                                          | the columns belong together under the name you give it |
| ColumnLabel | an `id` that the next unnamed column points to          | each list box says what it holds                       |
| Column      | `role="listbox"`, `aria-orientation`, `aria-labelledby` | a screen reader moves through real options             |
| Item        | `role="option"`, `aria-selected`, roving `tabindex`     | the value is stated, not only placed in the middle     |
| Indicator   | `aria-hidden="true"`                                    | the band is decoration                                 |

- Name the Root with `aria-label` or `aria-labelledby`, and every column with a ColumnLabel or `aria-label`; a column without a name warns in development. A ColumnLabel names its column once the page is hydrated; for a name in server HTML too, give the label an `id` and the column that `aria-labelledby`.
- Every option can be pressed, so a value never needs a flick or a drag.
- Keep rows at least 24 CSS pixels high and set their height in `rem`, so larger text is not clipped. Faded neighbouring rows are still text and need 4.5:1 contrast.
- A change of value changes nothing else: no submit, no close, no focus move.
- Under `prefers-reduced-motion` the column jumps instead of scrolling. A 3D or fading effect of your CSS should stop there too.

## Focus order

1. Nothing takes focus on mount.
2. Each column is one tab stop, on its selected option, in the order of the document. A scroll that moves the value of the focused column moves focus with it, without scrolling the page.

## Or something else

| Component                 | Pick it when                                            |
| ------------------------- | ------------------------------------------------------- |
| [TimePicker](time-picker) | the time is typed, or picked by pressing in a popup     |
| [DatePicker](date-picker) | a date is typed or picked from a calendar               |
| [Select](select)          | one value from a short list                             |
| [Listbox](listbox)        | the list is browsed without selecting what scrolls past |
| [Carousel](carousel)      | the things that snap are slides, side by side           |

## Examples

| Example  | How                                                                                                                                                |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A date in three columns: the days follow the month and the year, and the app keeps the three values.                                               |
| `drawer` | The hour and minute of an alarm in a Drawer. A swipe on a column scrolls it and does not close the drawer, and Done settles a moving column first. |

## Animation

There is nothing to open or close. Scrolling is the browser's, smooth for a key or a press. `data-scrolling` and `data-dragging` say when a column moves, and a fading or turning of the rows is CSS scroll-driven animation in your stylesheet, which a browser without it shows flat.
