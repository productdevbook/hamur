# Input

## Intro

A native input element that works with Field out of the box: it takes Field's label, description, validation and state attributes.

## Pattern

Text input

## Keyboard

Input is a native `<input>`; the browser handles its keys.

## Accessibility

| Part  | Sets                                                                    | So that                                               |
| ----- | ----------------------------------------------------------------------- | ----------------------------------------------------- |
| Input | renders an `<input>`                                                    | the browser's own editing, autofill and keyboard work |
| Input | the label, `aria-describedby` and `aria-invalid` of the Field around it | the input is read with its name, hint and error       |

## Focus order

1. Input is one tab stop.

## Or something else

Pick by what the person types.

| Component                    | Pick it when                                              |
| ---------------------------- | --------------------------------------------------------- |
| [NumberField](number-field)  | the value is a number with steps or a range               |
| [OTPField](otp-field)        | the value is a one-time code typed character by character |
| [Autocomplete](autocomplete) | typing should suggest values                              |
| [Field](field)               | the input needs a label, a description and an error       |

## Examples

| Example  | How                                                                                                                              |
| -------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A styled text input with a placeholder.                                                                                          |
| `states` | An Input in a Field whose `data-focused`, `data-filled`, `data-touched` and `data-dirty` light up four badges through CSS alone. |

## Animation

Input has no open or close state to animate; style `data-focused` and `data-invalid` directly.
