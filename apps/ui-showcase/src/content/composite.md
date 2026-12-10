# Composite

## Intro

A group of items that is one tab stop, where the arrow keys move focus between the items (a roving tab stop). `Root` holds the tab stop: the Item at `highlightedIndex` or `defaultHighlightedIndex` has `tabindex="0"` and every other Item `tabindex="-1"`, so Tab enters the group on one item and leaves it with the next key press. `Item` registers with its nearest Root at any depth, in DOM order, or at its `index`.

The parts write no role. The app gives the group its pattern: `role="toolbar"`, `role="listbox"`, `role="grid"`, `role="radiogroup"` or `role="tablist"` on the Root, and the matching role and state (`aria-selected`, `aria-checked`) on each Item. `orientation` picks the arrow keys, `loopFocus` wraps at the ends and `onLoop` picks where a wrap lands, `enableHomeAndEndKeys` adds Home and End, `typeahead` moves to the item whose `label` or text starts with the typed letters, and `cols` makes the items a grid, with `itemSizes` and `dense` for cells that span. `onHighlightedIndexChange` is called before the tab stop moves, with the reason `keyboard`, `focus-in` or `none`, and can be canceled; selection that follows focus is the app's, on `keyboard`.

## Pattern

A group with one tab stop and arrow-key navigation between its items, for the app's toolbar, listbox, grid, radio group or tab list

## Keyboard

| Keys                      | Does                                                                                 | Part | Test                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------ | ---- | --------------------------------------------------------------------------------------------------------------------------- |
| `ArrowRight`, `ArrowLeft` | Moves to the next or previous item with `orientation="horizontal"`                   | Root | `../behavior-tests/src/composite/CompositeRoot.test.tsx` "moves on Left and Right only with horizontal"                     |
| `ArrowDown`, `ArrowUp`    | Moves to the next or previous item with `orientation="vertical"`                     | Root | `../behavior-tests/src/composite/CompositeRoot.test.tsx` "moves on Up and Down only with vertical"                          |
| `ArrowRight`, `ArrowDown` | Both move forward with `orientation="both"`, the default                             | Root | `../behavior-tests/src/composite/CompositeRoot.test.tsx` "moves on all four arrows with both, the default"                  |
| `ArrowLeft`, `ArrowRight` | Swap in a right-to-left direction; `ArrowUp` and `ArrowDown` never do                | Root | `../behavior-tests/src/composite/CompositeRoot.test.tsx` "swaps Left and Right in rtl with $name"                           |
| `ArrowRight`              | Wraps to the first item at the end, with `loopFocus` on by default                   | Root | `../behavior-tests/src/composite/CompositeRoot.test.tsx` "wraps at both ends by default"                                    |
| `ArrowRight`              | Stops at the last item and lets the key through while `loopFocus` is off             | Root | `../behavior-tests/src/composite/CompositeRoot.test.tsx` "stops at the ends without preventing the key when false"          |
| `Home`, `End`             | Moves to the first or last item that is not skipped, with `enableHomeAndEndKeys`     | Root | `../behavior-tests/src/composite/CompositeRoot.test.tsx` "moves to the first and last item that is not skipped"             |
| `Home`, `End`             | Are left to the page without `enableHomeAndEndKeys`                                  | Root | `../behavior-tests/src/composite/CompositeRoot.test.tsx` "leaves $name to the page by default"                              |
| A letter                  | Moves to the next item whose text starts with it, with `typeahead`                   | Root | `../behavior-tests/src/composite/CompositeTypeahead.test.tsx` "moves to the item whose text starts with the letter"         |
| `ArrowDown`, `ArrowUp`    | Moves by row and keeps the column, with `cols`                                       | Root | `../behavior-tests/src/composite/CompositeGrid.test.tsx` "keeps the column on Up and Down"                                  |
| `ArrowRight`, `ArrowLeft` | Moves within the row, with `cols` and `orientation="both"`                           | Root | `../behavior-tests/src/composite/CompositeGrid.test.tsx` "moves within the row on Left and Right with both"                 |
| `ArrowRight`              | Reaches a disabled Item, which stays focusable by default                            | Item | `../behavior-tests/src/composite/CompositeItem.test.tsx` "reaches a disabled item that stays focusable with the arrow keys" |
| `ArrowRight`              | Skips a disabled Item with `focusableWhenDisabled` off                               | Item | `../behavior-tests/src/composite/CompositeItem.test.tsx` "skips a disabled item with focusableWhenDisabled false"           |
| `ArrowLeft`, `ArrowRight` | In a text input Item, move the caret and leave the field only at the end of its text | Item | `../behavior-tests/src/composite/CompositeRoot.test.tsx` "leaves $name at the boundary in the key’s direction"              |
| `Enter`, `Space`, `Tab`   | Are left to the item and the page                                                    | Root | `../behavior-tests/src/composite/CompositeRoot.test.tsx` "leaves $name alone"                                               |

