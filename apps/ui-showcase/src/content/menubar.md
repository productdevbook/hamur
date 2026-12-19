# Menubar

## Intro

A menu bar with commands and options for your application, as in a desktop app. It holds Menu triggers in a row and moves between them with the arrow keys.

## Pattern

Menubar

## Keyboard

| Keys                      | Does                                                      | Part    | Test                                                                                                           |
| ------------------------- | --------------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------- |
| `ArrowLeft`, `ArrowRight` | Moves between the menus' triggers                         | Menubar | `src/menubar/Menubar.test.tsx` "should navigate between menubar items with arrow keys"                         |
| `Home`, `End`             | Moves to the first or last trigger                        | Menubar | `src/menubar/Menubar.test.tsx` "moves focus to the first and last triggers with Home and End"                  |
| `Space`                   | Opens the focused menu                                    | Menubar | `src/menubar/Menubar.test.tsx` "should open the menu with Space key"                                           |
| `ArrowDown`, `ArrowUp`    | Moves through the open menu's items                       | Menubar | `src/menubar/Menubar.test.tsx` "should navigate within the menu using arrow keys"                              |
| `ArrowLeft`, `ArrowRight` | With a menu open, opens the previous or next menu instead | Menubar | `src/menubar/Menubar.test.tsx` "should navigate between menus using left/right arrow keys when menus are open" |
| `ArrowRight`              | Opens a submenu                                           | Menubar | `src/menubar/Menubar.test.tsx` "should open the submenu with right arrow key"                                  |
| `ArrowLeft`               | Closes a submenu and returns focus to its trigger         | Menubar | `src/menubar/Menubar.test.tsx` "should close submenu with left arrow key and return focus to submenu trigger"  |
| `Escape`                  | Closes the open menu                                      | Menubar | `src/menubar/Menubar.test.tsx` "should close the menu with Escape key"                                         |

## Accessibility

| Part    | Sets                                             | So that                                                              |
| ------- | ------------------------------------------------ | -------------------------------------------------------------------- |
| Menubar | `role="menubar"`, `aria-orientation`             | a screen reader announces a menu bar and which arrow keys move in it |
| Menubar | gives each Menu trigger inside `role="menuitem"` | the triggers are read as the bar's items                             |

## Focus order

1. The menubar is one tab stop: the last focused trigger, or the first.
2. Arrow keys move between triggers; with a menu open, they move into and across menus.
3. `Escape` closes the menu and leaves focus on its trigger.

## Or something else

Pick by how many menus there are.

| Component                         | Pick it when                                               |
| --------------------------------- | ---------------------------------------------------------- |
| [Menu](menu)                      | there is one menu behind one button                        |
| [Toolbar](toolbar)                | the row holds buttons and controls, with a menu among them |
| [NavigationMenu](navigation-menu) | the row is a site's navigation of links                    |

## Examples

| Example          | How                                                                                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`           | File, Edit, View and Help menus in a row, with a submenu.                                                                                |
| `checkbox-items` | A File menu and a View menu of three checkbox items: a click or `Space` toggles one and the menu stays open, and the Shown line follows. |

## Coming from @base-ui/react

Menubar's menus are Menus, so decision 91 applies (`BREAKING.md`, and [Menu](menu)'s section): each Menu's Positioner written without its Portal renders in place and opens in the browser's top layer. In `@base-ui/react` the same markup throws "<Menu.Portal> is missing". With a Portal nothing changes.

```tsx
<Menubar>
  <Menu.Root>
    <Menu.Trigger>File</Menu.Trigger>
    <Menu.Positioner>
      <Menu.Popup>…</Menu.Popup>
    </Menu.Positioner>
  </Menu.Root>
</Menubar>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.
- Moving between the menus of the bar shows the next menu in the top layer and hides the one before.

## Animation

Menubar has no state to animate itself; animate each menu's Popup as on the Menu page.
