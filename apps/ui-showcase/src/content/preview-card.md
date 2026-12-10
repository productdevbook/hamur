# PreviewCard

## Intro

A link that shows a preview of its destination on hover or focus, without interrupting keyboard or screen reader navigation. The preview is extra; everything in it must also be on the linked page.

## Pattern

Link with a visual-only preview

## Keyboard

| Keys     | Does                                | Part    | Test                                                                                       |
| -------- | ----------------------------------- | ------- | ------------------------------------------------------------------------------------------ |
| `Tab`    | Focusing the link opens the preview | Trigger | `src/preview-card/root/PreviewCardRoot.test.tsx` "should open when the trigger is focused" |
| `Escape` | Closes the preview                  | Popup   | `src/preview-card/root/PreviewCardRoot.test.tsx` "is dismiss when Escape closes the card"  |

## Accessibility

| Part     | Sets                                                | So that                                                                                 |
| -------- | --------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Trigger  | renders an `<a>` and keeps the link's own semantics | the link is read and followed like any other                                            |
| Popup    | not linked to the trigger and not in the tab order  | screen reader and keyboard users stay on the page and are not taken through the preview |
| Arrow    | `aria-hidden="true"`                                | the decorative arrow is not read                                                        |
| Backdrop | `role="presentation"`                               | the overlay is not read                                                                 |

## Focus order

1. Trigger is a tab stop; focus never moves into Popup.
2. Moving focus away, or `Escape`, closes the preview.

## Or something else

Pick by what the popup has to do.

| Component                         | Pick it when                                                 |
| --------------------------------- | ------------------------------------------------------------ |
| [Tooltip](tooltip)                | the popup is a short label for a control                     |
| [Popover](popover)                | the popup holds content people must be able to reach and use |
| [NavigationMenu](navigation-menu) | links open panels of more links                              |

## Examples

| Example                        | How                                                                     |
| ------------------------------ | ----------------------------------------------------------------------- |
| `hero`                         | Hovering a link shows a card that previews the linked page.             |
| `detached-triggers-simple`     | A trigger outside Root opens it through a `handle`.                     |
| `detached-triggers-controlled` | `open` with `triggerId` lets several links share one preview.           |
| `detached-triggers-full`       | Viewport animates the content when another link opens the same preview. |

## Coming from @base-ui/react

Decision 91 (`BREAKING.md`): a Positioner written without its Portal renders where it is written and opens in the browser's top layer, above `overflow`, transforms and every `z-index`. In `@base-ui/react` the same markup throws "<PreviewCard.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<PreviewCard.Root>
  <PreviewCard.Trigger href="/profile">Profile</PreviewCard.Trigger>
  <PreviewCard.Positioner>
    <PreviewCard.Popup>…</PreviewCard.Popup>
  </PreviewCard.Positioner>
</PreviewCard.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.
- Opening on hover and on focus, staying open while the pointer is over the Popup, and Escape (WCAG 1.4.13) are the same as with a Portal.

## Animation

```css
.Popup {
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
  transform: scale(0.9);
}
```

With reduced motion there is no transition, and the preview appears and disappears at once: Base UI waits only for animations that run.
