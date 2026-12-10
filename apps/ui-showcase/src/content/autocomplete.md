# Autocomplete

## Intro

An input that suggests options as you type. The text stays free: a suggestion only fills the input when the person picks it, and nothing is remembered as a selection.

## Pattern

Combobox with a listbox popup (`aria-autocomplete` follows `mode`)

## Keyboard

| Keys        | Does                                                                 | Part  | Test                                                                                                                                |
| ----------- | -------------------------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowDown` | Opens the list; with `autoHighlight`, highlights the first item      | Input | `src/autocomplete/root/AutocompleteRoot.test.tsx` "highlights the first item when opening via ArrowDown"                            |
| `Enter`     | Fills the input with the highlighted item and runs its click handler | Item  | `src/autocomplete/item/AutocompleteItem.test.tsx` "calls onClick when selected with Enter key (via root interaction)"               |
| `Enter`     | With no item highlighted, submits the form the input belongs to      | Input | `src/autocomplete/root/AutocompleteRoot.test.tsx` "pressing Enter in the Input submits the owning form when no item is highlighted" |
| `Escape`    | Closes the list and keeps what was typed                             | Input | `src/autocomplete/root/AutocompleteRoot.test.tsx` "preserves the typed value when the popup is dismissed with Escape"               |
| `Tab`       | Closes the list and moves on                                         | Input | `src/autocomplete/root/AutocompleteRoot.test.tsx` "closes popup on Tab after selecting with Enter and typing again"                 |

## Accessibility

| Part   | Sets                                                                                        | So that                                                                   |
| ------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Input  | `role="combobox"`, `aria-expanded`, `aria-haspopup`, `aria-controls` to the list while open | a screen reader says the input has suggestions and whether they are shown |
| Input  | `aria-autocomplete` from `mode`                                                             | a screen reader knows whether text is completed inline, listed, or both   |
| Input  | `aria-activedescendant` to the highlighted item                                             | the highlight is read while focus stays in the input                      |
| List   | `role="listbox"` (`role="grid"` with `grid`)                                                | the suggestions are announced as a list of options                        |
| Item   | `role="option"`                                                                             | each suggestion is read as an option                                      |
| Status | `role="status"`, `aria-live="polite"`                                                       | loading and result counts are announced without moving focus              |
| Empty  | `role="status"`, `aria-live="polite"`                                                       | "no results" is announced as it appears                                   |
| Icon   | `aria-hidden="true"`                                                                        | the decorative icon is not read                                           |

- **Command palette.** [Spotlight](spotlight) puts an inline list in a [Dialog](dialog). The Dialog's popup is named by its title and described by its description, which holds the instructions, and the Input is named by a visible label that wraps it. The Input is the Dialog's initial focus on every kind of input, touch included, so a screen reader starts on the field. An inline list is always open, so the Input says it is expanded, with the list as a listbox of options, each command an option and each group labelled by its heading; Empty and Status sit outside the list. `autoHighlight` set to `always` with `keepHighlight` highlights the first command on open and after each change of the query, and Enter runs it. Enter, and Space on an empty Input, run the highlighted command through the Item's own click, the same path as a click or a tap. One Escape closes the Dialog, with or without a query, because the inline list lets Escape bubble to it. Status says "3 results" only once the query has been still for a second and something matches, so a screen reader does not read a count for every keystroke; Empty speaks when nothing matches. Two registrations of [Hotkeys](hotkeys) open and close the palette with Mod+K: the first is the Trigger's control and writes its keyboard shortcut, the second runs only while the palette is open, because the Dialog marks the Trigger as outside, and keeps the browser's own Ctrl+K or Cmd+K from running. Pages are the app's state: it passes the commands as `items` and takes a sub-page back on Backspace in an empty Input or on Escape.

## Focus order

1. Focus stays in Input the whole time; arrow keys move a highlight in the list, not focus.
2. Clear and Trigger, when rendered, are not tab stops of their own.
3. `Tab` closes the list and moves to the next element after the input.

## Or something else

Pick by whether the value must be one of the items.

| Component            | Pick it when                                                       |
| -------------------- | ------------------------------------------------------------------ |
| [Combobox](combobox) | the value must be one of the items and the selection is remembered |
| [Select](select)     | the list is short and needs no typing                              |
| [Input](input)       | there is nothing to suggest                                        |

## Examples

| Example          | How                                                                               |
| ---------------- | --------------------------------------------------------------------------------- |
| `hero`           | Typing filters a list of suggestions under the input.                             |
| `async`          | Items load while typing; Status shows the loading text.                           |
| `inline`         | `mode` fills the input with the highlighted item while arrowing through the list. |
| `grouped`        | Group and GroupLabel add headings inside the popup.                               |
| `fuzzy-matching` | A custom `filter` matches items that are close to the query.                      |
| `limit`          | `limit` caps the visible items and Status asks for a narrower query.              |
| `auto-highlight` | `autoHighlight` highlights the first match as the person types.                   |
| `virtualized`    | A virtualization library renders only the visible items of a long list.           |

## Coming from @base-ui/react

Decision 91 (`BREAKING.md`): a Positioner written without its Portal renders where it is written and opens in the browser's top layer, above `overflow`, transforms and every `z-index`. In `@base-ui/react` the same markup throws "<Autocomplete.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<Autocomplete.Root items={items}>
  <Autocomplete.Input />
  <Autocomplete.Positioner>
    <Autocomplete.Popup>
      <Autocomplete.List>…</Autocomplete.List>
    </Autocomplete.Popup>
  </Autocomplete.Positioner>
</Autocomplete.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.
- An inline list (`<Autocomplete.Root inline>` with its List and no Positioner) is unchanged: it renders where it is written, never in the top layer.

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
```

With reduced motion there is no transition, and the list opens and closes at once: Base UI waits only for animations that run.
