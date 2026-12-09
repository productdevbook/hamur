# OverflowList

## Intro

A row that shows as many of its items as fit on one line and hides the rest behind a trigger. `Root` is the row, `Item` is one thing in it, `Indicator` holds the app's trigger and appears only while an `Item` is hidden, and `HiddenItems` lists the hidden `Item`s inside the app's popup. The component owns no popup: the trigger is a Menu, a Popover or whatever the app puts in the `Indicator`, and it writes no role of its own.

The row is measured, not guessed: the `Root`'s width, the gap, each `Item` and the `Indicator` are read in one pass, and `hidden` is written on the `Item`s that do not fit before the next paint. `collapseFrom` picks the side that hides first, `priority` makes some `Item`s outlast others, `pinned` keeps one always, and `maxVisibleItems` caps the count however wide the row is. A hidden `Item` is gone from layout, from the accessibility tree and from the tab order.

`onHiddenItemsChange` is called with the hidden `{ value, index }` entries and a reason (`initial`, `container-resize` or `none`). Give the `Root` `display: flex`, the `Item`s `flex-shrink: 0` and the `Root` a way to clip, so what does not fit never shows half cut. Set `renderBeforeHydration` to fit a server-rendered row before the page hydrates.

## Pattern

[Menu button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/) from the Authoring Practices for the trigger and its menu; in a Toolbar the trigger is one more [toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/) item

## Keyboard

| Keys                      | Does                                                                              | Part | Test                                                                                                                                          |
| ------------------------- | --------------------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowRight`, `ArrowLeft` | In a Toolbar, reaches the trigger as one more roving stop and comes back          | Root | `../behavior-tests/src/overflow-list/OverflowList.test.tsx` "reaches the trigger with the arrow keys as one more roving stop, and comes back" |
| `Tab`                     | In a Toolbar, still reaches the toolbar after the item holding the tab stop hides | Root | `../behavior-tests/src/overflow-list/OverflowList.test.tsx` "moves the tab stop off a hidden Item, so Tab still reaches the toolbar"          |

The component has no keys of its own. The trigger's keys are its component's: a Menu opens on `Enter`, `Space` and `ArrowDown`, and `Escape` closes it and returns focus to the trigger.

## Accessibility

| Part        | Sets                                                                           | So that                                                                                         |
| ----------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Root        | no role and no ARIA; `data-overflowing` while an Item is hidden                | the row takes the role of the component it is, such as a toolbar, a tab list or a list          |
| Item        | the `hidden` attribute while it does not fit, `data-pinned` when pinned        | a hidden Item is out of the accessibility tree and the tab order, and no screen reader reads it |
| Indicator   | `hidden` while no Item is hidden, `data-hidden-count`; its state has a `label` | the trigger is named, "More items" or the app's own text with `{count}` in it                   |
| HiddenItems | renders nothing itself; calls its child once per hidden Item                   | the popup lists what is hidden, in the same order as the row                                    |

- Name the trigger: pass the Indicator's `label` to its `aria-label`, or write a visible name that contains it (WCAG 2.5.3, 4.1.2). `labels.indicator` changes the text; `{count}` is replaced by the number hidden.
- Pin what the reader must always see: the current page, the selected tab, the current link. No label says "including the current item"; pinning keeps it visible (WCAG 2.4.8).
- Focus in an `Item` about to hide moves to the trigger first, or to the nearest visible `Item`, so it never falls to the page (WCAG 2.4.3). The `Indicator` is kept while it holds focus or its popup is open.
- Server rendering: every `Item` is rendered except those `maxVisibleItems` hides, and the `Indicator` is hidden unless that cap hid something. A server knows counts, never widths.
- Screen readers: how VoiceOver, NVDA and JAWS read the row and its trigger has not been tested by hand.

## Focus order

1. The row's visible `Item`s keep the tab order of the component they are (a Toolbar has one tab stop, a list of links has one each).
2. The `Indicator`'s trigger comes where the app put it in the DOM, after the `Item`s unless the app places it elsewhere.
3. In a Toolbar the tab stop moves off an `Item` that hides, so `Tab` still reaches the toolbar.
4. The menu's items are reached once the menu is open, as a Menu's are.

## Or something else

| Component                | Pick it when                                                                              |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| [Toolbar](toolbar)       | the row is a set of controls that needs arrow-key movement; compose it with Overflow List |
| [Breadcrumb](breadcrumb) | the trail is a navigation landmark with a current page and separators                     |
| [Tabs](tabs)             | the row is tabs; pin the selected one and list the hidden ones in a menu                  |
| [Marquee](marquee)       | the content should scroll past instead of hide                                            |

## Examples

| Example    | How                                                                                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`     | Eight team tags in a frame you can resize; the Indicator shows how many are hidden and opens a Menu of them, and the names are read from `onHiddenItemsChange`. |
| `start`    | A breadcrumb with `collapseFrom="start"`: the first and last crumbs are `pinned` and the ellipsis after the first opens a Menu of the rest.                     |
| `priority` | Seven mail folders with `priority` 3 to 0: the lowest hide first, and Inbox is the last to go.                                                                  |
| `max`      | `maxVisibleItems` held by the app: Show fewer and Show more change the cap while the row stays wide.                                                            |
| `toolbar`  | A formatting Toolbar that is the Overflow List Root; each Item is a Toolbar Button and the trigger is one more roving stop.                                     |

## Animation

```css
.Root[data-overflowing] {
  border-color: currentColor;
}
.Item[data-pinned] {
  font-weight: 500;
}
.Indicator[data-hidden-count] {
  flex: none;
}
```

Nothing moves on its own. `Root` has `data-overflowing` and `data-orientation`, `Item` has `data-pinned`, and `Indicator` has `data-hidden-count`; the hidden state is the `hidden` attribute, which the app's CSS must not override (a warning says so once).
