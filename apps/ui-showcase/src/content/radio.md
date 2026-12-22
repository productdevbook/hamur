# Radio

## Intro

One radio button of a RadioGroup. It renders its own element for the circle and a hidden native input beside it.

## Pattern

Radio button (inside a radio group)

## Keyboard

| Keys                                              | Does                                            | Part | Test                                                                                                         |
| ------------------------------------------------- | ----------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------ |
| `ArrowDown`, `ArrowUp`, `ArrowLeft`, `ArrowRight` | Selects the next or previous radio of the group | Root | `src/radio/root/RadioRoot.test.tsx` "does not propagate a click to ancestors when selecting with arrow keys" |

## Accessibility

| Part      | Sets                                                                          | So that                                                             |
| --------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Root      | `role="radio"`, `aria-checked`                                                | a screen reader reads it as a radio button and whether it is chosen |
| Root      | `aria-labelledby` to an associated label                                      | a `<label>` or Field label names the radio                          |
| Root      | a hidden `<input type="radio">` with `aria-hidden="true"` and `tabindex="-1"` | the form gets the value without a second control to read or tab to  |
| Indicator | renders a `<span>` with your mark                                             | the dot is decoration; the state is on Root                         |

- A native `<label>`, around the radio or pointing at it with `for`, names the default Root after it mounts, so the server's HTML has no name yet. For a name in the server's HTML, set `nativeButton` and render Root as a `<button>`, which the label names by itself, or set `aria-label`.

## Focus order

1. The group is one tab stop: the checked radio, or the first one.
2. Arrow keys move to and select the other radios.

## Or something else

Pick by how the radios are used.

| Component                 | Pick it when                                        |
| ------------------------- | --------------------------------------------------- |
| [RadioGroup](radio-group) | you need the group itself: its value, name and keys |
| [Checkbox](checkbox)      | each option can be on or off on its own             |
| [Switch](switch)          | a single setting is on or off                       |

## Examples

Radio is shown in RadioGroup's examples; it has no demo of its own.

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .Indicator {
    transition: transform 100ms;
  }
}

.Indicator[data-starting-style],
.Indicator[data-ending-style] {
  transform: scale(0);
}
```

With reduced motion there is no transition, and the dot appears and disappears at once: Base UI waits only for animations that run.
