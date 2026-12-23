# ContextMenu

## Intro

A menu that appears at the pointer on right click or long press. Use it as a shortcut to actions that are also reachable some other way.

The platform alone is enough when the actions are the browser's own, such as opening a link in a new tab, saving an image or copying text: leave the element as it is, and the browser shows its menu on right click and, on touch, on long press. Use ContextMenu for actions of your app.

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

## Touch and pen

A finger or a pen held on Trigger for 500 ms opens the menu where it went down. A mouse does not long press: it has the right click.

- The press is dropped when the pointer moves more than 10 px, the page or an ancestor scrolls, a second pointer goes down, `Escape` is pressed, the browser cancels the pointer, the window loses focus or the page is hidden.
- Trigger has `data-pressing` while the press is pending. It is not in the server HTML.
- Where the browser fires `contextmenu` for the same press before 500 ms, the menu opens then. It opens once per press, and `onOpenChange` reports `trigger-press` with the `pointerdown` or the `contextmenu` event.
- A `contextmenu` that follows a press dropped by a move, a scroll, a second pointer or `Escape` opens nothing. One that follows a `pointercancel` opens the menu: some platforms take the pointer first and then ask for the menu.
- The click that follows a hold reaches nothing, also when the menu closed before the pointer lifted. A click without a pointer, from a keyboard or a screen reader, is let through.
- An outside press is ignored while the opening pointer is down and for 500 ms after it lifts.
- In nested areas the innermost one takes the press.
- To keep a part of the area out of it, call `preventDefault()` on its `pointerdown`; in React, `event.preventBaseUIHandler()` in Trigger's `onPointerDown` does the same for the whole area. A `contextmenu` of that press opens nothing either; a right click still opens the menu.
- No text selection starts inside Trigger while a finger or a pen is down on it. A mouse selects the text as usual, and so does any pointer elsewhere on the page.

Trigger turns off the iOS callout. Turn text selection off where the pointer is a finger, so a dropped press selects nothing either, and show the pending press:

```css
@media (pointer: coarse) {
  .Trigger {
    -webkit-user-select: none;
    user-select: none;
  }
}

.Trigger[data-pressing] {
  background: rgb(0 0 0 / 5%);
}
```

A hold is invisible and nothing announces it, so keep a visible way to the same actions, such as a [Menu](menu) button. How the long press behaves with VoiceOver and TalkBack, and on iOS Safari and Android Chrome devices, has not been checked by hand.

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

Trigger listens to Pointer Events for the long press, not to touch events, so a pen opens the menu too:

- A test that opens the menu with `touchstart` dispatches `pointerdown` with `pointerType: 'touch'`, `isPrimary: true` and `button: 0`, and ends the press with `pointerup`.
- Code that kept the long press off with `onTouchStart` moves to `onPointerDown`.
- `onOpenChange`'s `event` is a `PointerEvent` or a `contextmenu` `MouseEvent`, never a `TouchEvent`.
- Trigger no longer stops the propagation of `touchstart`, so a handler on an ancestor sees it.
- A finger or a pen no longer starts a text selection inside Trigger. A mouse still does.
- The 500 ms during which outside presses are ignored start when the finger lifts, not when the menu opens.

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
