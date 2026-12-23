# SectionNav

## Intro

The row of links for the sections of one thing, such as a repository's Code, Issues and Pull requests or an account's Profile and Billing. It is a `nav` landmark of a list of links, not a tab list: each section has its own address, so the Link marked `active` gets `aria-current="page"` and `data-active`, and your router, not the component, holds which one it is. On a page below a section, give the Link `aria-current="location"` and keep `active`.

If all you need is the links and the current one marked, the platform is enough: a `nav` with a name, a `ul`, an `a` in each `li`, `aria-current="page"` on the current one and a border under `[aria-current]`. No script is needed. SectionNav is for a bar that moves to the current Link, a row that scrolls and keeps that Link in view, and arrow keys along the row.

The `Indicator` is a bar you paint. It is placed by the `--active-link-*` variables, the last child of a `List` that has a `position`. A row that does not fit has two answers, and they are not combined: put `overflow-x: auto` on the `List` and it scrolls, or compose it with [OverflowList](overflow-list) and [Popover](popover) and the Links that do not fit move into a popup. In that composition two parts are called Indicator: OverflowList's holds the More button, and SectionNav's is the bar.

Set `renderBeforeHydration` on the Indicator to place it, and to scroll the List to the current Link, from the server HTML before the page hydrates. The web components have no such script: their Indicator is placed once they are defined.

## Pattern

Navigation [landmark](https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/) of links, with the current one marked by `aria-current`. It is not the [Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) pattern.

## Keyboard

| Keys                            | Does                                                                                      | Part | Test                                                                                                                                    |
| ------------------------------- | ----------------------------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `Tab`, `Shift+Tab`              | Moves through every Link in turn: the row is never a single tab stop                      | Link | `../../ui/src/section-nav/SectionNav.test.tsx` "keeps every Link a tab stop, in DOM order before the trigger"                           |
| `ArrowRight`, `ArrowLeft`       | Moves focus to the next or the previous Link without following it                         | Link | `../../ui/src/section-nav/SectionNav.test.tsx` "moves focus to the next Link with ArrowRight and back with ArrowLeft, without clicking" |
| `ArrowRight`, `ArrowLeft`       | Stops at the last and the first Link                                                      | Link | `../../ui/src/section-nav/SectionNav.test.tsx` "does not wrap past the last or the first Link"                                          |
| `ArrowLeft`, `ArrowRight`       | Swapped in a right-to-left layout                                                         | Link | `../../ui/src/section-nav/SectionNav.test.tsx` "swaps ArrowLeft and ArrowRight, and keeps Home and End, right to left"                  |
| `Home`, `End`                   | Moves focus to the first or the last Link                                                 | Link | `../../ui/src/section-nav/SectionNav.test.tsx` "moves focus to the first Link with Home and to the last with End"                       |
| `ArrowLeft`, `ArrowRight`       | Reaches a button in an entry of the List that holds no Link, such as More, and comes back | List | `../../ui/src/section-nav/SectionNav.test.tsx` "reaches the trigger of an entry without a Link, and comes back"                         |
| `ArrowUp`, `ArrowDown`, `Space` | Left to the page, which scrolls                                                           | Link | `../../ui/src/section-nav/SectionNav.test.tsx` "leaves %s to the page"                                                                  |

`Enter` follows the link, as on any link. Keys with a modifier are not handled. `navigationKeys={false}` leaves every key to the page.

## Accessibility

| Part      | Sets                                                                              | So that                                                                        |
| --------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Root      | a `nav` landmark, named only by the `aria-label` or `aria-labelledby` you give it | the row is found among the landmarks and told apart from the site's navigation |
| List      | a `ul`                                                                            | a screen reader says how many sections there are                               |
| Item      | an `li`, with `data-active` on the current section                                | each section is one list item                                                  |
| Link      | `aria-current="page"`, or the value you give, and `data-active`                   | the current section is announced                                               |
| Indicator | `role="presentation"` and `aria-hidden="true"`                                    | the bar is not read and not counted as a list item                             |

- Name the Root, without the word "navigation". Development warns about a Root with no name, two active Links, a Link that renders an `a` without `href` and a Link with no name.
- A counter inside a Link is part of its name. Add visually hidden words where a bare number is not clear, such as "12 open". A changing counter is not announced; call the live announcer when the change comes from the user's own action.
- Current must not be colour alone (WCAG 1.4.1): keep the bar, or a weight or shape. The bar and the focus ring need 3:1 (WCAG 1.4.11). Draw the focus ring inside the Link, so a List that clips does not cut it.
- A page must not scroll sideways at 320px (WCAG 1.4.10). Scroll the List or move Links behind More; do not let the row widen the page.
- In the More composition, pin the current section so it is never hidden in the closed popup.
- Without scripting, and before it is measured, the Indicator is `hidden`: underline the current Link while it is, so the mark is there in the server HTML.

  ```css
  .List:has(.Indicator[hidden]) [aria-current] {
    box-shadow: inset 0 -2px currentcolor;
  }
  ```

- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the examples has not been tested by hand.

## Focus order

1. Nothing takes focus on mount, and scrolling to the current Link never scrolls the page. After a route change, focus is the router's.
2. Every Link is a tab stop, in the order of the document, and the More button where you put it, after the Links.
3. With OverflowList, focus on a Link that is about to move behind More goes to the More button.

## Or something else

| Component                             | Pick it when                                                        |
| ------------------------------------- | ------------------------------------------------------------------- |
| [Tabs](tabs)                          | the views switch in place and the address does not change           |
| [NavigationMenu](navigation-menu)     | the site's navigation opens panels of links                         |
| [BottomNavigation](bottom-navigation) | a phone-sized screen needs its top-level destinations at the bottom |
| [Sidebar](sidebar)                    | the sections sit in a vertical list at the side                     |
| [OverflowList](overflow-list)         | a row of anything should hide what does not fit                     |

## Examples

| Example  | How                                                                                                                                                       |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A repository's sections with counters: following a Link moves `active`, and the bar slides to it. `renderBeforeHydration` places it from the server HTML. |
| `more`   | Eight sections in a frame you can resize: what does not fit moves into a Popover behind More, and the current section stays in the row.                   |
| `scroll` | A narrow row that scrolls sideways, starts with the current section in view and fades the sides that have more.                                           |

## Animation

Move the bar with a transition on `left` and `width`, only without a reduced motion preference, and suspend it under `data-resizing`, which is set while a resize or a changed label moves the bar. Position the Indicator absolutely, so it takes no room and scrolls with the Links.

```css
.List {
  position: relative;
  display: flex;
}
.Indicator {
  position: absolute;
  bottom: 0;
  left: var(--active-link-left);
  width: var(--active-link-width);
  height: 2px;
  background: currentcolor;
}
@media (prefers-reduced-motion: no-preference) {
  .Indicator {
    transition:
      left 0.2s,
      width 0.2s;
  }
  .Indicator[data-resizing] {
    transition: none;
  }
}
```

The bar does not slide across a full page load. A cross-document view transition can draw that in CSS alone: give the current Link's bar a `view-transition-name` and turn on `@view-transition`. Where only a static mark is needed, CSS anchor positioning can also place a bar under `[aria-current]` with no script, in the browsers that support it.

For fades on a row that scrolls, use `data-overflow-x-start` and `data-overflow-x-end` on the List, and give it `scroll-padding-inline` of the fade's width, so a focused Link is not left under one.

```css
.List {
  overflow-x: auto;
  scroll-padding-inline: 2rem;
}
.List[data-overflow-x-end] {
  mask-image: linear-gradient(to right, black calc(100% - 2rem), transparent);
}
```
