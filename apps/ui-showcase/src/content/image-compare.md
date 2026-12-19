# ImageCompare

## Intro

Compares two layers, such as a photo before and after an edit, stacked in one frame with a divider the user moves across them. The value is the share of the Before layer that shows, in percent from the start edge: 0 shows only After, 100 only Before, and 50 by default. Both layers stay in the page at every value; each is clipped with `clip-path` from the Root's `--image-compare-position`, so a change writes one property and any content works in a layer, not only images. The Handle holds a native `<input type="range">` from 0 to 100, so it takes the keyboard and is read as a slider with the percent spelled out ("50 percent").

A mouse or pen press anywhere on the Root moves the divider there and a drag follows the pointer; a press on the Handle keeps it where it is. On a touch screen a tap moves the divider when the finger lifts, and a drag starts only once the finger moves along the axis, so the page still scrolls across the comparison (`touch-action: pan-y` horizontal, `pan-x` vertical). A press on a button or a link inside a layer is left to it. `moveOnHover` makes the divider follow a mouse. `orientation="vertical"` puts Before at the top; in a right-to-left page Before is on the right and the keys and the pointer are mirrored.

## Pattern

Slider (a native range input over two overlapping layers)

## Keyboard

| Keys                      | Does                                                                | Part   | Test                                                                                                              |
| ------------------------- | ------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------- |
| `ArrowRight`, `ArrowUp`   | Shows more of Before by `step`                                      | Handle | `../behavior-tests/src/image-compare/ImageCompare.test.tsx` "moves to $next on $name, then commits"               |
| `ArrowLeft`, `ArrowDown`  | Shows less of Before by `step`                                      | Handle | `../behavior-tests/src/image-compare/ImageCompare.test.tsx` "moves to $next on $name, then commits"               |
| `Shift` with an arrow     | Moves by `largeStep` (10 by default)                                | Handle | `../behavior-tests/src/image-compare/ImageCompare.test.tsx` "moves to $next on $name, then commits"               |
| `PageUp`, `PageDown`      | Moves by `largeStep`                                                | Handle | `../behavior-tests/src/image-compare/ImageCompare.test.tsx` "moves to $next on $name, then commits"               |
| `Home`, `End`             | Shows only After (0) or only Before (100)                           | Handle | `../behavior-tests/src/image-compare/ImageCompare.test.tsx` "moves to $next on $name, then commits"               |
| `ArrowLeft`, `ArrowRight` | Mirrored in a right-to-left page                                    | Handle | `../behavior-tests/src/image-compare/ImageCompare.test.tsx` "mirrors Left and Right in a right-to-left direction" |
| `ArrowDown`, `ArrowUp`    | When vertical, Down moves the divider down and shows more of Before | Handle | `../behavior-tests/src/image-compare/ImageCompare.test.tsx` "moves down with Down when vertical"                  |

## Accessibility

| Part    | Sets                                                                                       | So that                                                                        |
| ------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Handle  | a nested `<input type="range">` with `min="0"`, `max="100"`, `step` and the value          | the comparison is read as a slider with its value, and works with every reader |
| Handle  | `aria-valuetext` with the long unit, or from `aria-valuetext` or `getAriaValueText`        | the value is read as "50 percent", or as the app words it                      |
| Handle  | `aria-controls` to the Before and After layers                                             | the slider says what it changes                                                |
| Handle  | `aria-orientation="vertical"` when vertical                                                | the reader says which keys move it                                             |
| Handle  | `aria-label` or `aria-labelledby` moved to the input; a development warning without either | the slider has a name, such as the id of a `<figcaption>`                      |
| Divider | `aria-hidden="true"`                                                                       | the line is drawn only; the slider already says where it is                    |

- The Root has no role: it is the press surface. Wrap it in a `<figure>` with a `<figcaption>` to name the comparison.
- Give each image its own `alt`: both layers stay in the page, so a reader can reach both.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the slider has not been tested by hand.

## Focus order

1. The Handle is one tab stop.
2. A mouse or pen press on the Root focuses the Handle without scrolling the page; so does a touch tap.

## Or something else

Pick by what is compared.

| Component        | Pick it when                                                     |
| ---------------- | ---------------------------------------------------------------- |
| [Slider](slider) | the value is a number to pick, not a view over two layers        |
| [Tabs](tabs)     | the two versions should be shown one at a time, not side by side |

## Examples

| Example      | How                                                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `hero`       | One photo in both layers, greyed in Before, a white Divider and a round Handle with arrows.                                                            |
| `vertical`   | `orientation="vertical"`: Before above After, a horizontal Divider, the Handle reports `aria-orientation`, and Down shows more of Before.              |
| `controlled` | `value` and `onValueChange` held by the page: three buttons set 0, 50 or 100, a drag or a key writes back, and the text under it reads the same state. |

## Animation

```css
.Root:not([data-dragging]) > .Before,
.Root:not([data-dragging]) > .After {
  transition: clip-path 0.2s ease-out;
}
.Root:not([data-dragging]) > .Divider,
.Root:not([data-dragging]) > .Handle {
  transition:
    inset-inline-start 0.2s ease-out,
    top 0.2s ease-out;
}
```

ImageCompare has no open or close state to animate. The Root sets `--image-compare-position`, which both layers' `clip-path`, the Divider and the Handle read, so a transition on those properties, left off while `[data-dragging]`, eases a move made with the keys or a tap. Style `[data-dragging]`, `[data-disabled]` and `[data-orientation]` directly.
