# CurrencyInput

## Intro

A text input for an amount of money in one currency, formatted as it is typed: `$1,234.56` in English, `1.234,56 €` in German, lakh groups in India and Arabic-Indic digits in Egypt. `currency` is the ISO 4217 code and `locale` the language that writes it; the groups, the decimal mark, the digits and the side of the symbol all come from `Intl.NumberFormat`. Each currency keeps its own number of decimals, read from the ISO 4217 list: 2 for the dollar and the euro, 0 for the yen, 3 for the Kuwaiti dinar. `format` passes the display options that can be typed back, such as the accounting form or more decimals.

`Root` holds the value, an exact decimal string such as `"1234.5"`, or `null` when the field is empty: `value` or `defaultValue`, and `onValueChange` with the text the Input shows in its event details. The value is never a number, so no amount is rounded by floating point; send it to the server as it is, and shift the decimal mark by `CurrencyInput.getFractionDigits` when an API wants minor units. `onValueCommitted` is called when the field is left after an edit, and `onValueInvalid` when a typed or pasted character is refused, which changes nothing in the field. `Input` is the `input` the user types in: the caret stays after each typed digit while the groups move, `.` and `,` both type the decimal mark in every locale, a letter is refused, a pasted `1.234,56` or `$1,234.56` is read as an amount, and undo and redo work on the component's own history.

`min` and `max` make an amount out of range invalid for the form, never clamped: what the user typed stays. A `min` of 0 or more also refuses the minus key. `-` changes the sign; with the accounting form, `(` does too. `fixedDecimalEntry` types the cents too, as on a payment terminal: `1025` is `10.25`. `formatOnBlur` shows the plain amount while the field has focus and the formatted one once it is left. A change of `currency` with fewer decimals rounds the value once and reports it through `onValueChange`, so the text and the form value always agree. `CurrencyInput.format` and `CurrencyInput.parse` format and read an amount with the same rules outside the field, for a summary or a stored value.

With `currencyPlacement="outside"` the currency leaves the Input's text and `Symbol` draws it, hidden from assistive technology, and tells the side the locale puts it on, so a layout can place it there. The label must then name the currency, as "Amount (EUR)", since the Symbol is not read. Inside a Field, the Input is the Field's control: `Field.Label` names it and `Field.Description` and `Field.Error` describe it. The form gets the value under `name` from a hidden number input the Root renders last, without the currency or the groups; it carries `required`, `min` and `max`, so `Field.Error` with `match="valueMissing"`, `match="rangeUnderflow"` or `match="rangeOverflow"` shows the app's message. Put the currency in a separate form entry, such as a `select` with `autocomplete="transaction-currency"`, and give the Input `autoComplete` `transaction-amount`. A form reset brings back `defaultValue`.

Negatives are written with a real minus sign, which screen readers read. The accounting form, parentheses around a negative amount, is shown only while the field is not focused, since most screen readers do not read parentheses as a sign: say it in `Field.Description` ("Negative amounts are shown in parentheses"), and never mark a negative by color alone. For a left-to-right amount in a right-to-left page, put `dir="ltr"` on the Root.

## Pattern

A text input (implicit `role="textbox"`) whose text the component formats as an amount of money while it is typed, with an optional decorative currency symbol beside it and a hidden number input that holds the form value

## Keyboard

| Keys                           | Does                                                                                  | Part  | Test                                                                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Digits                         | Inserts the digit at the caret; the groups are written again and the caret follows it | Input | `../behavior-tests/src/currency-input/CurrencyInput.test.tsx` "shows the grouped 1234567 after typing it in Amount, with one onValueChange per digit"                     |
| Characters                     | A letter or another character the amount does not take changes nothing                | Input | `../behavior-tests/src/currency-input/CurrencyInput.test.tsx` "changes nothing for a letter, prevents its beforeinput and reports the text with it to onValueInvalid"     |
| `.`, `,`                       | Types the decimal mark, whatever the locale writes                                    | Input | `../behavior-tests/src/currency-input/CurrencyInput.test.tsx` "takes . and , alike as the mark in Euro"                                                                   |
| `-`                            | Changes the sign; the caret keeps its place                                           | Input | `../behavior-tests/src/currency-input/CurrencyInput.test.tsx` "toggles the sign with - after 12 in Amount, the caret still after the 2"                                   |
| `Backspace`                    | Deletes the digit before the caret, past the group marks                              | Input | `../behavior-tests/src/currency-input/CurrencyInput.test.tsx` "deletes the 1 with Backspace right after the group mark of 1,234, the caret before the 2"                  |
| `Backspace`, `Delete`          | Next to the decimal mark, moves the caret over it instead of joining the digits       | Input | `../behavior-tests/src/currency-input/CurrencyInput.test.tsx` "steps over the mark of 12.34 with Backspace after it and Delete before it, both prevented"                 |
| `Control+Z`, `Meta+Z`          | Undoes the last edit; `Meta+Z` on Apple platforms                                     | Input | `../behavior-tests/src/currency-input/CurrencyInput.test.tsx` "undoes for code KeyZ with key я, with Meta+Z and not Ctrl+Z on Apple platforms, and the reverse elsewhere" |
| `Control+Shift+Z`, `Control+Y` | Redoes the edit undone last                                                           | Input | `../behavior-tests/src/currency-input/CurrencyInput.test.tsx` "restores the value and the caret with Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y"                                     |

