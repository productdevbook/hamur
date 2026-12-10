# OTPField

## Intro

A one-time password input made of single-character slots. Typing moves to the next slot, pasting fills them all, and the value is one string.

## Pattern

Group of text inputs with one tab stop

## Keyboard

| Keys                      | Does                                                 | Part  | Test                                                                                                                           |
| ------------------------- | ---------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------ |
| Characters                | Fills the slot and moves to the next one             | Input | `src/otp-field/input/OTPFieldInput.test.tsx` "moves focus to the next slot after typing"                                       |
| `ArrowLeft`, `ArrowRight` | Moves between slots                                  | Input | `src/otp-field/input/OTPFieldInput.test.tsx` "moves focus with arrow keys"                                                     |
| `Home`                    | Moves to the first slot                              | Input | `src/otp-field/input/OTPFieldInput.test.tsx` "moves focus to the first slot with Home"                                         |
| `End`                     | Moves to the first empty slot at the end             | Input | `src/otp-field/input/OTPFieldInput.test.tsx` "moves focus to the empty end slot with End"                                      |
| `Backspace`               | Deletes the character and moves to the previous slot | Input | `src/otp-field/input/OTPFieldInput.test.tsx` "deletes the current character and moves focus to the previous slot on backspace" |
| `Delete`                  | Deletes the character and stays in the slot          | Input | `src/otp-field/input/OTPFieldInput.test.tsx` "deletes the current character with Delete without moving focus"                  |

## Accessibility

| Part      | Sets                                                                 | So that                                                     |
| --------- | -------------------------------------------------------------------- | ----------------------------------------------------------- |
| Root      | `role="group"`, `aria-labelledby` to the Field label                 | the slots are read as one named field                       |
| Input     | `tabindex="0"` on the active slot only                               | `Tab` passes the whole code in one step                     |
| Input     | the field's label on the first slot, your `aria-label` on the others | each slot can be named, such as "Character 2 of 6"          |
| Input     | `aria-invalid` when validation fails                                 | the error state is read on every slot                       |
| Separator | `role="separator"`                                                   | a visual break between groups of slots is announced as such |

## Focus order

1. The field is one tab stop: the active slot, which is the first empty one.
2. Typing and the arrow keys move between slots; `Tab` leaves the field.

## Or something else

Pick by what is typed.

| Component                   | Pick it when                                                         |
| --------------------------- | -------------------------------------------------------------------- |
| [Input](input)              | the value has no fixed length or is not typed character by character |
| [NumberField](number-field) | the value is a number to step up and down                            |

## Examples

| Example           | How                                                                       |
| ----------------- | ------------------------------------------------------------------------- |
| `hero`            | A six-digit code that moves to the next slot as you type.                 |
| `alphanumeric`    | `validationType` accepts letters and digits for recovery or invite codes. |
| `grouped`         | Separator splits the slots into groups, such as 123-456.                  |
| `custom-sanitize` | `normalizeValue` uppercases what is typed before it is accepted.          |
| `password`        | `mask` hides the characters while they are typed.                         |

## Animation

OTPField has no open or close state to animate; style `data-filled`, `data-focused` and `data-complete` directly.
