# Virtualizer

## Intro

A scroller that renders only the rows near the scroll position, so a list of 10,000 items keeps a few dozen in the DOM. Give it `items` and a row template; it measures each row as it renders, sizes a spacer from the measured and estimated sizes (`--total-size`), and mounts the rows the viewport and the overscan need. Rows can differ in height: `estimatedItemHeight` is the first guess, replaced by the running average of measured rows, and `itemHeight` fixes every row and skips measurement.

Inside a Listbox, Combobox, Autocomplete, Select, Tree, Tree Select, Cascader, Grid List or Data Table, the Virtualizer takes that component's collection, and the component's keys move over every item, mounted or not: the item a key reaches is mounted and scrolled to first. `layout="table"` windows the rows of a table, and `columnCount` windows the cells of each row. `anchor="end"` starts at the end and keeps the first visible row in place when items are prepended, `onStartReached` and `onEndReached` load more at either end, and `actionsRef` scrolls to an index with an alignment. `enabled` turns windowing off and renders every row.

## Pattern

Windowing for a long list, grid or table; the list's own pattern (listbox, grid, table, log, feed) is the app's or the host component's

## Keyboard

| Keys                   | Does                                                                                       | Part        | Test                                                                                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------ | ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `Home`, `End`          | In a host, move to the first or last item, which is mounted and scrolled to first          | Virtualizer | `../behavior-tests/src/virtualizer/VirtualizerHosts.test.tsx` "Home and End reach the first and last items, mounted and active"         |
| `PageDown`, `PageUp`   | In a host, move 10 items, past the rows that are mounted                                   | Virtualizer | `../behavior-tests/src/virtualizer/VirtualizerHosts.test.tsx` "Page Down moves 10 items"                                                |
| A letter               | In a host with typeahead, moves to the next item whose text starts with it, mounted or not | Virtualizer | `../behavior-tests/src/virtualizer/VirtualizerHosts.test.tsx` "typeahead reaches an unmounted item"                                     |
| `ArrowDown`, `ArrowUp` | In a Grid List with `columns`, move by rows across rows that are not mounted               | Virtualizer | `../behavior-tests/src/virtualizer/VirtualizerHosts.test.tsx` "moves up and down by rows of 3 across unmounted rows in the grid layout" |
| `Tab`                  | From a focused row scrolled out of view, moves to the control after the list               | Virtualizer | `../behavior-tests/src/virtualizer/Virtualizer.test.tsx` "Tab goes to the control after the list"                                       |
| `Shift+Tab`            | From a focused row scrolled out of view, moves to the control before the list              | Virtualizer | `../behavior-tests/src/virtualizer/Virtualizer.test.tsx` "Shift+Tab goes to the control before the list"                                |

## Accessibility

| Part        | Sets                                                                                                                                                                       | So that                                                                                                  |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Virtualizer | `role="presentation"` on the spacer, the window and each row wrapper, and no role, `tabindex` or `aria-busy` on itself                                                     | the list's own role owns its rows, and the app or the host names the pattern                             |
| Virtualizer | `aria-setsize` and `aria-posinset` in each row's props with `itemAria` `set`, the default of a list; `aria-rowindex` with `row`, the default of the table and grid layouts | a row is announced at its place in the whole collection (`totalItems`), not in the rendered slice        |
| Virtualizer | the focused row, the `activeIndex` row and the `keepMounted` rows stay mounted outside the window, off-screen and in index order, never `hidden`, `aria-hidden` or `inert` | focus and `aria-activedescendant` never point at a removed element, and the DOM order is the index order |
| Virtualizer | `role="group"` with `aria-labelledby` around each group's rows, and `aria-hidden` on the header it names                                                                   | a grouped row is announced with its group, and the header is not read twice                              |

