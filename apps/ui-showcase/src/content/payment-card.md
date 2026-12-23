# PaymentCard

## Intro

The card number, expiry date and security code of a checkout, sharing one brand. If your payment processor offers hosted fields, use those instead: a page that renders its own card inputs takes the card data into its own scope under PCI DSS, and these parts neither replace hosted fields nor can style them. Use these parts when you already handle card data, or inside a processor's own frame.

The platform alone is enough when you only need autofill: three plain inputs with `autocomplete="cc-number"`, `cc-exp` and `cc-csc` and `inputmode="numeric"` fill and submit. These parts add grouping that keeps the caret, the brand, the check digit and expiry checks, and the link between the fields. Grouping and naming need no part either: a `fieldset` with a `legend` names the card, and the cardholder name is a plain input with `autocomplete="cc-name"`.

`Root` holds the brand table, the brand the number is recognized as, `disabled`, `readOnly`, `autoAdvance` and the `labels` of brands and errors. `Number`, `Expiry` and `Cvc` are each the control of a Field of their own, and each has its own `value` or `defaultValue`: digits, with the expiry as `MMYY`. `onValueChange` carries in its event details whether the value is complete and what is wrong with it (`incomplete`, `invalid-number`, `unsupported-brand`, `invalid-month`, `expired` or `too-far`), with the brand and formatted text of the number and the month and year of the expiry. `onValueComplete` fires when a value becomes complete, with a controlled `value` once the app has taken it; `onValueInvalid` fires when a character is refused. `Brand` shows the brand's name and is empty while the digits can still become several; a logo is yours, through `render` or a selector on `data-brand`.

The table holds Visa, Mastercard, American Express, Diners Club, Discover, JCB, UnionPay, Maestro and Troy. Card schemes change their ranges, so `brands` replaces the table and `acceptedBrands` limits which ids are taken.

A pasted or filled text with too many digits is refused whole, and a value the app sets keeps all of its digits and is invalid: cut short, either could be another card's number. A year of four digits that is pasted or filled in (`12/2029`, `2029-12`) is shortened. The expiry input has the placeholder `MM/YY`, which browsers read to choose the format they fill, and no part writes `maxlength`, which would make a browser cut a filled number short. Say the format in the label or the description as well, since a placeholder disappears.

The visible inputs never have a `name`, so a card is not submitted unless you ask for it. A `name` on a part or on its Field submits the digits through a hidden input, and then card data reaches your server: leave names out when a script of your payment provider reads the values instead. The hidden input also carries `required` and the pattern of the complete value, so an empty value is a missing value and a short one a pattern mismatch; the other errors are custom validity with the message from `labels`. A Field's `validate` runs after them. The expiry is judged again when the page is shown or focused and when the form is submitted, so a page left open past the end of a month does not submit an expired card. No value is cleared on an error, a form reset restores `defaultValue`, and no digit is written to an attribute other than `value`.

Focus never moves by default. With `autoAdvance`, it moves to the next card input once a typed digit at the end completes a value that nothing can follow, and the app has taken it if it controls the value: a 16 digit Visa does not move, since 19 digits exist. A paste, an autofill, an undo or a value the app sets never moves it. Backspace in an empty input goes back without deleting. Other fields between the card inputs are skipped, so put the cardholder name first or last. Say in visible text before the fields that focus moves (WCAG 2.2, success criterion 3.2.2).

## Pattern

Three text inputs (implicit `role="textbox"`), each with a label, a description and an error of its own, in a `fieldset` of yours

## Keyboard

