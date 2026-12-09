# Mention Input

A text field that suggests people, channels or tags in a popup when a trigger character such as `@` is typed, and inserts the chosen one into the text.

## Usage

Put a `MentionInputInput` (a `<textarea>`) and `MentionInputPortal` > `MentionInputPositioner` > `MentionInputPopup` in `MentionInput`, and a `MentionInputList` of `MentionInputItem`s in the Popup, with an optional `MentionInputEmpty` for a query that matches nothing. `MentionInputCollection` renders an Item for each matching item, and `MentionInputGroup` with a `MentionInputGroupLabel` heads a group of them. The popup opens at the trigger character; the Items it lists follow the text typed after the trigger. `trigger` takes one character or a list (`['@', '#']`), `items`, `itemToStringValue`, `itemToInsertText` and `insertSuffix` say what is listed and inserted, and `value`, `onValueChange`, `onItemInsert`, `labels` and the rest come from the headless [Mention Input](/docs/mention-input).

## Examples

| Example  | Shows                                                                      |
| -------- | -------------------------------------------------------------------------- |
| Default  | A comment box that mentions teammates with `@`.                            |
| Triggers | `@` for people and `#` for channels in one field, each with its own items. |

## Notes

The Input is the [Textarea](/ui/components/textarea)'s, growing with its text. The popup is the [Combobox](/ui/components/combobox)'s, 256 CSS pixels wide, placed under the trigger character 4 CSS pixels below its line; the highlighted Item takes the accent background. Arrow Up and Arrow Down move the highlight while the popup is open, Enter inserts the highlighted Item, and Escape closes the popup and keeps the text as typed. A status region announces how many suggestions there are and which one was inserted, in the words `labels` gives. Give the Input a label (WCAG 1.3.1, 4.1.2), as for any field. This item takes Base UI's component ID as its slug and one name per Base UI part.
