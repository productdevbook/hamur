# Masked Input

A text field that formats what is typed to a fixed pattern, such as a phone number, and shows the part of the pattern still to fill.

## Usage

Put a `MaskedInputInput` and then a `MaskedInputGuide` inside `MaskedInput`, and give `MaskedInput` the `mask` (`9` a digit, `a` a letter, `*` either) and the raw value in `value` or `defaultValue`. The Guide draws the rest of the template over the Input in the muted colour, each empty slot as `placeholderChar`, and is hidden while the Input shows a `placeholder` of the app's; it must come after the Input. Its content replaces the two spans of the template (React: `render` with the state's `typed` and `remaining`; Vue: the default slot `{ typed, remaining }`; Svelte: the `children` snippet with the state; Solid: a function child; Angular: `typed()` and `remaining()` of `#guide="uiMaskedInputGuide"`). Name the field with a `Field` label or `aria-label`. The editing, the caret, the paste and autofill handling, the undo history, the events and the form value come from the headless [Masked Input](/docs/masked-input).

## Examples

| Example | Shows                                                                                         |
| ------- | --------------------------------------------------------------------------------------------- |
| Default | A phone number field in a Field: `(555) 123` typed, the Guide drawing `-____`, a description. |

## Notes

The Input is the [Input](/ui/components/input)'s box with tabular figures, so the typed text and the template keep the same widths. The Guide has the Input's border width, padding and font, so its template lines up with the typed text; its typed part takes its width unseen. The Guide's muted colour is at least 4.5:1 against the Input's background in every preset theme, light and dark (WCAG 1.4.3); it is hidden from assistive technology, which reads the Input's value. The Input shows the focus ring (WCAG 2.4.7), and a disabled field draws the Input and the Guide at half opacity. This item takes Base UI's component ID as its slug and one name per Base UI part.