- Kept rows stay exposed: a row the reader is on, the host's highlighted row and the rows in `keepMounted` are never hidden from assistive technology, so they keep their ARIA and can be reached while they are off-screen.
- Set sizes: a list row carries `aria-setsize` and `aria-posinset` from one snapshot of the collection; a row in a table or grid carries `aria-rowindex` instead, and the table carries `aria-rowcount`. Inside a Data Table, Tree or Grid List the host writes its own row indices (`itemAria` `none`); an app table with header rows does the same and writes `aria-rowindex` from the index. Pass `totalItems` of `-1` only when the total is unknown. JAWS ignores author set sizes on lists, and NVDA in browse mode reports the rendered count; the values are right in focus mode.
- Find in page and browse mode: rows outside the window are not in the DOM, so the browser's find in page cannot find them and a screen reader's virtual cursor stops at the last rendered row. NVDA scrolls the list as its cursor moves and rows mount ahead of it; JAWS does not. Nothing in the markup fixes that. Offer "show every row" as a user setting and pass it as `enabled`: with `enabled={false}` every row renders in flow, and `content-visibility: auto; contain-intrinsic-size: auto 32px` on the rows keeps the cost to rendering. Browsers do not tell a page that a screen reader runs, so the Virtualizer cannot switch by itself.
- The scroller is not a tab stop: the Virtualizer writes no `tabindex`, since focusable rows are the tab stops. A list of plain content takes `tabindex="0"`, a role and an `aria-label` through its props, so the keyboard can scroll it (the `hero` example).
- Loading: the Virtualizer never sets `aria-busy`, since windowing is not a change of content. An app that loads more sets it on the feed or the list while it loads; a chat puts the Virtualizer inside a [Log](log) (the `chat` example).
- Under 1,000 rows, render them all and memoize the rows instead: windowing costs measurement and makes the rows outside the window unfindable.
- Menu has no collection a Virtualizer could host, so it is not a host.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the examples has not been tested by hand.
- Server rendering: the server renders the scroller, the spacer sized from estimates and the first `initialItemCount` rows from `initialIndex` (the last ones with `anchor="end"`), with their ARIA, so the list shows content before JavaScript and hydrates without a mismatch.

## Focus order

1. The rows are the tab stops when they are focusable; the host's roving focus or the app's tabindex decides which one. A list of plain content makes the scroller the tab stop.
2. A focused row that scrolls out of view stays mounted off-screen, so Tab and Shift+Tab leave the list from it to the controls after and before the list.
3. In a host, the keys move focus or the highlight over the whole collection; the target row is mounted and scrolled into view before it takes focus.

## Or something else

| Component                  | Pick it when                                                   |
| -------------------------- | -------------------------------------------------------------- |
| [Scroll Area](scroll-area) | the list is short enough to render whole and needs a scrollbar |
| [Listbox](listbox)         | the rows are options to select, with a Virtualizer inside it   |
| [Data Table](data-table)   | the rows are a table with headers, sorting and selection       |
| [Combobox](combobox)       | the long list is filtered by typing                            |

## Examples

| Example           | How                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `hero`            | A build log of 10,000 entries of different heights; the scroller is the tab stop, and the readout shows the rendered range from `onRangeChange`. |
| `listbox`         | A Listbox of 5,000 options; End, Home, Page Down and typeahead reach options that are not mounted.                                               |
| `data-table`      | A Data Table grid of 1,000 rows and 40 columns with `layout="table"` and `columnCount`; cells are placed by `--column-offset`.                   |
| `chat`            | A chat inside a Log with `anchor="end"`; `onStartReached` prepends 30 older messages and the first visible message stays in place.               |
| `scroll-to-index` | A row number and an alignment; the button scrolls through `actionsRef` to rows that were never measured.                                         |

## Animation

The Virtualizer has nothing to animate. Rows mount as they scroll into the window, so an entry transition would play on every scroll: style rows by their own state instead. Smooth scrolling to an index is not built in, because with estimated sizes the target moves while the animation runs.
