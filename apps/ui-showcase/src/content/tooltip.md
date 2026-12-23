# Tooltip

## Intro

A popup that appears when an element is hovered or focused, showing a hint for sighted users. It is a visual label only; the trigger still needs its own accessible name.

## Pattern

Tooltip (visual only)

## Keyboard

| Keys     | Does                               | Part    | Test                                                                              |
| -------- | ---------------------------------- | ------- | --------------------------------------------------------------------------------- |
| `Tab`    | Focusing Trigger opens the tooltip | Trigger | `src/tooltip/root/TooltipRoot.test.tsx` "should open when the trigger is focused" |
| `Escape` | Closes the tooltip                 | Popup   | `src/tooltip/root/TooltipRoot.test.tsx` "should close when Escape is pressed"     |

## Accessibility

| Part    | Sets                                                  | So that                                                                       |
| ------- | ----------------------------------------------------- | ----------------------------------------------------------------------------- |
| Popup   | no role and no link to Trigger                        | the hint is not read twice; touch and screen reader users do not depend on it |
| Trigger | needs an `aria-label` that matches the tooltip's text | every user gets the same name for the control                                 |
| Arrow   | `aria-hidden="true"`                                  | the decorative arrow is not read                                              |

## Focus order

1. Trigger is the tab stop; focus never moves into Popup.
2. Focusing Trigger opens the tooltip, and leaving it or pressing `Escape` closes it.

## Or something else

Pick by who needs the information.

| Component                   | Pick it when                                                   |
| --------------------------- | -------------------------------------------------------------- |
| [Popover](popover)          | the content is interactive, or everyone needs it (a toggletip) |
| [PreviewCard](preview-card) | a link shows a preview of what it points to                    |
| [Toast](toast)              | the message reports the result of an action                    |

## Examples

| Example                        | How                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `hero`                         | Bold, Italic and Underline buttons share a Provider, so moving between them shows each tooltip at once. |
| `detached-triggers-simple`     | A Trigger outside Root is tied to it with a `handle`.                                                   |
| `detached-triggers-controlled` | `open`, `onOpenChange` and `triggerId` control one tooltip from several triggers.                       |
| `detached-triggers-full`       | Viewport animates the content as the tooltip moves between triggers.                                    |

## Coming from @base-ui/react

Decision 91 (`BREAKING.md`): a Positioner written without its Portal renders where it is written and opens in the browser's top layer, above `overflow`, transforms and every `z-index`. In `@base-ui/react` the same markup throws "<Tooltip.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<Tooltip.Root>
  <Tooltip.Trigger>Open</Tooltip.Trigger>
  <Tooltip.Positioner>
    <Tooltip.Popup>…</Tooltip.Popup>
  </Tooltip.Positioner>
</Tooltip.Root>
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

.Popup[data-instant] {
  transition-duration: 0ms;
}
```

With reduced motion the tooltip shows and hides at once. `data-instant` also skips the transition when the tooltip opens by focus, closes with `Escape`, or opens right after another tooltip in the same Provider.
