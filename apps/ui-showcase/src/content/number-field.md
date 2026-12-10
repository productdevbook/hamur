# NumberField

## Intro

A numeric input with increment and decrement buttons and a scrub area. It parses and formats numbers for the locale and steps by `step`, `smallStep` or `largeStep`.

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

| Example | How                                                                         |
| ------- | --------------------------------------------------------------------------- |
| `hero`  | A number field with a scrub area label and increment and decrement buttons. |

## Animation

NumberField has no open or close state to animate; style `data-scrubbing` and `data-focused` directly.
