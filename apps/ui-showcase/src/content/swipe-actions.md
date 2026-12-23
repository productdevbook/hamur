# SwipeActions

## Intro

A list row whose content moves sideways to uncover buttons such as Archive, Delete or Pin. The Content slides over two boxes of Actions, one per logical side (`start`, `end`), and a `fullSwipe` Action runs when the row is pulled far enough and released. The swipe is a shortcut: every action is a real button that is in the page while covered, reached by Tab and by a screen reader, and the Trigger opens the row with one press.

The component owns the gesture, the open side and the focus of one row. It adds no list role and no arrow keys: the list stays your `ul` or a [GridList](grid-list). It writes `--swipe-actions-offset`, `--swipe-actions-size` and `--swipe-actions-progress` to the Root, and your CSS moves the Content.

You may not need it. A row with its buttons always visible, or with one button that opens a [Menu](menu), works with the platform alone, on every input. A `details` element shows the actions under the row. Reach for SwipeActions when a touch list is short of room and users expect to swipe it. A table row cannot hold the Actions box; give it a row menu.



## Pattern

Disclosure (APG) for the Trigger; the actions are plain buttons and the row has no role of its own

## Keyboard

| Keys             | Does                                                                                | Part    | Test                                                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------- |
| `Tab`            | Reaches the Trigger and every Action; focus on an Action opens its side             | Action  | `../../ui/src/swipe-actions/SwipeActions.test.tsx` "opens the side of an action that gets focus"                     |
| `Enter`, `Space` | On the Trigger, opens its side and moves focus to the first Action, or closes it    | Trigger | `../../ui/src/swipe-actions/SwipeActions.test.tsx` "opens its side, moves focus to the first action, and closes"     |
| `Escape`         | Closes an open row from inside it and goes no further; a closed row leaves it alone | Root    | `../../ui/src/swipe-actions/SwipeActions.test.tsx` "closes on Escape inside, keeps the key, and moves focus to the Trigger" |

`Enter` and `Space` on an Action run it, as on any button. There is no `Delete` shortcut.

## Accessibility

| Part    | Sets                                                              | So that                                                                |
| ------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Root    | no role                                                           | the row stays the list item or grid row you made it                    |
| Content | `touch-action: pan-y pinch-zoom`                                  | vertical scrolling and pinch zoom stay with the browser                |
| Actions | no role, never `inert`, `hidden` or `aria-hidden`                   | covered actions stay reachable by a screen reader                      |
| Action  | a native `button`                                                 | it is announced and activated as one                                   |
| Trigger | `aria-expanded`, and `aria-controls` once the client has bound it | there is a route to every action without a swipe (WCAG 2.5.1 and 2.5.7) |

- Always render a Trigger, or give the same actions another route, such as a detail page. Name it with the row, as in "Actions for Report.pdf". Without one a pointer user has only the swipe.
- An icon-only Action needs an `aria-label`; development warns about an Action with no name and about two `fullSwipe` Actions on one side.
- Give each Action and the Trigger at least 24 by 24 CSS pixels.
- Opening is not announced: the Trigger's `aria-expanded` says it. Report the result of an action yourself, in a status region or a [Toast](toast), and offer Undo for a destructive one rather than a confirm step.
- After you remove a row, move focus to the next row, as the `hero` example does. A GridList does it for you.
- Touch screen readers keep the swipe gesture for themselves, so their users go through the buttons. Whether a double tap reaches a covered button with VoiceOver on iOS or with TalkBack has not been checked on a device.

## Focus order

1. Start Actions, the Content with its Trigger, then end Actions, in the order of the document.
2. Focus on an Action opens its side, so a focused button is never under the Content. When your app declines that change, focus goes on to the next control in the direction of the Tab, else to the Trigger.
3. A swipe moves no focus. The Trigger moves it to the first Action of the side it opens.
4. When the row closes while an Action has focus, focus goes to the Trigger, else to a focusable list item or grid row around it, else to the Root.
5. Focus or a press outside the row closes it, and so does another row that opens for focus, a press or `actionsRef`, so one row of a list is open at a time. Rows you open with `openSide` stay yours to close.
6. Focus on the Trigger of the covered side closes the row, since the Content may have carried that Trigger out of the Root.

## Or something else

| Component                   | Pick it when                                              |
| --------------------------- | --------------------------------------------------------- |
| [Menu](menu)                | the actions can wait behind one visible button            |
| [ContextMenu](context-menu) | a right click or a long press should list the actions     |
| [GridList](grid-list)       | the list needs one tab stop; SwipeActions sits in its row |
| [Toolbar](toolbar)          | the actions stay visible                                  |

## Examples

| Example      | How                                                                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`       | A `ul` of files with Pin at the start and Archive and Delete at the end; Delete has `fullSwipe`, a status line offers Undo, focus moves to the next row. |
| `grid-list`  | Rows inside a GridList: the arrow keys reach the Trigger and the Actions, and a swipe does not run the row's action.                                 |
| `controlled` | The app holds `openSide`, shows the reason of each change and opens a side from buttons outside the row.                                             |

In a GridList with `allowMove`, give the list an `ItemHandle`: on a row that is draggable as a whole, a mouse drag moves the row instead of swiping it.

## Animation

The component sets no transform. Move the Content with `translate`, turn the transition off while `data-swiping` is set and under reduced motion, and clip the Root with `overflow: clip`: a box with `overflow: hidden` can still be scrolled by focus. The `z-index` keeps the end Actions, later in the DOM, under the Content.

```css
.Root {
  position: relative;
  overflow: clip;
}
.Content {
  position: relative;
  z-index: 1;
  background: var(--surface);
  translate: var(--swipe-actions-offset, 0) 0;
}
.Actions {
  position: absolute;
  inset-block: 0;
  display: flex;
}
.Actions[data-side='start'] {
  inset-inline-start: 0;
}
.Actions[data-side='end'] {
  inset-inline-end: 0;
}
@media (prefers-reduced-motion: no-preference) {
  .Content {
    transition: translate 0.2s ease-out;
  }
}
.Content[data-swiping] {
  transition: none;
}
```

While a full swipe is armed, `data-full-swipe` is on its Actions box and on the Action: let the box fill the row and that Action grow, so the release says what it will do.

```css
.Actions[data-full-swipe] {
  inline-size: 100%;
}
.Action[data-full-swipe] {
  flex: 1;
}
```
