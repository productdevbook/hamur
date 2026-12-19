# PhoneInput

## Intro

An international phone number field: a country picker beside a text input that formats the number as it is typed. The value is the number in E.164 (`+905321234567`) and the country is kept apart, as a region code (`TR`); the two follow each other. A calling code typed with a leading `+`, or pasted with the number, moves the country to its region; a country picked from the list keeps the digits already typed and changes the code before them. A number typed without `+` is read in the country, and `format` chooses whether the Input shows it grouped (`international`, the default) or in the region's national format (`national`).

The numbering data is not bundled. `metadata` takes the regions by code from `@hamur/phone-data`, either the whole set or a merge of its modules, and `loadMetadata` returns the group of a calling code `metadata` lacks, so a form can start with the small `codes` module and load a region's formats when it is chosen. `countries` limits and orders the regions the list offers; by default it is every region of `metadata`, sorted by name in `locale`. A region's name comes from `Intl.DisplayNames`, or from `getCountryName`.

`Root` takes `value` or `defaultValue` for the number and `country` or `defaultCountry` for the region. `onValueChange` reports the E.164 number with the reason, `onCountryChange` the region, and `onValueInvalid` text that was typed, pasted or dropped and is not a number, which changes nothing. Validation is by length only: the hidden input carries a pattern of the possible lengths of the region, so an incomplete number is a `patternMismatch` for `Field.Error` and `Root` has `data-possible` once it is long enough. Whether a number is assigned is for the app to decide; `PhoneInput.parse`, `PhoneInput.format` and `PhoneInput.getCountries` read and write numbers outside the field.

Inside a Field, the Input is the Field's control and `Field.Label` names the group. The form gets the number under `name` from a hidden input the Root renders last, and the region under `countryName` from a second one.

## Pattern

A group holding a country picker (a combobox button that opens a dialog with a search and a list, `aria-haspopup="dialog"`) and a `tel` text input

## Keyboard

| Keys             | Does                                                                    | Part   | Test                                                                                                                            |
| ---------------- | ----------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Digits           | Fill the national number, grouped as the region writes it               | Input  | `../behavior-tests/src/phone-input/PhoneInput.test.tsx` "reports E.164 as the national number is typed"                         |
| `+`, then digits | Write a calling code, which moves the country to its region             | Input  | `../behavior-tests/src/phone-input/PhoneInput.test.tsx` "writes the + itself with no country, and follows a typed calling code" |
| `Backspace`      | Deletes before the caret; the country stays when every digit is deleted | Input  | `../behavior-tests/src/phone-input/PhoneInput.test.tsx` "keeps the country when the digits are deleted"                         |
| `Control+V`      | Reads a pasted number as a whole, with its calling code                 | Input  | `../behavior-tests/src/phone-input/PhoneInput.test.tsx` "reads a pasted number as a whole"                                      |
| Characters       | In the search, keep the countries whose name or calling code match      | Search | `../behavior-tests/src/phone-input/PhoneInput.test.tsx` "filters the regions by name"                                           |

The picker's list takes the Combobox's keys: `ArrowDown` and `ArrowUp` move the highlight, `Enter` chooses it and `Escape` closes the dialog and returns focus to the Trigger.

## Accessibility

| Part    | Sets                                                                                     | So that                                                                                  |
| ------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Root    | `role="group"`, `aria-labelledby` the Field label                                        | the country and the number are read as one field with one name                           |
| Input   | `type="tel"`, `autocomplete="tel"`, no `name`; the Field's label, description and errors | a phone keyboard opens and the browser can fill it; the form value is the hidden input's |
| Trigger | `role="combobox"`, `aria-haspopup="dialog"`, `aria-expanded`; name it with `aria-label`  | it is read as the country picker, with its state                                         |
| Popup   | `role="dialog"` with the Search inside                                                   | the search field is not a second combobox over the list                                  |
| Item    | `role="option"`                                                                          | each country is read with its name and calling code                                      |
| Root    | the hidden inputs with `aria-hidden="true"`, `name`, `required` and the lengths' pattern | the form value and its validity never add a stop or a name                               |

- Give the Trigger a name such as "Country": its flag and calling code are text, and the flag is read as its own characters.
- Say the format in `Field.Description` when it matters; a refused character is not announced.
- Screen readers: how VoiceOver, NVDA and JAWS read the country picker has not been tested by hand.

## Focus order

1. The Trigger, then the Input: two tab stops.
2. Opening the picker moves focus to the Search; choosing a country or pressing `Escape` returns it to the Trigger.

## Or something else

| Component                   | Pick it when                                                                |
| --------------------------- | --------------------------------------------------------------------------- |
| [MaskedInput](masked-input) | the number is national and has one fixed pattern, such as a US phone number |
| [Combobox](combobox)        | the choice is any list of items with no number beside it                    |
| [Input](input)              | the number needs no country, formatting or length check                     |

## Examples

| Example     | How                                                                                                                                                                           |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`      | Twelve countries in a Field, the United States first; typing `+49` switches to Germany.                                                                                       |
| `form`      | A required `PhoneInput` in a [Field](field) of a [Form](form): Send without a number, or with a short one, shows the Field error; a full number submits `phone=+15551234567`. |
| `countries` | `countries` of four regions (Germany, France, Spain, Italy) in that order with France chosen, so the list offers only those.                                                  |

## Animation

```css
.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
  transform: scale(0.96);
}
```

The picker's Popup animates as a Combobox's does: style `[data-starting-style]` and `[data-ending-style]`, and the Trigger's `[data-popup-open]`.
