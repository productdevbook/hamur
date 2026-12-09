# ContextMenu

## Intro

A menu that appears at the pointer on right click or long press. Use it as a shortcut to actions that are also reachable some other way.

## Pattern

Menu, opened from a context menu gesture

## Keyboard

| Keys        | Does                                                           | Part  | Test                                                                                                                |
| ----------- | -------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------- |
| `Shift+Tab` | Closes the menu and returns focus to the area it was opened on | Popup | `src/context-menu/root/ContextMenuRoot.test.tsx` "returns focus to the focused surface when closing with Shift+Tab" |

## Accessibility

| Part           | Sets                                                | So that                                           |
| -------------- | --------------------------------------------------- | ------------------------------------------------- |
| Popup          | `role="menu"`                                       | the popup is announced as a menu                  |
| Item           | `role="menuitem"`                                   | each action is read as a menu item                |
| CheckboxItem   | `role="menuitemcheckbox"`, `aria-checked`           | a setting is read with its on or off state        |
| RadioItem      | `role="menuitemradio"`, `aria-checked`              | the chosen option of a set is read                |
| Group          | `role="group"`, `aria-labelledby` to its GroupLabel | related items are read under their label          |
| SubmenuTrigger | `aria-controls` to the submenu                      | a screen reader knows the item opens another menu |
| Separator      | `role="separator"`                                  | groups are divided for screen readers too         |
| Arrow          | `aria-hidden="true"`                                | the decorative arrow is not read                  |

## Focus order

1. Opening moves focus into Popup.
2. Arrow keys move between items; `Tab` and `Shift+Tab` close the menu.
3. Closing returns focus to where it was before the menu opened.

## Or something else

Pick by how the menu is found.

| Component          | Pick it when                                                       |
| ------------------ | ------------------------------------------------------------------ |
| [Menu](menu)       | a visible button opens the menu; every action must be discoverable |
| [Menubar](menubar) | several menus sit in a row at the top of an app                    |
| [Toolbar](toolbar) | the actions should stay visible as buttons                         |

## Examples

| Example   | How                                                             |
| --------- | --------------------------------------------------------------- |
| `hero`    | Right click or long press an area to open a menu of actions.    |
| `submenu` | SubmenuRoot and SubmenuTrigger open a nested menu from an item. |

## Coming from @base-ui/react

Decision 91 (`BREAKING.md`): a Positioner written without its Portal renders where it is written and opens in the browser's top layer, above `overflow`, transforms and every `z-index`. In `@base-ui/react` the same markup throws "<ContextMenu.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<ContextMenu.Root>
  <ContextMenu.Trigger>Right-click here</ContextMenu.Trigger>
  <ContextMenu.Positioner>
    <ContextMenu.Popup>…</ContextMenu.Popup>
  </ContextMenu.Positioner>
</ContextMenu.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.
- The menu opens at the pointer as it does with a Portal; its submenus follow Menu's.

## Animation

```css
.Popup {
  transform-origin: var(--transform-origin);
}

@media (prefers-reduced-motion: no-preference) {
  .Popup {
    transition: opacity 100ms;
  }
}

.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
}

.Popup[data-instant] {
  transition: none;
}
```

With reduced motion there is no transition, and the menu opens and closes at once: Base UI waits only for animations that run.
