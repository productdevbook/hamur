# NumberField

## Intro

A numeric input with increment and decrement buttons and a scrub area. It parses and formats numbers for the locale and steps by `step`, `smallStep` or `largeStep`.

A number field that saves to a server takes `valueCommittedAction`: an async function called after `onValueCommitted` with the committed value and the same details, plus a `signal`, so typing stays local and only the finished number is sent. While its promise is pending, its parts get `data-pending` and it can still be changed. When it resolves, the value is kept; when it rejects or throws, an uncontrolled number field shows the last confirmed value again and `onActionError` is called with the reason (without it, the browser's reportError gets it). A controlled number field keeps showing its `value` prop, so put the earlier value back in `onActionError`. A commit made while one is pending waits for it, and a later commit replaces the waiting one. In React the action runs inside a Transition (startTransition).

## Pattern

Spin button behavior on a text input

## Keyboard

| Keys                               | Does                                             | Part  | Test                                                                                                                                            |
| ---------------------------------- | ------------------------------------------------ | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowUp`                          | Increases the value by `step`                    | Input | `src/number-field/input/NumberFieldInput.test.tsx` "should increment on keydown ArrowUp"                                                        |
| `ArrowDown`                        | Decreases the value by `step`                    | Input | `src/number-field/input/NumberFieldInput.test.tsx` "should decrement on keydown ArrowDown"                                                      |
| `Shift+ArrowUp`, `Shift+ArrowDown` | Steps by `largeStep`                             | Input | `src/number-field/root/NumberFieldRoot.test.tsx` "should increment the value by the default `largeStep` prop of 10 while holding the shift key" |
| `Alt+ArrowUp`, `Alt+ArrowDown`     | Steps by `smallStep`                             | Input | `src/number-field/input/NumberFieldInput.test.tsx` "uses smallStep and snapOnStep when holding Alt with ArrowUp/ArrowDown"                      |
| `Home`                             | Sets the value to `min`                          | Input | `src/number-field/input/NumberFieldInput.test.tsx` "should set the value to min on keydown Home"                                                |
| `End`                              | Sets the value to `max`                          | Input | `src/number-field/input/NumberFieldInput.test.tsx` "should set the value to max on keydown End"                                                 |
| Characters                         | Lets through only what the number format accepts | Input | `src/number-field/input/NumberFieldInput.test.tsx` "should not allow non-numeric characters on keydown"                                         |

## Accessibility

| Part      | Sets                                                                       | So that                                                                |
| --------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Input     | `aria-roledescription="Number field"`                                      | a screen reader says it is a number field                              |
| Input     | `aria-labelledby` to the Field label, `aria-invalid` when validation fails | the field is read with its name and error state                        |
| Increment | `aria-label="Increase"`, `aria-controls` to the input, `tabindex="-1"`     | the button is named and points at the input, without an extra tab stop |
| Decrement | `aria-label="Decrease"`, `aria-controls` to the input, `tabindex="-1"`     | the same for the other button                                          |
| Group     | `role="group"`                                                             | the input and its buttons are read as one control                      |
| ScrubArea | `role="presentation"`                                                      | the drag area is not read                                              |

- Pending sets no `aria-busy` and announces nothing, and a pending number field stays focusable and operable.
- A rejected action rolls the number field back, which a screen reader reads as a plain value change or not at all. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. Input is the only tab stop; Increment and Decrement are reached with the pointer.

## Or something else

Pick by how the number is entered.

| Component             | Pick it when                                                      |
| --------------------- | ----------------------------------------------------------------- |
| [Slider](slider)      | the value is picked along a range by dragging                     |
| [Input](input)        | the text only looks like a number, such as a phone or card number |
| [OTPField](otp-field) | the value is a one-time code                                      |

## Examples

| Example  | How                                                                                                                                |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A number field with a scrub area label and increment and decrement buttons.                                                        |
| `format` | `format` with a `unit` style in degrees Celsius and a `percent` style: the text carries the unit, the value stays a number.        |
| `steps`  | `step` 5, `smallStep` 1 with Alt, `largeStep` 25 with Shift, and `snapOnStep`: a Shift step from 45 lands on 50, a typed 42 on 45. |

## Animation

NumberField has no open or close state to animate; style `data-scrubbing` and `data-focused` directly.
