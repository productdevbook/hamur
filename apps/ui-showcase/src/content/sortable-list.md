# SortableList

## Intro

A list the user puts in order. `Root` holds the value, every item in the order it is shown, and `List` renders one `Item` per entry from a function child. Each `Item` has a `Handle`, a button that picks the item up: a press and a drag with the mouse, a touch or a pen moves it, and the keyboard does the same with `Space` or `Enter`, the arrow keys and `Escape`. `MoveButton` is the way for people who cannot drag: a button that moves its item to the `previous` or `next` place, or to the `first` or `last`, at once.

The value is the app's: `onValueChange` is called once per move with the new order and details that name the `item`, the place it `from` and `to`, and the `reason` (`drag`, `keyboard`, `pointer`, `trigger-press` or `imperative-action`). A controlled `value` shows what the app sets, and `eventDetails.cancel()` keeps the order as it was. `canMove` refuses places, so locked items stay put and the others skip them; `disabled` and `readOnly` stop every move; `orientation` is `vertical`, `horizontal` or `grid` and sets the keys and the direction of a drag. `dragActivator="item"` lets the user drag from anywhere on an `Item` but its controls, and a touch drags after a short hold, `longPressDelay`, so the page still scrolls. Object items need `itemToStringLabel` for their names and `itemToStringValue` for the form, and `isItemEqualToValue` compares them.

Every move is announced in a polite status region: what was picked up, each step, the drop, a cancel, and a move made with a `MoveButton`. Focus stays on the `Handle` of the moved item, or on the pressed `MoveButton`. Inside a Field the `List` is named by the Field label, and the `Root` submits one `name` entry per item in the shown order; a form reset brings back `defaultValue`. `actionsRef.move` and `actionsRef.cancel` do from outside what a key does.

