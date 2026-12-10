# ScrollArea

## Intro

A native scroll container with custom scrollbars. The browser still does the scrolling, so wheel, touch, keyboard and find in page work as usual.

## Pattern

Native scroll container

## Keyboard

ScrollArea adds no keys: Viewport takes focus when its content overflows, and the browser scrolls it with the arrow keys, `PageUp`, `PageDown`, `Home` and `End`.

## Accessibility

| Part      | Sets                                       | So that                                                       |
| --------- | ------------------------------------------ | ------------------------------------------------------------- |
| Viewport  | `tabindex="0"` while the content overflows | keyboard users can focus the region and scroll it             |
| Viewport  | keeps its own role                         | the scrollable region is not hidden from assistive technology |
| Scrollbar | `aria-hidden="true"`                       | the custom bars are not read; the native scroll position is   |
| Corner    | `aria-hidden="true"`                       | the corner piece is not read                                  |
| Root      | `role="presentation"`                      | the wrapper adds nothing to what is read                      |
| Content   | `role="presentation"`                      | the inner wrapper adds nothing to what is read                |

## Focus order

1. Viewport is a tab stop only while its content overflows; the content's own controls follow in order.

## Or something else

Pick by what should scroll.

| Component        | Pick it when                                         |
| ---------------- | ---------------------------------------------------- |
| [Select](select) | a long list of options needs its own scrolling popup |
| [Dialog](dialog) | a whole dialog should scroll inside its Viewport     |

## Examples

| Example       | How                                                           |
| ------------- | ------------------------------------------------------------- |
| `hero`        | A block of text with a custom vertical scrollbar.             |
| `both`        | Two scrollbars, with Corner where they meet.                  |
| `scroll-fade` | The overflow CSS variables drive a mask that fades the edges. |

## Animation

```css
.Scrollbar {
  opacity: 0;
}

@media (prefers-reduced-motion: no-preference) {
  .Scrollbar {
    transition: opacity 150ms;
  }
}

.Scrollbar[data-hovering],
.Scrollbar[data-scrolling] {
  opacity: 1;
}
```

With reduced motion the scrollbar appears and disappears at once.
