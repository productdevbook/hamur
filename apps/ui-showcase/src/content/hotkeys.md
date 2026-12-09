# Hotkeys

## Intro

A way to run your code when the user presses a key combination, from anywhere on the page or only while focus is inside an element. Hotkeys has no part and renders nothing: each package exports the function `registerHotkey(hotkey, callback, options)`, which returns the function that removes the registration, and three pure helpers, `matchesHotkey`, `isValidHotkey` and `getHotkeyKeys`. There is no provider, hook, directive or service. You call `registerHotkey` when your component mounts and call the returned cleanup when it unmounts: in React in an effect, in Vue in onMounted or watchEffect, in Svelte in `$effect`, in Solid in onSettled, and in Angular in afterNextRender with the cleanup passed to `DestroyRef.onDestroy`. On the server it registers nothing and returns a cleanup that does nothing.

A hotkey is a string of zero or more modifiers and exactly one key, joined by `+`: `Control+K`, `Shift+Alt+ArrowUp`, `Escape`, `?`. The modifiers are `Control`, `Alt`, `Shift`, `Meta` and `Mod`, spelled exactly like that and used at most once, in any order. The key is a letter or a digit, `Space`, `Plus` for the `+` key, a key value such as `Enter`, `Escape`, `ArrowUp`, `Delete` or `F1` to `F24`, or one other printable character such as `?`, `/` or `[`. A space separates alternatives, each matched on its own: `Control+K Meta+K`. `Tab`, sequences such as "G then I", and spellings such as `Ctrl` or `Cmd` are not valid: an invalid string registers nothing, warns once in development, and `isValidHotkey` tells you before you register.

`Mod` is `Meta` (Command) on macOS, iOS and iPadOS and `Control` everywhere else, read at each key press, so `Mod+K` is Command+K on a Mac and Control+K on Windows and Linux. `getHotkeyKeys('Mod+K')` returns the keys to show, `[['Meta', 'K']]` on a Mac and `[['Control', 'K']]` elsewhere, in the order `Control`, `Alt`, `Shift`, `Meta`, then the key; draw your own `kbd` from them. Letters match the key the user's layout types, and fall back to the physical key only when the layout types no Latin letter, so `Mod+K` still works on a Russian layout. A printable character such as `?` matches the key that types it, with or without Shift.

`registerHotkey` takes `target`, an element or the document (the default): the hotkey runs only while focus is inside it. `control` names the element the hotkey acts on, usually a button: `registerHotkey` writes `aria-keyshortcuts` on it while the registration exists and removes it with the cleanup. It never clicks or focuses the control; your callback does. The other options are `editable`, `repeat` and `preventDefault` (see Accessibility).

## Pattern

