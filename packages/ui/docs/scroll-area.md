# Scroll Area

A scrolling region with a thin scrollbar styled by the theme, in place of the browser's.

## Usage

Give `ScrollArea` a size and put the content inside it. It renders the viewport, a vertical `ScrollBar` and the corner itself; for content that scrolls across, add `<ScrollBar orientation="horizontal" />` inside it. The native scrolling, keyboard and wheel stay the browser's; the scrollbars come from the headless [Scroll Area](/docs/scroll-area).

## Examples

| Example              | Shows                                       |
| -------------------- | ------------------------------------------- |
| Default              | A list of 50 tags that scrolls down.        |
| Horizontal Scrolling | A row of cards with a horizontal scrollbar. |
