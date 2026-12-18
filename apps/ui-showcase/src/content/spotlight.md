# Spotlight

## Intro

A command palette: a modal dialog with a search input and an inline list of commands, opened by a button or by a shortcut such as `Mod+K`. It is built from [Dialog](dialog) and [Autocomplete](autocomplete): typing filters the commands, the arrow keys move the highlight, and `Enter` runs the highlighted command and closes the palette.

`Root` takes the commands as `items`, a flat list or a list of groups, and filters them by the query with `filter`, `locale` and `limit`; pass `filteredItems` when your own code filters. The query is `value` or `defaultValue`, and `onValueChange` reports it; it starts empty each time the palette opens. `hotkey` is a shortcut that opens the palette and closes it while open. Each rendered Trigger gets `aria-keyshortcuts` for it.

A command is an `Item`. A press runs the Item's `onClick`, then closes the palette; set `closeOnClick` to `false` on an Item to keep it open. `Empty` renders its children only when no command matches, and `Status` renders its children once the query has held for `delay` (1000 ms by default) with at least one match. Keep both outside the `List`.

When the palette opens, focus moves to the `Input`; set the Popup's `initialFocus` to choose another element. Closing returns focus to the Trigger, or to the Popup's `finalFocus`.

## Pattern

[Dialog (modal) pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) and [Combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) in the WAI-ARIA Authoring Practices; the list is always shown, so it is the "list autocomplete with automatic selection" example of the combobox pattern in a dialog

## Keyboard

| Keys                          | Does                                                                                                                     | Part  | Test                                                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `Mod+K` (the Root's `hotkey`) | Opens the palette from anywhere on the page, and closes it while open; the browser's own action for the key is prevented | Root  | `../behavior-tests/src/spotlight/Spotlight.test.tsx` "opens with the keyboard reason, and closes from the Input preventing the browser action" |
| `ArrowDown`, `ArrowUp`        | Move the highlight through the commands; `aria-selected` follows it                                                      | Item  | `../behavior-tests/src/spotlight/Spotlight.test.tsx` "moves aria-selected with the highlight"                                                  |
| Typing                        | Filters the commands and highlights the first match                                                                      | Input | `../behavior-tests/src/spotlight/Spotlight.test.tsx` "highlights the first match after typing"                                                 |
| `Enter`                       | Runs the highlighted command and closes the palette                                                                      | Item  | `../behavior-tests/src/spotlight/Spotlight.test.tsx` "runs the highlighted command on Enter and closes with item-press"                        |
| `Escape`                      | Closes the palette and returns focus to the Trigger; one press closes it even while the Input holds a query              | Popup | `../behavior-tests/src/spotlight/Spotlight.test.tsx` "closes with one Escape while the Input holds a query"                                    |
| `Escape`                      | Returns focus to the Trigger that opened the palette                                                                     | Popup | `../behavior-tests/src/spotlight/Spotlight.test.tsx` "returns focus to the Trigger on Escape"                                                  |

## Accessibility

| Part    | Sets                                                                           | So that                                                                        |
| ------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Trigger | `aria-keyshortcuts` with the Root's `hotkey`, while a Trigger is rendered      | a screen reader can announce the shortcut of the button that opens the palette |
| Popup   | `role="dialog"`, `aria-labelledby` to Title, `aria-describedby` to Description | the palette is announced as a named dialog with its instructions               |
| Input   | `role="combobox"`, `aria-expanded="true"`, `aria-controls` to List             | the field is a combobox that always controls the list beside it                |
| List    | `role="listbox"`                                                               | the commands are one list of options                                           |
| Item    | `role="option"`; `aria-selected` on the highlighted one only                   | the highlighted command is the one a screen reader reads                       |
| Group   | `role="group"` named by GroupLabel                                             | a group of commands is read with its label                                     |
| Empty   | a polite live region, outside List                                             | "no commands match" is announced when the query matches nothing                |
| Status  | a polite live region, outside List, after the query has held for `delay`       | the number of matching commands is announced once typing pauses                |

- The Popup is modal by default: the rest of the page is hidden from assistive technology and focus stays inside while the palette is open.
- Give the Popup a Title, or an `aria-label`, and render a Close. Without a name, and without a Close for a touch screen reader user, it warns once in development; so does an Empty or a Status inside the List.
- A shortcut made of one character is a WCAG 2.1.4 failure unless it can be turned off or remapped. `Mod+K` needs a modifier, so it is not one.
- Screen readers: how VoiceOver, NVDA and JAWS announce the examples has not been tested by hand.

## Focus order

1. Opening moves focus to the Input, or to the Popup's `initialFocus`.
2. `Tab` and `Shift+Tab` stay inside the popup.
3. The highlight moves with the arrow keys while focus stays on the Input.
4. Closing returns focus to the Trigger that opened the palette, or to `finalFocus`.

## Or something else

| Component                        | Pick it when                                                           |
| -------------------------------- | ---------------------------------------------------------------------- |
| [Autocomplete](autocomplete)     | the field sits in a form and suggests values for it                    |
| [Combobox](combobox)             | the person picks one value from a list and the field keeps it          |
| [Dialog](dialog)                 | the popup holds something other than a searchable list of commands     |
| [Hotkeys](hotkeys)               | a shortcut should run your code and no palette is involved             |

## Examples

| Example   | How                                                                                                                                                                                       |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`    | Two groups of commands under `Mod+K`: typing filters them, `Enter` runs one and the page shows the last command; `Empty` and `Status` report the matches.                                 |
| `actions` | A flat list of actions: an Item with `closeOnClick` set to `false` runs and keeps the palette open, so Increase font size can be pressed again and again.                                 |
| `async`   | `filteredItems` with `filter` set to `null`: the results come from a search that answers after a pause and is aborted by the next keystroke, with a Searching line, `Empty` and `Status`. |

## Animation

```css
.Popup {
  transition:
    opacity 150ms,
    transform 150ms;
}
.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
  transform: scale(0.98);
}
```

The Popup and the Backdrop have `data-open`, `data-closed`, `data-starting-style` and `data-ending-style`; the Item has `data-highlighted`.
