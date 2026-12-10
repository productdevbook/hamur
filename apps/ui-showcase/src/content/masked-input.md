# MaskedInput

## Intro

A text input that formats what is typed to a fixed pattern: a phone number, a card number, an expiry date, a code. `mask` is the pattern, where `9` is a digit, `a` a letter, `*` either and every other character a literal the component writes itself; it can also be an array of literal strings and one-character regular expressions, or a function of the raw value that returns either, so a card number can switch its grouping by brand. `tokens` adds or redefines slot characters, each a pattern and an optional transform, such as one that upper-cases letters.

`Root` holds the raw value, the slot characters without the literals: `value` or `defaultValue`, and `onValueChange` with the formatted text and whether every slot is filled in its event details. `onValueComplete` is called when the last slot fills and `onValueInvalid` when a typed or pasted character is refused, which changes nothing in the field. `Input` is the `input` the user types in: the caret skips the literals, a paste or an autofill is conformed to the mask, and undo and redo work on the component's own history. `Guide` is drawn behind the text and shows the slots still to fill, each as `placeholderChar`; it is hidden from assistive technology.

`normalizeValue` cleans every incoming text before it is conformed, such as a leading `+1` an autofill adds to a national number. `overwrite` makes typing replace the character after the caret instead of shifting the rest. `formatOnBlur` shows the raw characters while the field has focus and the formatted text once it is left. The public functions `MaskedInput.format` and `MaskedInput.conform` format a raw value and conform a text with the same mask outside the field, for a summary or a stored value.

Inside a Field, the Input is the Field's control: `Field.Label` names it and `Field.Description` and `Field.Error` describe it. The form gets the raw value under `name` from a hidden input the Root renders last, or the formatted text with `formValue="formatted"`; that hidden input also carries `required` and the mask's pattern, so an empty value is a missing value and an incomplete one a pattern mismatch for `Field.Error` with `match="valueMissing"` or `match="patternMismatch"`. Field's `validate` receives the same string, so a card number's check digit is checked on the raw digits. A form reset brings back `defaultValue`.

Never put the mask syntax in `placeholder`: a screen reader reads "nine nine nine" or "underscore underscore", and some keep reading the placeholder after the user typed. A sample value is allowed. Say the format in `Field.Description` ("10 digits, area code first"), and the characters the field takes when it refuses some ("Letters and digits only"), since a refused key is not announced. For a phone number, a card number or an IBAN in a right-to-left page, put `dir="ltr"` on the Root; the Input and the Guide follow it.

## Pattern

A text input (implicit `role="textbox"`) whose text the component formats as it is typed, with a decorative guide behind it and a hidden input that holds the form value

## Keyboard

| Keys                           | Does                                                                                | Part  | Test                                                                                                                                                   |
| ------------------------------ | ----------------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Characters                     | Fill the next slot, with the literals before it                                     | Input | `../behavior-tests/src/masked-input/MaskedInput.test.tsx` "shows (555) 123-4567 after typing 5551234567, with one onValueChange per digit"             |
| Characters                     | A character the slot does not take changes nothing                                  | Input | `../behavior-tests/src/masked-input/MaskedInput.test.tsx` "changes nothing for a letter, prevents its beforeinput and reports (555a to onValueInvalid" |
| `Backspace`                    | Deletes the slot character before the caret, past the literals, and shifts the rest | Input | `../behavior-tests/src/masked-input/MaskedInput.test.tsx` "deletes the digit before the literal with Backspace right after"                            |
| `Delete`                       | Deletes the slot character after the caret, past the literals                       | Input | `../behavior-tests/src/masked-input/MaskedInput.test.tsx` "deletes the next digit with Delete right before a literal"                                  |
| `Control+Z`, `Meta+Z`          | Undoes the last edit; `Meta+Z` on Apple platforms                                   | Input | `../behavior-tests/src/masked-input/MaskedInput.test.tsx` "undoes with Meta+Z and not Ctrl+Z on Apple platforms, and the reverse elsewhere"            |
| `Control+Shift+Z`, `Control+Y` | Redoes the edit undone last                                                         | Input | `../behavior-tests/src/masked-input/MaskedInput.test.tsx` "restores the value and the caret with Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y"                      |

## Accessibility

| Part  | Sets                                                                                                                                                | So that                                                                    |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Input | a plain `input` with no `role`, no `placeholder` and no `aria-placeholder`; `value` is the formatted text                                           | it is read as the text field it is, with the text the user sees            |
| Input | `aria-labelledby` the Field label, `aria-describedby` its description and errors, `aria-invalid`, `aria-required`                                   | the name, the format, the error and the rule are said with the field       |
| Input | `inputmode` from the mask (`numeric` for digits only), `autocapitalize` `characters` for upper-cased letters, `autocorrect` off, `spellcheck` false | the phone keyboard fits the slots, and nothing rewrites the text by itself |
| Guide | `aria-hidden="true"`, no role                                                                                                                       | the slots still to fill are seen but never read                            |
| Root  | the hidden input with `tabindex="-1"`, `aria-hidden="true"`, `name`, `required` and the mask's `pattern`                                            | the form value and its validity never add a stop or a name                 |

- No live region: a literal written for the user, a refused character and a complete value are not announced. The description says the format and the characters the field takes.
- An invalid submit focuses the Input through the hidden input.
- Server rendering: the formatted text, `inputmode`, the hidden value and pattern and the Guide's template are in the server markup, so nothing changes at hydration.
- Screen readers: how VoiceOver, NVDA and JAWS read the text as literals are added has not been tested by hand.

## Focus order

1. The Input is one tab stop; the Guide and the hidden input are never focused.
2. Focus by Tab, by the label or by the app keeps the selection the browser puts there; nothing takes focus on mount or on a form reset.

## Or something else

| Component                   | Pick it when                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------- |
| [NumberField](number-field) | the value is a number or an amount: grouping, decimals, a sign, steps up and down                 |
| [DateField](date-field)     | the value is a date: segments that know the days of each month and the locale's order             |
| [OTPField](otp-field)       | the value is a one-time code typed one character per box                                          |
| [Input](input)              | the value has no fixed pattern, such as a name, an email address or an international phone number |

## Examples

| Example          | How                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------ |
| `hero`           | A phone number with a Guide; `normalizeValue` drops a leading `+1` from an autofill or a paste.              |
| `card`           | A card number whose `mask` function groups 15 digits for 34 and 37, checked by Field's `validate`.           |
| `expiry`         | An expiry date `99/99` with one message for an incomplete date and one for a month over 12.                  |
| `code`           | A gift card code whose `tokens` upper-case letters, typed over with `overwrite`.                             |
| `format-on-blur` | A phone number with `formatOnBlur`: raw digits while focused, formatted once the field is left.              |
| `controlled`     | The raw `value` held by the app, set and cleared from outside, its formatted text from `MaskedInput.format`. |
| `form`           | A `required` phone number in a form, with a message for a missing and an incomplete value, and a reset.      |

## Animation

```css
.Guide[data-complete] {
  visibility: hidden;
}
.Input[data-focused] + .Guide [data-remaining] {
  opacity: 0.6;
}
```

Nothing animates on its own. The Root, the Input and the Guide have `data-filled` once a slot holds a character, `data-complete` once every slot is filled and `data-focused` while the Input has focus; the Root and the Input also carry the Field's `data-invalid`, `data-touched` and `data-dirty`. The Guide's two children are `[data-typed]`, the text the Input shows kept invisible so it only takes its width, and `[data-remaining]`, the rest of the template.
