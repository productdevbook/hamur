# Sidebar

## Intro

An app's side panel of navigation. On wide screens it sits beside the page and collapses to a rail of icons or hides completely (`collapsedTo`); its edge resizes it by pointer or keyboard; under `drawerQuery` the same Panel is a modal drawer that a swipe, Escape or a link press closes. Mod+B toggles it from anywhere (`shortcut`).

The Nav holds Groups and Menus of items. A `MenuButton` is a link marked `active` for the current page; an item may carry a `MenuBadge`, a `MenuAction`, and a `Submenu` behind a `SubmenuTrigger`, which opens inline when expanded and as a flyout beside the rail. With `storageKey` the open state, `collapsedTo` and the width survive a reload: in a cookie a server reads with `readSidebarStorage` and passes as `defaultOpen`, `collapsedTo` and `defaultWidth`, or in local storage, applied by an inline script before the first paint (a web page's server template writes it from `getSidebarPrehydrationScript`). A stored `collapsedTo` replaces the prop's first value until the app changes the prop. Nothing is stored while `open` or `width` is controlled, and a malformed stored value is ignored.

## Pattern

Navigation landmark of disclosure groups (APG), a window splitter for the edge, a modal dialog under the drawer query

## Keyboard

| Keys                         | Does                                                                         | Part           | Test                                                                                                              |
| ---------------------------- | ---------------------------------------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------- |
| `Mod+B`                      | Collapses or expands the sidebar, or opens and closes the drawer             | Root           | `../behavior-tests/src/sidebar/Sidebar.test.tsx` "toggles on Control+B and names the shortcut on the Trigger"                                                |
| `Enter`, `Space`             | Collapses or expands the sidebar                                             | Trigger        | `../behavior-tests/src/sidebar/Sidebar.test.tsx` "collapses to the rail and back from the Trigger"                                                           |
| `ArrowUp`, `ArrowDown`, `Home`, `End` | Moves between the visible items of the Nav, without wrapping                  | Nav            | `../behavior-tests/src/sidebar/Sidebar.test.tsx` "moves between the visible items with the arrows, Home and End, without wrapping"                           |
| `ArrowLeft`, `ArrowRight`, `Home`, `End` | Moves the edge by `step`, or to `minWidth` and `maxWidth`; `Enter` collapses | ResizeHandle   | `../behavior-tests/src/sidebar/Sidebar.test.tsx` "is a separator valued in pixels that the arrows, Home and Enter move"                                      |
| `Enter`, `Space`             | Shows or hides the group's items                                             | GroupTrigger   | `../behavior-tests/src/sidebar/Sidebar.test.tsx` "shows and hides a group`s content from its GroupTrigger"                                                  |
| `Escape`                     | Closes the rail's flyout; focus returns to its trigger                       | SubmenuTrigger | `../behavior-tests/src/sidebar/Sidebar.test.tsx` "shows a submenu inline, and as a flyout in the rail that Escape closes"                                    |
| `Escape`                     | Closes the drawer; focus returns to the Trigger                              | Panel          | `../behavior-tests/src/sidebar/Sidebar.test.tsx` "is a modal dialog under the drawer query that Escape closes back to the Trigger"                           |

Tab moves through the Panel in DOM order; a hidden Panel and a collapsed section are skipped, and in the drawer Tab stays inside it.

## Accessibility

| Part           | Sets                                                                                                  | So that                                                        |
| -------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Trigger        | `aria-expanded`, `aria-controls` the Panel, `aria-keyshortcuts`, `aria-haspopup` "dialog" in the drawer | the button says what it opens, its state and its shortcut      |
| Panel          | inline: `inert` while hidden; drawer: `role="dialog"`, `aria-modal`, named from `labels`                | a hidden panel is out of reach, the drawer is a dialog          |
| Nav            | a `nav` landmark named by its `aria-label`                                                            | the navigation is found among the landmarks                     |
| Group          | `role="group"` named by its GroupLabel                                                                | each section is announced with its name                         |
| MenuButton     | `aria-current="page"` while `active`; named by its MenuLabel, described by its MenuBadge             | the current page is announced; the rail keeps the names         |
| SubmenuTrigger | `aria-expanded`, `aria-controls` the Submenu                                                         | the submenu is a disclosure, not a menu                         |
| ResizeHandle   | `role="separator"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and `aria-valuetext` in pixels | the width is read and moved as a value                          |

- The rail hides the labels visually only, so every item keeps its name; a Tooltip on each MenuButton shows it on hover and focus (the `rail-tooltips` example).
- A Close is required in the drawer, so a touch screen reader can leave it.

## Focus order

1. Nothing takes focus on mount.
2. When the Panel hides with focus inside, focus moves to the Trigger before the Panel becomes inert; collapsing to the rail moves focus from a part the rail hides to its item's button.
3. The drawer opens with focus on the Panel and closes with focus on the Trigger (`initialFocus`, `finalFocus`).
4. A flyout keeps focus on its SubmenuTrigger; Tab moves into it.

## Or something else

| Component                            | Pick it when                                              |
| ------------------------------------ | --------------------------------------------------------- |
| [Drawer](drawer)                     | the panel is always a dialog, on every screen             |
| [NavigationMenu](navigation-menu)    | the site's navigation runs across the top in popups       |
| [Splitter](splitter)                 | two or more panes share the space and all resize          |

## Examples

| Example         | How                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------ |
| `hero`          | An app shell: header, two groups (one collapsible), a badge, an item action, a nested submenu, a footer, the rail, the resize handle and the drawer. |
| `right`         | `side` "end" and `collapsedTo` "hidden": a table of contents on the end side that hides completely.             |
| `persisted`     | `storageKey` with `storage` "local": the state and the width come back before the first paint after a reload.  |
| `rail-tooltips` | A Tooltip composed on each MenuButton, disabled unless the sidebar is the rail.                                |

## Animation

The Panel's width follows its data-collapsed attribute with a CSS transition; drop it while data-resizing is set. In the drawer, style data-starting-style and data-ending-style on the Panel as a Drawer's popup.
