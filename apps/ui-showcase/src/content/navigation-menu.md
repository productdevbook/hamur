# NavigationMenu

## Intro

A collection of links and menus for website navigation. Triggers open panels of links that share one popup, which resizes and animates between them.

## Pattern

Disclosure navigation (a list of links and buttons that show panels)

## Keyboard

| Keys                          | Does                                                    | Part    | Test                                                                                                                               |
| ----------------------------- | ------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowDown`, `Enter`, `Space` | Opens the item's content and keeps focus on the trigger | Trigger | `src/navigation-menu/trigger/NavigationMenuTrigger.test.tsx` "keeps focus on the trigger when opened with %s"                      |
| `ArrowLeft`, `ArrowRight`     | Moves between the triggers and links of the list        | List    | `src/navigation-menu/root/NavigationMenuRoot.test.tsx` "does not emit a duplicate onValueChange when switching items via keyboard" |
| `ArrowDown`, `ArrowUp`        | Moves between the triggers of a nested menu             | List    | `src/navigation-menu/root/NavigationMenuRoot.test.tsx` "allows arrow key navigation to submenu triggers"                           |
| `Escape`                      | Closes the content and returns focus to its trigger     | Trigger | `src/navigation-menu/root/NavigationMenuRoot.test.tsx` "returns focus to trigger when closing menu"                                |

## Accessibility

| Part     | Sets                                                                    | So that                                                        |
| -------- | ----------------------------------------------------------------------- | -------------------------------------------------------------- |
| Root     | renders a `<nav>`                                                       | the menu is a navigation landmark                              |
| List     | renders a `<ul>`, each Item an `<li>`                                   | a screen reader counts the entries                             |
| Trigger  | `aria-expanded`, `aria-controls` to the popup while its content is open | a screen reader says whether the panel is open and where it is |
| Link     | `aria-current="page"` while `active`                                    | the link to the current page is announced as such              |
| Icon     | `aria-hidden="true"`                                                    | the decorative chevron is not read                             |
| Arrow    | `aria-hidden="true"`                                                    | the decorative arrow is not read                               |
| Backdrop | `role="presentation"`                                                   | the overlay is not read                                        |

## Focus order

1. Each Trigger and top-level Link is in the tab order; arrow keys also move between them.
2. Opening with a key keeps focus on Trigger; `Tab` then moves into the open content.
3. `Escape` closes the content and returns focus to its Trigger.

## Or something else

Pick by what the items do.

| Component          | Pick it when                                        |
| ------------------ | --------------------------------------------------- |
| [Menu](menu)       | the items are actions in an app, not links to pages |
| [Menubar](menubar) | the row holds an app's command menus                |
| [Tabs](tabs)       | the panels are views of one page rather than links  |

## Examples

| Example         | How                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------ |
| `hero`          | Triggers open panels of links that share one animated popup.                                     |
| `nested`        | A Root inside a Content part makes a second level that opens to the side.                        |
| `nested-inline` | A second level that stays in the same panel: List and Viewport with a `defaultValue`, no Portal. |

## Coming from @base-ui/react

Decision 91 (`BREAKING.md`): a Positioner written without its Portal renders where it is written and opens in the browser's top layer, above `overflow`, transforms and every `z-index`. In `@base-ui/react` the same markup throws "<NavigationMenu.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<NavigationMenu.Root>
  <NavigationMenu.List>
    <NavigationMenu.Item>
      <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
      <NavigationMenu.Content>…</NavigationMenu.Content>
    </NavigationMenu.Item>
  </NavigationMenu.List>
  <NavigationMenu.Positioner>
    <NavigationMenu.Popup>
      <NavigationMenu.Viewport />
    </NavigationMenu.Popup>
  </NavigationMenu.Positioner>
</NavigationMenu.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.
- The Viewport shows the active item's Content in place as it does with a Portal, and moving between triggers keeps the Positioner in the top layer.

## Animation

```css
.Popup {
  width: var(--popup-width);
  height: var(--popup-height);
  transform-origin: var(--transform-origin);
}

@media (prefers-reduced-motion: no-preference) {
  .Popup {
    transition:
      opacity 200ms,
      transform 200ms,
      width 200ms,
      height 200ms;
  }
}

.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
  transform: scale(0.9);
}

.Content[data-starting-style][data-activation-direction='right'] {
  transform: translateX(50%);
}
```

With reduced motion the popup opens, closes and resizes at once: Base UI waits only for animations that run.
