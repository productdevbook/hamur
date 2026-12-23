# TruncatedText

## Intro

A piece of text that is cut to its box, at the end, after some lines or in the middle, and shows the whole string in a tooltip only while it really is cut. A text that fits gets no tooltip and no tab stop.

You may not need it. To cut a line, CSS alone is enough: `overflow: hidden`, `text-overflow: ellipsis` and `white-space: nowrap`, or `-webkit-line-clamp` for several lines, and a screen reader still reads the whole text. That is the right answer when the whole text is one step away anyway, such as a card whose link opens it, and a long paragraph is better wrapped or put behind a disclosure. Use this component when a cut text has nowhere else to be read, or when it has to be cut in the middle, which CSS cannot do yet.

The Text writes the styles that cut it inline, so the server HTML is already cut; do not override them. It is measured in the browser, and again when its box, its string or the fonts change and on hover and focus. A style that makes the text wider in a box that keeps its size, such as another font that is already loaded or wider letter spacing, is noticed only on the next hover or focus of the Text or of the control around it, so until then a Text on its own has no tab stop. While it is cut it has `data-truncated`, and `onTruncatedChange` reports each change, for a mark or a "show more" of your own.

With `truncate` set to "middle" the start of the string gives way and the last `endLength` characters stay, for paths, keys and file names. Copying a selection of it, alone or with the text around it, gives the characters selected, with no ellipsis and no line break at the cut. The two visible pieces are hidden from assistive technology, which reads the whole string from a visually hidden copy, so the text content of the element holds more than the string. It needs a string: in Svelte and Angular pass it as `text`, and leave the element empty. `lines` works only with a cut at the end.

A touch opens no tooltip. Where the whole text matters on a phone, offer it on activation: a detail view, or a button that opens a Popover.

## Pattern

Text with a visual-only tooltip while it is cut

## Keyboard

| Keys               | Does                                                                   | Part | Test                                                                              |
| ------------------ | ---------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------- |
| `Tab`              | Focuses a cut Text and shows the whole string                          | Text | `../../ui/src/truncated-text/TruncatedText.test.tsx` "opens on focus by Tab and closes on Escape, keeping focus" |
| `Escape`           | Closes the tooltip and keeps focus                                     | Text | `../../ui/src/truncated-text/TruncatedText.test.tsx` "opens on focus by Tab and closes on Escape, keeping focus" |
| `Tab`, `Shift+Tab` | Leaving the Text closes the tooltip                                    | Text | `../../ui/src/truncated-text/TruncatedText.test.tsx` "closes when focus leaves"                                  |
| `Tab`              | Focus on a link or grid cell around a cut Text shows it, with one stop | Text | `../../ui/src/truncated-text/TruncatedText.test.tsx` "and opens from its focus"                                  |

## Accessibility

| Part  | Sets                                                                  | So that                                                              |
| ----- | --------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Text  | the whole string as its content, in one piece; no role, name, description or title | a screen reader reads all of it, cut or not                          |
| Text  | `tabindex="0"` only while cut, when `focusable` and not in a control    | the whole string is reachable by keyboard, with no useless tab stops |
| Popup | no role, no link to Text, and `aria-hidden="true"`                    | the string is not read a second time                                 |
| Arrow | `aria-hidden="true"`                                                  | the decorative arrow is not read                                     |

- A Text that is a control, or sits inside a link, a button, an option or a focusable cell or row, adds no tab stop: focus on that element shows the tooltip. Inside a Link Card it adds none either; the card's link names the whole.
- When one such element holds several cut Texts, its focus opens the tooltip of the first with the strings of all, separated by " · ". Leave that Popup without children, because children of its own replace the strings; hover still shows each Text its own. The tooltip follows the strings while focus stays, and moves to the next cut Text when the first one fits or leaves.
- A Combobox or an Autocomplete keeps focus in its input while the arrow keys move the highlight, so a cut Text in one of their items shows its tooltip on hover only. Let the text wrap there, or show the whole string elsewhere.
- `disabled` stops the tooltip and the tab stop, not the cut.
- Cut text has to stay available at 200% text size and with wider text spacing; keep the tooltip, or offer another way to the whole string.

## Focus order

1. A cut Text is a tab stop where it stands in the document; one that fits is not.
2. Focus never moves into Popup.
3. A focused Text that stops being cut keeps its tab stop until focus leaves it.

## Or something else

| Component                    | Pick it when                                                |
| ---------------------------- | ----------------------------------------------------------- |
| [Tooltip](tooltip)           | the hint is not the element's own text                      |
| [Popover](popover)           | everyone, touch included, needs the full content on request |
| [Collapsible](collapsible)   | a paragraph opens in place behind a "show more"             |
| [OverflowList](overflow-list) | whole items that do not fit move behind a trigger           |

## Examples

| Example   | How                                                                                                                                                                        |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`    | Four boxes you can resize: a cut at the end, one after two lines, a path cut in the middle, and a short name that gets no tooltip.                                         |
| `table`   | File names inside links, which add no tab stop of their own, and keys cut in the middle with a short end; each Popup has no children and shows the whole string.         |
| `popover` | Each row has a Details button that opens a Popover with the whole name, so touch can read it too.                                                                          |

## Animation

TruncatedText animates as Tooltip does: style the Popup's `data-starting-style` and `data-ending-style`, and skip the transition on `data-instant`.

```css
.Popup {
  max-width: var(--available-width);
  overflow-wrap: anywhere;
  transform-origin: var(--transform-origin);
}

@media (prefers-reduced-motion: no-preference) {
  .Popup {
    transition:
      opacity 150ms,
      transform 150ms;
  }
}

.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
  transform: scale(0.96);
}

.Popup[data-instant] {
  transition-duration: 0ms;
}
```
