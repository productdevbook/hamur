# Search Field

A text field for searching, with a search icon and a button that clears it.

## Usage

Put a `SearchFieldIcon`, a `SearchFieldInput` and a `SearchFieldClear` inside a `SearchField`. The Icon draws a magnifying glass unless it has content of its own, and the Clear draws an X. Name the field with a `Field` label or `aria-label`; the Clear is named "Clear search". The Clear is shown while the field has something to clear and is not read-only, it is not a tab stop, and pressing it empties the field and returns focus to the Input. Enter calls the Root's search callback (`onSearch`, the `search` event in Vue, a function input in Angular) and Escape clears a filled field. The value, the IME composition, the form reset and the keys inside a Dialog or Popover come from the headless [Search Field](/docs/search-field).

## Examples

| Example | Shows                                                       |
| ------- | ----------------------------------------------------------- |
| Default | A labelled search field with the icon and the Clear button. |

## Notes

The Input is the [Input](/ui/components/input)'s with `ps-9` and `pe-9` so the text never runs under the icon or the Clear; both sit at the inline start and end of the Root and follow the writing direction. The Clear is the [Button](/ui/components/button)'s ghost variant at the 24px `icon-xs` size, so it meets the target size of WCAG 2.5.8, and it is hidden until `data-visible`. The Input is `type="text"` with `role="searchbox"` by default, so the browser draws no clear control of its own and the item carries no WebKit reset. This item takes Base UI's component ID as its slug and one name per Base UI part; shadcn has no search field.
