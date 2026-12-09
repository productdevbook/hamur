# Pagination

## Intro

The controls of a paged list: a navigation landmark named "Pagination" with First, Previous, the page range, Next and Last. Pages are 1-based. Give `totalPages`, or `itemCount` with the page size, and `Collection` yields the range: the first and last `boundaryCount` pages, `siblingCount` pages on each side of the current one, and an ellipsis for each gap. A gap of one page shows that page, never an ellipsis. With `fixedItems` (on by default) the range has the same number of entries on every page, so the controls do not move under the pointer as the page changes.

`getPageHref` switches every control to a link with an `href` built from the page, so the pages work without script, open in a new tab and can be bookmarked; a plain click also calls `onValueChange` with the new page, and the app's router takes it from there (`details.event.preventDefault()` stops the browser's own navigation). Without `getPageHref` every control is a `button` with `type="button"`, which never submits a form. `onValueChange` reports the reason: `item-press`, `previous-press`, `next-press`, `first-press`, `last-press`, or `page-size-change`.

`Value` shows "Page 3 of 10", or a function of the page, the totals and the item range. `PageSize` is a native select of the page sizes; a new size keeps the first item of the current page in view. `Status` is a polite live region that says the new page or item range after each change, and is empty on the first render. Without `totalPages` and `itemCount` the total is unknown: the range ends at the current page, `Last` renders nothing, `Value` reads "Page 3" and Next stays enabled while `hasNextPage` holds.

## Pattern

Navigation landmark of links with `aria-current="page"` on the current page (the structure of the APG breadcrumb), as buttons when the page is not an address

## Keyboard

