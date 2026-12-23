# DrillDownMenu

## Intro

A multi-level list of links shown one level at a time: a row with children opens the children's list in its place, under a Back button. It is links and disclosure buttons in a `nav` landmark, not `role="menu"`: Tab moves through every row of the level shown, and a screen reader stays in reading mode. Use it for site navigation in a narrow panel, such as the panel behind a phone header's menu button. It has no popup of its own: put it in a [Drawer](drawer), a [Popover](popover) or a [Sidebar](sidebar).

You may not need it. A single list of links is a `nav` with a `ul`. Two levels that fit on the screen are a `details` element per group, which works without script and keeps the parent in view. Usability research advises against menus that replace one level with the next for moving around inside a section: people lose their place, and take the menu's Back for the browser's. Keep to three levels at most.

The app holds the tree and renders it as a flat list: every `Level` is a child of the `Viewport`, and none is inside another. The root Level has no `value`, a `Trigger` names the Level it opens by `value`, and `path`, the list of the open values, decides alone where each Level sits. Every Level but the last of `path` is `inert`, so the server renders any depth with every link in the HTML, and `defaultPath` from your route opens the menu at the current page without a jump.

- Give `Back` the name of the level it goes to as its text. A `Back` with no text is named by `labels.back`, "Back", once the page has hydrated.
- A level that opens from a row has no page of its own in the menu: give it an "All …" link. Without script only the Level the server rendered works, so that link should lead to a page that lists the children.
- A row that both goes to a page and opens its children is a `Link` and a `Trigger` in one `Item`.
- The router holds the current page: mark its `Link` `active`.

`onPathChange` reports each change with its reason (`trigger-press`, `close-press`, `escape-key` or `keyboard`), and `details.cancel()` keeps the Level. `onPathChangeComplete` is called once the slide has finished. Going back a level with the browser's or the phone's Back is not built in: a press of it leaves the page, or closes the Drawer. Push `path` to your history from `onPathChange` if you want it.



## Pattern

Disclosure navigation (APG): a navigation landmark of links and disclosure buttons, with the current page marked by aria-current

## Keyboard