| Keys                           | Does                                                              | Part                 | Test                                                                                                 |
| ------------------------------ | ----------------------------------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------- |
| Digits                         | Fill the value; the number is grouped as its brand prints it      | Number, Expiry, Cvc  | `../behavior-tests/src/payment-card/PaymentCard.test.tsx` "groups by the brand while typing and submits digits"                                          |
| `2` to `9`, `/`               | Pad the month to two digits                                       | Expiry               | `../behavior-tests/src/payment-card/PaymentCard.test.tsx` "a first digit from 2 to 9 is padded"                                                          |
| `Backspace`, `Delete`          | Delete the digit beside the caret, past the space or the slash    | Number, Expiry, Cvc  | `../behavior-tests/src/payment-card/PaymentCard.test.tsx` "removes the digit beside the separator on $name"                                              |
| `Backspace`                    | In an empty input with `autoAdvance`, goes to the previous one    | Expiry, Cvc          | `../behavior-tests/src/payment-card/PaymentCard.test.tsx` "goes back from an empty input on Backspace and deletes with the next press"                   |
| `Control+Z`, `Meta+Z`          | Undoes the last edit; `Meta+Z` on Apple platforms                 | Number, Expiry, Cvc  | `../behavior-tests/src/payment-card/PaymentCard.test.tsx` "undoes and redoes a typed digit"                                                              |
| `Control+Shift+Z`, `Control+Y` | Redoes the edit undone last                                       | Number, Expiry, Cvc  | `../behavior-tests/src/payment-card/PaymentCard.test.tsx` "undoes and redoes a typed digit"                                                              |

## Accessibility

| Part                | Sets                                                                                                                  | So that                                                              |
| ------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Number, Expiry, Cvc | a plain `input` with `inputmode="numeric"` and its `cc-*` autofill token                                               | the phone shows digits and the browser can fill the card (WCAG 1.3.5) |
| Number, Expiry, Cvc | the Field's `aria-labelledby`, `aria-describedby` and `aria-invalid`; `aria-required` when required                     | the name, the hint and the error are said with the field             |
| Expiry              | the placeholder `MM/YY`                                                                                                 | the format is shown and browsers fill it                             |
| Brand               | the brand's name as text                                                                                              | the brand is never told by colour or a logo alone                    |

- No live region. Put `Brand` in the number's `Field.Description`, and say in the security code's description where the code is and how many digits it has.
- Errors show when the Field says so (`validationMode`), so use `onBlur` or `onSubmit`.
- Name the group with a `fieldset` and `legend`, and keep each label clear without it.
- Server rendering: the inputs, the formatted default values, the placeholder and an empty `Brand` are in the server markup. The brand and the expiry check, which reads the clock, are set in the browser.
- Screen readers: how VoiceOver, NVDA and JAWS read the spaces and the slash as they are added, and a change of brand, has not been tested by hand. Neither has autofill of a saved card in Chrome, Safari and iOS, or Android keyboards.

## Focus order

1. Number, Expiry and Cvc are one tab stop each, in document order; the hidden inputs are never focused.
2. Nothing takes focus on mount or on a form reset. Focus moves on its own only with `autoAdvance`.

## Or something else

| Component                   | Pick it when                                                  |
| --------------------------- | ------------------------------------------------------------- |
| [MaskedInput](masked-input) | the value has one fixed pattern, such as a gift card code     |
| [MonthField](month-field)   | the expiry should be two spinbutton segments, not one box     |
| [OTPField](otp-field)       | the value is a one-time code typed one character per box      |
| [Input](input)              | the value is free text, such as the cardholder name           |

## Examples

| Example        | How                                                                                                  |
| -------------- | ---------------------------------------------------------------------------------------------------- |
| `hero`         | The number with its brand, the expiry, the security code and the cardholder name in a `fieldset`.    |
| `form`         | A required card with `acceptedBrands`, submitted under the names of the Fields, with a reset.        |
| `auto-advance` | `autoAdvance` with a visible note, and a security code hint that follows the brand.                  |

## Animation

```css
.Number[data-brand='visa'] {
  background-image: url('/visa.svg');
}
.Cvc[data-complete] {
  border-color: green;
}
```

Nothing animates on its own. The Root, the Brand and the inputs have `data-brand` once it is certain, and `data-disabled` and `data-readonly`; the inputs also `data-filled`, `data-complete`, `data-focused` and the Field's `data-valid`, `data-invalid`, `data-touched` and `data-dirty`.
