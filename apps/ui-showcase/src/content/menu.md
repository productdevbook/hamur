# Menu

## Intro

A list of actions in a dropdown, opened by a button and navigated with the keyboard. Items can run an action, toggle a setting, pick one of a set, or open a submenu.

## Pattern

Menu button with a menu

## Keyboard

| Keys                                     | Does                                                                      | Part           | Test                                                                                                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`, `ArrowDown`, `ArrowUp` | Opens the menu                                                            | Trigger        | `src/menu/trigger/MenuTrigger.test.tsx` "opens the menu when pressing $key on a $buttonType button"                                           |
| `ArrowDown`                              | Opens the menu and focuses the first item                                 | Trigger        | `src/menu/root/MenuRoot.test.tsx` "focuses the first item when down arrow key opens the menu"                                                 |
| `ArrowUp`                                | Opens the menu and focuses the last item                                  | Trigger        | `src/menu/root/MenuRoot.test.tsx` "focuses the last item when up arrow key opens the menu"                                                    |
| `ArrowDown`, `ArrowUp`                   | Moves to the next or previous item                                        | Popup          | `src/menu/root/MenuRoot.test.tsx` "changes the highlighted item using the arrow keys"                                                         |
| `Home`, `End`                            | Moves to the first or last item                                           | Popup          | `src/menu/root/MenuRoot.test.tsx` "changes the highlighted item using the Home and End keys"                                                  |
| Characters                               | Moves to the next item whose text, or `label`, starts with what was typed | Item           | `src/menu/root/MenuRoot.test.tsx` "changes the highlighted item using text navigation on label prop"                                          |
| `Enter`                                  | Activates the highlighted item and closes the menu                        | Item           | `test/popupListConformanceTests.tsx` "activates the hovered item with Enter"                                                                  |
| `Space`                                  | Checks or unchecks a checkbox item                                        | CheckboxItem   | `src/menu/checkbox-item/MenuCheckboxItem.test.tsx` "toggles the checked state when Space is pressed"                                          |
| `Enter`                                  | Checks or unchecks a checkbox item                                        | CheckboxItem   | `src/menu/checkbox-item/MenuCheckboxItem.test.tsx` "toggles the checked state when Enter is pressed"                                          |
| `Enter`, `Space`                         | Selects a radio item                                                      | RadioItem      | `src/menu/radio-item/MenuRadioItem.test.tsx` "selects the item when $key is pressed"                                                          |
| `ArrowRight`                             | Opens a submenu and focuses its first item (`ArrowLeft` in right-to-left) | SubmenuTrigger | `src/menu/submenu-trigger/MenuSubmenuTrigger.test.tsx` "opens the submenu with $openKey and highlights a single item in $direction direction" |
| `ArrowLeft`                              | Closes a submenu and returns focus to its trigger                         | SubmenuTrigger | `src/menu/root/MenuRoot.test.tsx` "returns focus to submenu triggers when closing nested menus"                                               |
| `Escape`                                 | Closes the menu and keeps focus on the trigger                            | Popup          | `test/popupListConformanceTests.tsx` "closes on Escape without committing, and keeps focus on the trigger"                                    |
| `Escape`                                 | In a submenu, closes only the submenu unless `closeParentOnEsc` is on     | SubmenuRoot    | `src/menu/root/MenuRoot.test.tsx` "does not close the parent menu when the Escape key is pressed by default"                                  |
| `Tab`                                    | Closes the menu and moves focus to the element after the trigger          | Popup          | `src/menu/root/MenuRoot.test.tsx` "closes the menu and moves focus to the next element when tabbing forward from the open menu"               |

## Accessibility

| Part                  | Sets                                                     | So that                                                             |
| --------------------- | -------------------------------------------------------- | ------------------------------------------------------------------- |
| Trigger               | `aria-haspopup="menu"`, `aria-expanded`, `aria-controls` | a screen reader says the button opens a menu and whether it is open |
| Popup                 | `role="menu"`                                            | the popup is announced as a menu                                    |
| Item                  | `role="menuitem"`                                        | each action is read as a menu item                                  |
| CheckboxItem          | `role="menuitemcheckbox"`, `aria-checked`                | a setting is read with its on or off state                          |
| RadioItem             | `role="menuitemradio"`, `aria-checked`                   | the chosen option of a set is read                                  |
| Group                 | `role="group"`, `aria-labelledby` to its GroupLabel      | related items are read under their label                            |
| SubmenuTrigger        | `aria-controls` to the submenu                           | a screen reader knows the item opens another menu                   |
| Separator             | `role="separator"`                                       | groups are divided for screen readers too                           |
| CheckboxItemIndicator | `aria-hidden="true"`                                     | the tick is decoration; the state is on the item                    |
| Arrow                 | `aria-hidden="true"`                                     | the decorative arrow is not read                                    |

## Focus order

1. Opening with a key moves focus to the first item, or the last with `ArrowUp`.
2. Arrow keys move focus between items; only one item is a tab stop.
3. `Escape` closes the menu and returns focus to Trigger; `Tab` closes it and moves on.

## Or something else

Pick by what the items are.

| Component                         | Pick it when                                               |
| --------------------------------- | ---------------------------------------------------------- |
| [Select](select)                  | the items are values and the choice is shown in the button |
| [ContextMenu](context-menu)       | the menu opens on right click over an area                 |
| [Menubar](menubar)                | several menus sit in a row, as in a desktop app            |
| [NavigationMenu](navigation-menu) | the items are links to pages of a site                     |
| [Popover](popover)                | the popup holds content other than a list of actions       |

## Examples

| Example                        | How                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------ |
| `hero`                         | A button opens a menu of actions.                                              |
| `open-on-hover`                | `openOnHover` and `delay` open the menu when the pointer rests on the trigger. |
| `checkbox-items`               | CheckboxItem toggles a setting on or off.                                      |
| `radio-items`                  | RadioGroup and RadioItem pick one option of a set.                             |
| `group-labels`                 | GroupLabel names a Group or a RadioGroup.                                      |
| `submenu`                      | SubmenuRoot and SubmenuTrigger open a nested menu.                             |
| `detached-triggers-simple`     | A trigger outside Root opens it through a `handle`.                            |
| `detached-triggers-controlled` | `open` with `triggerId` lets several triggers share one menu.                  |
| `arrow`                        | Arrow points the popup at its trigger.                                         |
| `detached-triggers-full`       | Viewport animates the content when another trigger opens the same menu.        |
| `filter`                       | FilterProvider, Input and List narrow the items as the person types.           |

## Coming from @base-ui/react

Decision 91 (`BREAKING.md`): a Positioner written without its Portal renders where it is written and opens in the browser's top layer, above `overflow`, transforms and every `z-index`. In `@base-ui/react` the same markup throws "<Menu.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<Menu.Root>
  <Menu.Trigger>Edit</Menu.Trigger>
  <Menu.Positioner>
    <Menu.Popup>
      <Menu.Item>Copy</Menu.Item>
      <Menu.SubmenuRoot>
        <Menu.SubmenuTrigger>Share</Menu.SubmenuTrigger>
        <Menu.Positioner>
          <Menu.Popup>…</Menu.Popup>
        </Menu.Positioner>
      </Menu.SubmenuRoot>
    </Menu.Popup>
  </Menu.Positioner>
</Menu.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.
- A submenu written without its Portal renders inside its parent menu's Popup and opens in the top layer above it.
- The internal backdrop of a modal menu stays in place, as Popover's does.

## Animation

```css
.Popup {
  transform-origin: var(--transform-origin);
}

@media (prefers-reduced-motion: no-preference) {
  .Popup {
    transition:
      opacity 100ms,
      transform 100ms;
  }
}

.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
  transform: scale(0.98);
}

.Popup[data-instant] {
  transition: none;
}
```

With reduced motion there is no transition, and the menu opens and closes at once: Base UI waits only for animations that run.
