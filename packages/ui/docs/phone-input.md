# Phone Input

A telephone number field with a country picker, which formats the number as it is typed and follows a calling code typed at its start.

## Usage

Put `PhoneInputTrigger` (with a `PhoneInputFlag`, a `PhoneInputCallingCode` and a `PhoneInputIcon`), `PhoneInputInput` and `PhoneInputPortal` > `PhoneInputPositioner` > `PhoneInputPopup` in `PhoneInput`. The Popup holds a `PhoneInputSearch`, a `PhoneInputEmpty` and a `PhoneInputList` of `PhoneInputItem`s, each with its `PhoneInputFlag`, the country's name and `PhoneInputCallingCode`, and a `PhoneInputItemIndicator` that marks the chosen country; `PhoneInputGroup` with a `PhoneInputGroupLabel` and `PhoneInputSeparator` structure a long list. The List's function child (an `item` slot in Vue, `Combobox.Collection` of the headless package in Svelte, an `ng-template hamurPhoneInputCollection` in Angular) renders an Item for each region code of `countries`. `metadata` is the numbering data: `@hamur/phone-data` provides it (name this package in your app's dependencies), or `loadMetadata` fetches it. Name the Trigger with `aria-label`. `value`, `country`, `defaultCountry`, `format`, `locale` and the rest come from the headless [Phone Input](/docs/phone-input).

## Examples

| Example | Shows                                                                    |
| ------- | ------------------------------------------------------------------------ |
| Default | A labelled field with twelve countries; typing +49 switches the country. |

## Notes

The Trigger and the Input are the [Input](/ui/components/input)'s box split in two and joined, the Trigger rounded at the start edge and the Input at the end; the popup is the [Combobox](/ui/components/combobox)'s, 288 CSS pixels wide, with its Search as a bare field over the list. A flag is the pair of regional indicator letters of the country, which some systems draw as the two letters. Give the Input a label (WCAG 1.3.1, 4.1.2) and the Trigger a name, as above. The chosen country carries a check at the end of its Item, besides the accent background of the highlighted one. This item takes Base UI's component ID as its slug and one name per Base UI part.