[Developing a Keyboard Interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/), WAI-ARIA Authoring Practices, on keys to avoid and on shortcuts that need Control or Meta; [aria-keyshortcuts](https://www.w3.org/TR/wai-aria-1.2/#aria-keyshortcuts); [Success Criterion 2.1.4 Character Key Shortcuts](https://www.w3.org/TR/WCAG22/#character-key-shortcuts)

## Keyboard

| Keys                  | Does                                                                       | Part           | Test                                                                                                           |
| --------------------- | -------------------------------------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------- |
| `Control+S`, `Meta+S` | Runs the callback from anywhere on the page and prevents the browser's own | registerHotkey | `../behavior-tests/src/hotkeys/Hotkeys.test.tsx` "does not run on an auto-repeat but still prevents the key"   |
| `?`                   | Runs the callback of a single-character shortcut, while the setting is on  | registerHotkey | `../behavior-tests/src/hotkeys/Hotkeys.test.tsx` "does not run after the cleanup and does not prevent the key" |

Mod+S is Command+S on a Mac and Control+S elsewhere. A key held down does not run the callback again unless `repeat` is set.

## Accessibility

| Part           | Sets                                                                           | So that                                                                                     |
| -------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| registerHotkey | `aria-keyshortcuts` on `control`, while the registration exists; no role or id | a screen reader can announce the shortcut of a control, and the attribute never outlives it |

- **Text fields.** While focus is in a text field (an `input` that takes text, a `textarea`, a `select` or a `contenteditable` element), a hotkey without `Control` or `Meta` does not run, so typing `?` or `k` into a field does not trigger anything; `F1` to `F24` still run. Set `editable: true` to run a hotkey there too, or `editable: false` to block every hotkey while a field has focus. A registration whose `target` is the field itself, or inside it, is not blocked by this rule.
- **Controls that own their keys.** An unmodified `Space` or `Enter` is left to a focused button, link, checkbox, switch, tab, menu item or similar, and unmodified arrow, `Home`, `End` and page keys are left to a focused slider, listbox, menu, tree, grid, tablist or toolbar (inside a listbox, menu, tree or grid, so are printable characters, which the widget uses to jump to an item). `Shift+Space` and `Control+Enter` are not left alone.
- **Modals.** While a modal popup of this library is open, or a native `dialog` opened with `showModal()`, the rest of the page is inert, and a hotkey whose `control` is outside the modal does not run. A hotkey with no `control` keeps running while a modal is open, because nothing marks it as part of the page behind: give it a `control`, or a `target` inside the content, when it should stop. A control that is not connected, is `disabled` or `aria-disabled="true"`, or sits inside `hidden`, `inert` or `aria-hidden="true"` is skipped the same way, checked at each key press, and its attribute stays.
- **Which one runs.** When several registrations match one key press, exactly one runs: the one whose `target` is nearest to the focused element, and of those on the same target the most recently registered. Call its cleanup and the earlier one runs again. A key press that another handler already prevented, or that is part of an input method composition, matches nothing.
- **Repeat.** A held key sends repeated key presses. The callback runs once, on the first, unless `repeat: true`; the repeats are still prevented, so holding Mod+S never opens the browser's save dialog.
- **preventDefault.** The registration that runs calls `event.preventDefault()` before the callback, so the browser's own action for the key (save, find, print) does not happen. Set `preventDefault: false` to keep it. The part never calls stopPropagation. The callback receives the KeyboardEvent.
- **WCAG 2.1.4 Character Key Shortcuts.** A shortcut made of one character, such as `?`, `k` or `/`, must be possible to turn off, to remap, or to limit to when its control has focus. Speech input software sends single letters as key presses by accident, and some users cannot avoid hitting one. Hotkeys gives you all three means: the cleanup turns a shortcut off, a hotkey is a plain string you can store and check with `isValidHotkey` to remap it, and an element `target` makes it active only on focus. The library does not add a setting for you. Keep the shortcut and its on and off state in your app's settings, register only while it is on, and register again with the new string when the user changes it, as the Setting example does: `enabled && isValidHotkey(hotkey)` guards the call, and the cleanup runs when either changes. A shortcut with `Control`, `Alt` or `Meta` does not need a setting.
- Single-character shortcuts need more than a setting. In browse mode, NVDA and JAWS keep single keys for their own navigation, so a character-key hotkey never reaches the page there; it reaches the page in focus mode and in a text field. VoiceOver keeps Control+Option combinations. A shortcut must never be the only way to reach a function; a shortcut with `Control` or `Meta` reaches the page in both modes.
- Show the shortcut in a `kbd` built from `getHotkeyKeys`, and mark it `aria-hidden="true"` when it sits inside the control that carries `aria-keyshortcuts`, so the screen reader does not speak it twice. Do not announce that a shortcut fired: the action's own result, such as focus moving, a dialog opening or a visible status, confirms it. Use `announce` of [Live Announcer](live-announcer) only for an action that changes nothing on screen.
- Server rendering: the pure helpers work without a `window`. `Mod` is `Control` there, so render the shortcut after mount, or pass `{ apple }` from the request's user agent.
- Screen readers: how VoiceOver, NVDA and JAWS announce `aria-keyshortcuts` and read the `kbd` in the examples has not been tested by hand.

## Focus order

1. Hotkeys is not focusable and takes no part in the tab order.
2. A hotkey never moves the focus and never clicks the control; the callback decides what happens.

## Or something else

| Component                        | Pick it when                                                                             |
| -------------------------------- | ---------------------------------------------------------------------------------------- |
| [Live Announcer](live-announcer) | an action changes nothing on screen and the screen reader should still say what happened |
| [Skip Nav Link](skip-nav-link)   | the key should move the focus past a block, and a visible link is the way to reach it    |

## Examples

| Example   | How                                                                                                                                                                     |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`    | A Save button that is the `control` of `Mod+S`, with its shortcut drawn from `getHotkeyKeys` in an `aria-hidden` `kbd`; the shortcut and a click both add to the count. |
| `setting` | A `?` shortcut that opens a help panel, with a checkbox that turns it off and a field that remaps it, checked with `isValidHotkey`.                                     |

## Animation

Hotkeys has no state to animate.