## Accessibility

| Part   | Sets                                                                                                                                               | So that                                                                             |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Input  | a plain `input` with no `role`, no `aria-roledescription` and no `aria-valuenow`; `value` is the formatted text                                    | it is read as the text field it is, with the amount the user sees                   |
| Input  | `aria-labelledby` the Field label, `aria-describedby` its description and errors, `aria-invalid`, `aria-required`                                  | the name, the currency, the error and the rule are said with the field              |
| Input  | `inputmode` `decimal` (`numeric` for a currency with no decimals, `text` on iOS when negatives are allowed), `autocorrect` off, `spellcheck` false | the keyboard has the keys the amount needs, and nothing rewrites the text by itself |
| Input  | a minus sign (U+2212) for a negative amount while focused, the accounting parentheses only while not focused                                       | screen readers say "minus" where they would skip a hyphen or the parentheses        |
| Symbol | `aria-hidden="true"`, no role                                                                                                                      | the currency is seen beside the field and said by its label, not twice              |
| Root   | the hidden `input type="number"` with `tabindex="-1"`, `aria-hidden="true"`, `name`, `required`, `min`, `max` and `step="any"`                     | the form value and its validity never add a stop or a name                          |

- No live region: inserted groups, padding on blur, a refused key and a value rounded by a currency change are not announced. The description says the currency and, with the accounting form, how negatives are shown.
- An amount out of range is never changed: it stays as typed and the form reports it.
- An invalid submit focuses the Input through the hidden input.
- Server rendering: the formatted text, the hidden value and range and the Symbol's text and side are in the server markup; `inputmode` takes the device's value after hydration.
- Screen readers: how VoiceOver, NVDA and JAWS read the text as groups are inserted has not been tested by hand.

## Focus order

1. The Input is one tab stop; the Symbol and the hidden input are never focused.
2. Focus by Tab, by the label or by the app keeps the selection the browser puts there; nothing takes focus on mount or on a form reset.

## Or something else

| Component                   | Pick it when                                                                                 |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| [NumberField](number-field) | the amount steps up and down by a fixed step, such as a quantity or a price in whole dollars |
| [MaskedInput](masked-input) | the value is a card number, an account number or another code with a fixed pattern           |
| [Input](input)              | the value is free text                                                                       |

## Examples

| Example         | How                                                                                                                         |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `hero`          | A price in US dollars with `min` 0, so the minus key is refused, and `autoComplete` `transaction-amount`.                   |
| `transfer`      | An amount held by the app with a currency picked beside it; the yen rounds it once, the dinar shows three decimals.         |
| `locale`        | The same euro amount in five locales: groups, the decimal mark, Arabic-Indic digits and the symbol's side.                  |
| `outside`       | `currencyPlacement="outside"` with a `Symbol` after the amount, as German writes the euro, and a label naming the currency. |
| `accounting`    | A balance shown in parentheses when negative and with a minus sign while edited, said in `Field.Description`.               |
| `fixed-decimal` | `fixedDecimalEntry`: the digits fill the amount from the cents, as on a payment terminal.                                   |
| `validation`    | A transfer from $10.00 to $5,000.00, with a message for each bound when the field is left.                                  |
| `form`          | A `required` amount with a `max` in a form, with a message for a missing and a too large amount, and a reset.               |

## Animation

```css
.Input[data-negative] {
  color: oklch(57.7% 0.245 27.325deg);
}
.Symbol[data-side='inline-start'] {
  order: -1;
}
```

Nothing animates on its own. The Root, the Input and the Symbol have `data-negative` while the value is below zero, `data-focused` while the Input has focus and `data-disabled`; the Root and the Input also have `data-filled` once there is a value and the Field's `data-invalid`, `data-touched` and `data-dirty`. The Symbol's `data-side` is `inline-start` or `inline-end`, the side the locale puts the currency on in logical order, so a flex layout can place it with `order` wherever it is in the markup.