| Keys                                      | Does                                                                                                    | Part     | Test                                                                                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Tab`                                     | Moves to the next control: by default every control is a Tab stop                                       | Item     | `../behavior-tests/src/pagination/Pagination.test.tsx` "makes every control a Tab stop by default"                                                |
| `Enter`, `Space`                          | On a button: opens its page and keeps focus on it while the range moves; on a link, `Enter` follows it  | Item     | `../behavior-tests/src/pagination/Pagination.test.tsx` "activates an Item with $key"                                                              |
| `Enter`, `Space` at a bound               | Nothing: Previous on the first page and Next on the last stay focusable and do not change the page      | Previous | `../behavior-tests/src/pagination/Pagination.test.tsx` "keeps $name at its bound focusable with aria-disabled and ignores click, Enter and Space" |
| `Control`, `Meta`, `Shift`, `Alt` + click | On a link: opens it in a new tab or window as the browser does, and the page does not change            | Item     | `../behavior-tests/src/pagination/Pagination.test.tsx` "does not call onValueChange on a $name click of a link Item"                              |
| `Tab` with `focusMode="roving"`           | Enters and leaves the controls as one Tab stop, on the current page                                     | Root     | `../behavior-tests/src/pagination/Pagination.test.tsx` "gives the controls one Tab stop"                                                          |
| `ArrowLeft`, `ArrowRight`                 | With `focusMode="roving"`: moves focus between the controls, skipping the ellipsis; the page stays      | Root     | `../behavior-tests/src/pagination/Pagination.test.tsx` "moves focus with the arrow keys, skipping the ellipsis, without changing the page"        |
| `Home`, `End`                             | With `focusMode="roving"`: moves focus to the first or the last control                                 | Root     | `../behavior-tests/src/pagination/Pagination.test.tsx` "moves focus to the first and last control with Home and End"                              |
| `ArrowUp`, `ArrowDown`                    | With `focusMode="roving"` and `orientation="vertical"`: move focus instead of the left and right arrows | Root     | `../behavior-tests/src/pagination/Pagination.test.tsx` "moves with ArrowDown and ignores ArrowRight with orientation="vertical""                  |

## Accessibility

| Part     | Sets                                                                                                                  | So that                                                                                                    |
| -------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Root     | a `nav` named "Pagination" (`labels.root`, or your `aria-label` or `aria-labelledby`)                                 | the controls are a landmark a screen reader lists and jumps to; name each one when a page has two          |
| Item     | `aria-current="page"` on the current page only, `aria-label` "Page 4"; in link mode the current page keeps its `href` | the current page is read as "current page, Page 4", and every page has a name beyond its number            |
| Previous | at the first page `aria-disabled="true"`, focusable; in link mode no `href` and no `rel`, with `role="link"`          | focus stays on the control when it reaches its bound, and a disabled link is announced as dimmed, not lost |
| Next     | `rel="next"` on an enabled link, `rel="prev"` on Previous                                                             | the browser and crawlers know the order of the pages                                                       |
| Ellipsis | `aria-hidden="true"`, `…` unless it has children                                                                      | a screen reader skips it; the pages around it already say which numbers are missing                        |
| Status   | `role="status"`, `aria-live="polite"`, `aria-atomic`, visually hidden; empty on the first render                      | "Page 5 of 10" or "Showing 41–60 of 95" is read after a change, without moving focus (WCAG 4.1.3)          |
| PageSize | a native `select` named "Items per page" (`labels.pageSize`)                                                          | the platform's own picker opens on touch and with the keyboard, and the arrow keys stay the select's       |

- Disabled controls: at a bound the control keeps focus with `aria-disabled` (`focusableWhenDisabled`, on by default), so pressing Next on the second-to-last page leaves focus on Next. `focusableWhenDisabled={false}` gives a button native `disabled` and takes the control out of the Tab order. A `disabled` Root disables every control.
- Names: `labels` sets every default text in one place, with `{page}`, `{totalPages}`, `{pageSize}`, `{start}`, `{end}` and `{itemCount}` replaced. Keep the visible text inside the name (WCAG 2.5.3): the examples show "Previous" in a control named "Previous page", and the page size select's visible label is its name.
- Target size: the examples make every control at least 40 by 40 CSS px, above the 24 by 24 of WCAG 2.5.8. The current page is filled and bold and a control at its bound is dashed and dimmed, so no state is only a colour (WCAG 1.4.1).
- Out of range: a `value` above `totalPages`, as after a filter, shows the last page as current without calling `onValueChange`, and a development build warns once.
- Server rendering: the markup is a pure function of the props, with no ids and no clock, so the server and the client render the same.

## Focus order

1. Each control is a Tab stop in DOM order: First, Previous, the pages, Next, Last. The ellipsis is never focused. Nothing takes focus on mount.
2. After a press in button mode, focus stays on the pressed control: the pages are keyed by number, so the element of page 7 stays when the range moves, and a control at its bound stays focusable.
3. With `focusMode="roving"` the controls are one Tab stop, the current page first; the arrow keys, Home and End move between them and wrap unless `loopFocus` is `false`. `PageSize` stays a Tab stop of its own.
4. In link mode with a full page load, focus is the browser's on the new page.

## Or something else

| Component                          | Pick it when                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------------ |
| [Toolbar](toolbar)                 | the controls act on something on the page and are not pages of a list          |
| [Tabs](tabs)                       | each view is a labelled panel the reader switches between, not a numbered page |
| [Navigation Menu](navigation-menu) | the links are the site's sections, with panels of links under them             |
| [Select](select)                   | the page size needs a styled popup instead of the native select of `PageSize`  |

## Examples

| Example         | How                                                                                                                                                               |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`          | Link mode on 10 pages: `getPageHref` gives every page an address such as `?page=5`, and `onValueChange` stands in for a router, so the example stays on its page. |
| `buttons`       | Button mode with First and Last on 20 pages: each press reports its reason, and at a bound the control stays focusable with `aria-disabled`.                      |
| `compact`       | The data table shape: `Value` reads "Page 1 of 5" between four buttons, under a table of 23 invoices, 5 per page, from `itemCount` and `pageSize`.                |
| `page-size`     | `itemCount` of 95 with `PageSize` of 10, 20 or 50: a new size keeps the first row of the page, `Value` shows the item range and `Status` announces it.            |
| `roving`        | `focusMode="roving"`: one Tab stop for the controls; the arrow keys, Home and End move between them, and the text next to them says so.                           |
| `unknown-total` | No total, as with a cursor: `hasNextPage` is true until the fourth page, `Value` reads "Page 1" without "of", and there is no Last.                               |

## Animation

Pagination has no open or close state to animate; style `data-active` on the current Item and `data-disabled` on the controls at a bound directly.