| Keys                   | Does                                                                            | Part    | Test                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`       | Opens the Level; on Back, goes back                                             | Trigger | `../../ui/src/drill-down-menu/DrillDownMenu.test.tsx` "focuses the Title when the keyboard opens a Level"                                   |
| `Tab`, `Shift+Tab`     | Moves through the rows of the Level shown; the others are skipped               | Level   | `../../ui/src/drill-down-menu/DrillDownMenu.test.tsx` "keeps Tab out of the other Levels"                                                   |
| `ArrowDown`, `ArrowUp` | Moves to the next or the previous row, Back included, without wrapping          | Level   | `../../ui/src/drill-down-menu/DrillDownMenu.test.tsx` "moves between the rows of the Level with the arrows, Home and End, without wrapping" |
| `Home`, `End`          | Moves to the first or the last row of the Level                                 | Level   | `../../ui/src/drill-down-menu/DrillDownMenu.test.tsx` "moves between the rows of the Level with the arrows, Home and End, without wrapping" |
| `ArrowRight`           | Opens the focused Trigger; `ArrowLeft` in a right-to-left layout                | Trigger | `../../ui/src/drill-down-menu/DrillDownMenu.test.tsx` "swaps the arrows right to left"                                                      |
| `ArrowLeft`            | Goes back a Level, outside a text field; `ArrowRight` in a right-to-left layout | Level   | `../../ui/src/drill-down-menu/DrillDownMenu.test.tsx` "leaves the arrows to a text field in a Level, and goes back from it with Escape"     |
| `Escape`               | Goes back a Level and stops there; at the root the surrounding popup gets it    | Level   | `../../ui/src/drill-down-menu/DrillDownMenu.test.tsx` "goes back with Escape at depth and closes the Drawer with it only at the root"       |

Keys with a modifier are not handled, nor is any key while an input method composes. `navigationKeys={false}` turns off the arrows, Home and End, and leaves Escape. There is no typeahead.

## Accessibility

| Part    | Sets                                                                              | So that                                                               |
| ------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Root    | a `nav` landmark, named only by the `aria-label` or `aria-labelledby` you give it | the menu is found among the landmarks                                 |
| Level   | `inert` unless it is the one shown                                                | no other level is reached by Tab, by a swipe or by the reading cursor |
| Back    | `aria-label` from `labels.back`, only when it has no text                         | it is never a nameless button                                         |
| Title   | an `h2` with `tabindex="-1"`                                                      | it can take focus when its Level opens, and is read                   |
| List    | a `ul`, named by the Title                                                        | a reader says which level it is and how many rows it has              |
| Link    | `aria-current="page"` while `active`                                              | the current page is announced                                         |
| Trigger | `aria-expanded` and `aria-controls`                                               | it is read as a button that opens something                           |

- Name the Root, without the word "navigation", when the page has more than one navigation landmark.
- Nothing is announced on its own when the level changes: the focus move is what is read. Give every non-root Level a Title.
- The menu is one way to a page, not the only one (WCAG 2.4.5): the site needs another, such as search.
- Development warns about two root Levels or two Levels with one `value`, a Level inside a Level, a value in `path` or on a Trigger that has no Level, a value twice in `path`, and a non-root Level with no Back.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the examples has not been tested by hand.
- The server renders every Level with its links, its position and `inert`. The height is measured in the browser, so style the active Level to be in the flow.

## Focus order

1. Nothing takes focus on mount. In a Drawer, the Drawer moves focus to its first control.
2. Opening a Level moves focus to its Title, without one to its Back, without either to its first control. One that is hidden or disabled is passed over.
3. Going back moves focus to the Trigger that opened the Level left, or as in 2 when it cannot take it.
4. What takes focus is scrolled into view, also in a Drawer or a page around the menu.
5. A `path` your app changes moves focus only when it was in a Level that is no longer shown, to the new Title.
6. While the Level of `path` is empty or not rendered, the Root holds the focus, so Escape goes back; the Level gets it once it has something to focus. Focus your user moved elsewhere in the meantime stays there.
7. A Level keeps its scroll position while it is open, and starts at the top when it is opened again.

## Or something else

| Component                         | Pick it when                                                             |
| --------------------------------- | ------------------------------------------------------------------------ |
| [NavigationMenu](navigation-menu) | the header is wide enough for a row of sections that open panels         |
| [Menu](menu)                      | the rows are actions, not pages                                          |
| [Sidebar](sidebar)                | the links sit in a panel beside the page, with groups that open in place |
| [Cascader](cascader)              | a value is picked from a tree                                            |
| [Accordion](accordion)            | a few groups open and close in place                                     |

## Examples

| Example      | How                                                                                                                                                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`       | Three levels with an "All …" link in each branch, Back named after the level it goes to, and the current page marked.                                                                                                      |
| `drawer`     | Behind a menu button, in a Drawer from the side: `defaultPath` from the route opens at the current page, a followed link changes the route and closes the Drawer, and Escape goes back a level before it closes the panel. |
| `responsive` | One tree, two navigations by the width of the header: a NavigationMenu when it is wide, the menu button and the Drawer when it is narrow. Only one of the two is displayed.                                                |

## Animation

The component slides nothing itself. Stack the Levels on top of each other, leave the active one in the flow, and move the others aside: `data-behind` toward the start, `data-ahead` toward the end. Delay `visibility` only on a Level that leaves. The one that opens has to be visible at once, or it cannot take focus.

```css
.Viewport {
  position: relative;
  overflow: clip;
  height: var(--drill-down-menu-height, auto);
}
.Level {
  position: absolute;
  top: 0;
  inset-inline-start: 0;
  width: 100%;
  translate: 100% 0;
  visibility: hidden;
}
.Level[data-behind] {
  translate: -100% 0;
}
.Level[data-active] {
  position: relative;
  translate: 0 0;
  visibility: visible;
}
@media (prefers-reduced-motion: no-preference) {
  .Viewport {
    transition: height 0.25s ease;
  }
  .Level {
    transition:
      translate 0.25s ease,
      visibility 0s 0.25s;
  }
  .Level[data-active] {
    transition:
      translate 0.25s ease,
      visibility 0s;
  }
}
```

In a right-to-left layout, mirror the two translations with `:dir(rtl)`. `overflow: clip` keeps focus on a Level that is still off screen from scrolling the Viewport sideways. A panel of a fixed height can ignore the variable and let each Level scroll, with `overscroll-behavior: contain`. `data-activation-direction` on the Root says which way the last change went, for an entrance of your own.