A list that saves to a server takes `valueChangeAction`: an async function called after `onValueChange` with the new order and the same details, plus a `signal`. While its promise is pending, the parts get `data-pending` and the list shows the new order. When it resolves, the order is kept; when it rejects or throws, the list shows the last confirmed order again, with focus kept on the same control, and `onActionError` is called with the reason (without it, the browser's reportError gets it). The action runs once per finished move, never during a drag or for a canceled one. A failure that arrives while the user is moving another item waits for that move to end: the order rolls back first, then the drop is applied to it and runs the action again. A change made while one is pending waits for it, and a later change replaces the waiting one. `details.cancel()` in `onValueChange` stops the action. A controlled list shows its `value` prop again once nothing is pending, so update your state inside the action. In React the action runs inside a Transition (startTransition).

```tsx
<SortableList.Root
  defaultValue={tasks}
  valueChangeAction={async (next, { signal }) => {
    const response = await fetch('/api/order', {
      method: 'PUT',
      body: JSON.stringify({ order: next }),
      signal,
    })
    if (!response.ok) throw new Error('Could not save.')
  }}
  onActionError={() => setError('Could not save. The list is back to its last saved order.')}
>
  <SortableList.List>
    {(task) => (
      <SortableList.Item key={task} value={task}>
        <SortableList.Handle />
        {task}
      </SortableList.Item>
    )}
  </SortableList.List>
</SortableList.Root>
```

## Pattern

A list with a drag handle on each item and a button path for every move; the Authoring Practices have no sortable list pattern

## Keyboard

| Keys                           | Does                                                                                                                                | Part   | Test                                                                                                                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Space`, `Enter`               | Picks the item up; again, drops it where it is                                                                                      | Handle | `../behavior-tests/src/sortable-list/SortableList.test.tsx` "drops on Space as on Enter"                                                                                |
| `ArrowUp`, `ArrowDown`         | While picked up, moves the item one place (a row in a grid); `ArrowLeft` and `ArrowRight` in a row, swapped in a right-to-left page | Handle | `../behavior-tests/src/sortable-list/SortableList.test.tsx` "moves the preview with the arrow keys and commits once at the drop: from, to, item and reason keyboard"    |
| `Home`, `End`                  | While picked up, moves the item to the first or last place that is allowed                                                          | Handle | `../behavior-tests/src/sortable-list/SortableList.test.tsx` "announces the Home and End places as steps"                                                                |
| `Alt+ArrowUp`, `Alt+ArrowDown` | With nothing picked up, moves the item one place earlier or later at once; focus stays                                              | Handle | `../behavior-tests/src/sortable-list/SortableList.test.tsx` "moves one place later on Alt+ArrowDown at once: reason keyboard, from, to, announced, focus on the Handle" |
| `Escape`                       | While picked up, puts the item back and says so; a surrounding Dialog stays open                                                    | Handle | `../behavior-tests/src/sortable-list/SortableList.test.tsx` "stops the propagation of Escape while grabbed, and lets it through with nothing grabbed"                   |

## Accessibility

| Part       | Sets                                                                                                                                                    | So that                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Root       | a `role="status"` region, polite and atomic, and a hidden description of the keys                                                                       | each pick up, step, drop, cancel and move is said once                               |
| List       | `role="list"`, named by the Field label, `aria-labelledby` or `aria-label`                                                                              | the list is said with its name and its count                                         |
| Item       | `role="listitem"`, no `tabindex`; `data-index` is its place                                                                                             | the list reports its items and their count, and the page has one tab stop per Handle |
| Handle     | a `button` named "Reorder {name}", `aria-pressed` while picked up, `aria-describedby` the instructions, `aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"` | the button says what it moves, whether it holds it and which keys move it            |
| Handle     | `aria-disabled`, not `disabled`, when the item cannot move                                                                                              | a locked item's handle keeps focus and the reader says why nothing happens           |
| MoveButton | a `button` named "Move {name} up", "down", "left", "right", "to start" or "to end"; `aria-disabled` where the move does not apply                       | the button path says where the item goes, and focus stays on it after a press        |

- Every move has a keyboard and a button path besides drag (WCAG 2.1.1, 2.5.7). Keep a Handle at least 24 by 24 px (WCAG 2.5.8); the examples use 28.
- A Handle with an icon takes its name from `labels`; one that shows text should be named with an `aria-label` that contains the text (WCAG 2.5.3), and a development warning says so otherwise.
- `labels` overrides the names, the instructions and every announcement.
- Server rendering: the list, the Handles and the hidden inputs come from the value, so nothing flashes before hydration.
- Screen readers: how VoiceOver, NVDA and JAWS say the status region and `aria-keyshortcuts` has not been tested by hand.
- Pending sets no `aria-busy` and announces nothing, and a pending list stays focusable and operable.
- A rejected action rolls the order back, which a screen reader is not told about: the status region says nothing of it. A failure that waits for a drag is reported when the drag ends. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. Every `Handle` and `MoveButton` is a tab stop, in DOM order; there is no roving focus and an `Item` takes none.
2. Picking up, stepping and dropping keep focus on the `Handle`. After a move the `Handle` of the moved item has focus in its new place.
3. Tab, or a click outside the `List`, cancels a pick up. Nothing takes focus on mount or on a form reset.

## Or something else

| Component                     | Pick it when                                                       |
| ----------------------------- | ------------------------------------------------------------------ |
| [TransferList](transfer-list) | items move between two lists, and the order of one of them matters |
| [Listbox](listbox)            | the user chooses from the items and their order is fixed           |

## Examples

| Example        | How                                                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `hero`         | Tasks in a column, each with a Handle that has a grip icon: drag it, or use the keys.                                        |
| `item-drag`    | A playlist with `dragActivator="item"`: the whole row drags with the mouse, a touch after a hold; the Handle stays for keys. |
| `horizontal`   | Four stages in a row with `orientation="horizontal"`, moved with the left and right arrows.                                  |
| `grid`         | Six shortcuts in a three column grid, a place with the left and right arrows and a row with the up and down.                 |
| `move-buttons` | Drinks with MoveButtons and no Handle: nothing drags, each button moves its item and is announced.                           |
| `locked`       | Sections with `canMove`: the cover and the appendix stay where they are and the others skip their places.                    |
| `controlled`   | The order held by the app, with Handles and MoveButtons, a Reset from outside and the last move from the event details.      |
| `form`         | A ranking in a Field and Form, submitted as `priorities` in the shown order and brought back by a reset.                     |

## Animation

```css
.Item {
  transform: translate(var(--sortable-item-translate-x, 0), var(--sortable-item-translate-y, 0));
}
.List[data-sorting] .Item:not([data-dragging]) {
  transition: transform 150ms;
}
.Item[data-dragging] {
  z-index: 1;
}
```

Nothing moves on its own. During a drag or a pick up the `List` and the `Root` have `data-sorting`, the moving `Item` has `data-dragging`, and every `Item` the preview shifts has `--sortable-item-translate-x` and `--sortable-item-translate-y`; the style above puts them to use. `data-grabbed` is on the `Item` and the `Handle` held by a key or a click. All of them are gone once the move ends, so a style keyed on them needs no cleanup.