## Accessibility

| Part | Sets                                                                                                              | So that                                                                                         |
| ---- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Root | no role, no `tabindex` and no `aria-orientation`; the app's role and ARIA attributes pass through                 | the group is announced as the pattern the app gives it, a toolbar, listbox, grid or radio group |
| Item | `tabindex="0"` on the item that holds the tab stop and `tabindex="-1"` on the others, over the app's own tabindex | the group is one Tab stop, and Tab back into it lands where the reader left                     |
| Item | `aria-disabled="true"` and `data-disabled` while `disabled`, never the native `disabled` attribute                | a disabled item stays in the arrow-key order and is announced as unavailable                    |

- Roles: give the Root a role and a name (`aria-label` or `aria-labelledby`), and each Item the matching role. A vertical toolbar also needs `aria-orientation="vertical"` from the app; a grid takes none.
- Selection: a listbox, tab list or radio group selects on `keyboard`, in `onHighlightedIndexChange`, and on click; `focus-in` alone never selects.
- Fields: a text input or textarea Item keeps its arrow keys until the caret reaches the end of its text, and a `select` or an editable element keeps them all. Put such a field last in the group.
- Propagation: the keys the Root handles are stopped (`stopEventPropagation`); a listener another script adds on the document still receives them.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the examples has not been tested by hand.
- Server rendering: the server writes `tabindex="0"` on the Item at `highlightedIndex` or `defaultHighlightedIndex`; give it the index of an enabled item. Without JavaScript the group is one Tab stop with no arrow keys.

## Focus order

1. The group is one Tab stop: the Item that holds the tab stop, the first enabled one until something moves it.
2. The arrow keys, Home, End and typeahead move focus between the Items; Tab and Shift+Tab leave the group.
3. A click or a script's focus on another Item makes it the tab stop (`focus-in`), so Shift+Tab back into the group returns to it.

## Or something else

| Component                    | Pick it when                                                    |
| ---------------------------- | --------------------------------------------------------------- |
| [Toolbar](toolbar)           | the group is a toolbar of buttons, inputs, links and separators |
| [Toggle Group](toggle-group) | the buttons share one pressed value                             |
| [Radio Group](radio-group)   | the items are radios that submit a value with a form            |
| [Tabs](tabs)                 | the items switch between panels                                 |
| [Listbox](listbox)           | the items are options with selection, groups and a form value   |
| [Grid List](grid-list)       | the rows hold their own buttons that the arrow keys reach       |

## Examples

| Example      | How                                                                                                                           |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `hero`       | A toolbar of buttons with a disabled Item that stays focusable and a text input last, with Home and End.                      |
| `listbox`    | A vertical listbox that loops, with typeahead; an option is selected on a keyboard move or a click.                           |
| `grid`       | A 3 by 3 alignment picker with `cols` set to 3 and `loopFocus` off; the tab stop starts in the centre and is the chosen cell. |
| `controlled` | A radio group whose `highlightedIndex` is the app's state, showing the active index and the reason; a keyboard move checks.   |

## Animation

Composite has nothing to animate: focus moves at once. Style the focused Item with `:focus-visible`, the tab stop with `[tabindex="0"]`, and `data-disabled`, `data-focusable` and `data-orientation` directly.
