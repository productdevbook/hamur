# Overflow List

A row that shows as many of its items as fit on one line and hides the rest behind a trigger.

## Usage

`OverflowList` holds an `OverflowListItem` for each item, then an `OverflowListIndicator` holding the trigger of your own overflow menu. Items that do not fit are hidden, from the end unless `collapseFrom="start"`, and the Indicator shows only while one is hidden. Its content is a function of `{ hiddenCount, label }` (a snippet in Svelte, a slot in Vue, `#indicator="uiOverflowListIndicator"` in Angular); inside your menu's popup, `OverflowListHiddenItems` calls its function once per hidden item with `{ value, index }` (in Angular, `list.hiddenItems()` from `#list="uiOverflowList"` has the same entries). `maxVisibleItems` caps the count, `pinned` keeps an item visible and `priority` decides which hide first. The measuring, the count and the announcements come from the headless [Overflow List](/docs/overflow-list).

## Examples

| Example | Shows                                                                                      |
| ------- | ------------------------------------------------------------------------------------------ |
| Default | Eight team badges in a frame you can resize, with a "5 more" menu listing the hidden ones. |

## Notes

The row is a flex line with `gap-1.5`, `w-full` and `min-w-0`, so it measures against the room its parent gives it; `orientation="vertical"` stacks it. The Items and the Indicator do not shrink. The part writes no role: put it on a toolbar, a tab list or a list with the headless part's `render`, or add a role yourself. The example's trigger is [Button](/ui/components/button)'s `xs` outline, 24 pixels tall (WCAG 2.5.8), named from `labels.indicator`, and its menu is [Dropdown Menu](/ui/components/dropdown-menu). This item takes Base UI's component ID as its slug and one name per Base UI part; Angular has no `OverflowListHiddenItems`, as it reads `hiddenItems()`.
