# VisuallyHidden

## Intro

Text that a screen reader reads and the page does not show. `VisuallyHidden` renders a `span` clipped to one pixel and taken out of the layout, so its words stay in the accessibility tree: they name an icon-only button, label an input, or caption a table that has a heading on screen but no text for it.

It writes no role and no ARIA, and it takes no focus. The part is its style: `clip-path: inset(50%)`, `overflow: hidden`, `white-space: nowrap`, `width` and `height` of 1px, `margin: -1px` and `position: absolute`, with no `top`, `left` or `inset`, so the box stays where the text would have been. The style is a `style` attribute on the element, and your own `style` is merged over it.

Use `hidden` or `display: none` for content nobody should read. Content that should show up when it takes focus, such as a skip link, is not this part.

## Pattern

[Using CSS to hide a portion of the link text](https://www.w3.org/WAI/WCAG22/Techniques/css/C7), WCAG technique C7; the name comes from content, as the [accessible name computation](https://www.w3.org/TR/accname-1.2/) describes

## Keyboard

VisuallyHidden takes no focus and has no keys.

## Accessibility

| Part           | Sets                                               | So that                                                                            |
| -------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------- |
| VisuallyHidden | no role and no ARIA; the clipped, absolute `style` | its text names the control, label or caption around it and no sighted user sees it |

- Put the hidden words after the visible label, so the name starts with the words on screen: a "Delete" button that continues with hidden "invoice 42" is named "Delete invoice 42", and a voice user who says "Delete" still matches (WCAG 2.5.3). Keep them short, and do not repeat them on every row when the context already says it.
- When hidden text continues visible text, start it with a non-breaking space (`&nbsp;`), and end it with one when visible text follows. The box is a block, so the white space at its edges is dropped and engines differ on whether they put one back.
- Inside a table, put the part inside a `caption`: `<caption><VisuallyHidden>Invoices</VisuallyHidden></caption>`. Do not give a `caption` to `render`; a positioned caption can become anonymous table cells.
- Inside a scroll container, give the container `position: relative`. An unpositioned scroll container is not the containing block of the absolutely positioned box, so the scroll container does not clip it and the box can add to the page's scrollable overflow.
- Under a Content Security Policy that blocks `style` attributes (`style-src-attr` without `'unsafe-inline'`), the browser drops the style and the text shows. Use `visuallyHiddenCssText` as the declarations of a class in your stylesheet, on a plain element, instead; `visuallyHiddenStyle` is the same declarations as a frozen object for a `style` binding.
- Three ways name a control from words nobody sees: this part, which the page's translation tools reach; `aria-label`, which some tools do not translate; and `aria-labelledby` pointing at a `hidden` element. Prefer visible text when the layout has room.
- Screen readers: how VoiceOver, NVDA and JAWS read the examples has not been tested by hand.

## Focus order

1. VisuallyHidden is not focusable; focus passes over it.
2. A focusable control inside it is kept hidden when it takes focus, which fails WCAG 2.4.7 and 2.4.11; the one exception is a native control behind a visible stand-in that shows the focus.

## Or something else

Pick by what the words do.

| Component        | Pick it when                                                            |
| ---------------- | ----------------------------------------------------------------------- |
| [Field](field)   | the words are the label of a form control, and a visible label fits     |
| [Button](button) | the control is a button; give it visible text before you hide its words |

## Examples

| Example   | How                                                                              |
| --------- | -------------------------------------------------------------------------------- |
| `hero`    | Three icon-only buttons, Search, Settings and Delete, each named by hidden text. |
| `caption` | A table whose caption, "Invoices, newest first", only screen readers get.        |
| `label`   | A search input inside a label whose only text is hidden.                         |

## Animation

VisuallyHidden has no state to animate.
