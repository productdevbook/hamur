# Header

## Intro

A header of one row that only stays in place needs no component: `position: sticky` on a `header` and a `scroll-padding-top` of its height on the scroller are enough. If you also need to know when it is stuck, or to stack it with other bars, [Sticky](sticky) does that. Header is for a header of two or more rows that answer scrolling differently: one stays, one scrolls away, one hides while the reader goes down, one gets smaller.

`Header.Root` renders the `header` and `Header.Row` renders a `div`. There are no parts for the brand, the search, the menu or the account: they are your links and the components you already use, such as [NavigationMenu](navigation-menu), [Menu](menu), [SearchField](search-field) and [Drawer](drawer). The component positions nothing and paints nothing. Your CSS pins the Root and moves the Rows by the data attributes and variables it sets. The Root is one [Sticky](sticky) layer at the top, so it stacks with the others and pads the scroll container the same way.

`scrollPolicy` is a Row's answer to scrolling.

| `scrollPolicy`     | The Row                                                       | Your CSS uses                                 |
| ------------------ | ------------------------------------------------------------- | --------------------------------------------- |
| `sticky` (default) | stays                                                         | nothing                                       |
| `static`           | scrolls away with the page; the Rows before the others only   | `--header-static-height` on the Root's `top`  |
| `hide`             | moves out on the way down and comes back on the way up        | `data-shifted` and `--header-row-shift`       |
| `compact`          | stays, with `data-compact` once the page has scrolled past it | `data-compact` and `--header-expanded-height` |

A `hide` Row does not hide while focus is in the header or a popup opened from it is open, a popup in a portal included. A `static` Row stays while the focus or the popup is in that Row or another `static` one. A `compact` Row follows the scroll position alone, so it gets smaller with focus inside it too. A hidden header does not come back at the end of the page, so it does not cover what was just reached. A change of `aria-current="page"` and a hash change bring it back.

`onStuckChange` on the Root, and `onHiddenChange` and `onCompactChange` on a Row, report each change.

## Pattern

The page's banner, a [landmark region](https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/examples/banner.html). Render one, outside `article`, `aside`, `main`, `nav` and `section`. A Row has no role.

## Keyboard

Header takes no focus and has no keys. Tab and Shift+Tab move through its controls in the order of the document, those in a hidden Row included.

## Accessibility

| Part | Sets                                                           | So that                                                            |
| ---- | -------------------------------------------------------------- | ------------------------------------------------------------------ |
| Root | a `header` element                                             | it is found among the landmarks as the banner                      |
| Root | `scroll-padding` on the scroll container, hidden Rows included | a focused control or an anchor target is not left under the header |
| Row  | nothing for assistive technology                               | a hidden Row keeps its place in the Tab order and the tree         |

- A hidden Row is moved out of view and stays usable. It is never `inert`, `hidden` or `aria-hidden`, so a keyboard or screen reader user reaches it without scrolling back up. This differs from the reveal bar of [Sticky](sticky), which repeats content that is elsewhere on the page and is `inert` while hidden.
- Focus is not obscured (WCAG 2.4.11): focus anywhere in the header shows the hidden Rows at once, and focus in a `static` Row that has scrolled away brings the `static` Rows back until it leaves them. A pointer press does not move a Row from under itself.
- Because the padding counts hidden Rows, a jump made while the header is hidden leaves a gap of its height above the target.
- Put a [Skip Nav Link](skip-nav-link) before the header (WCAG 2.4.1).
- In a browser that focuses a button on a click, a click counts as focus: the header stays shown until focus moves.
- A popup of your own, outside these components, holds the header if focus stays in it, if it is a native popover inside the header, or if its trigger in the header carries the attribute a [Popover](popover) trigger has while open.
- At small heights a pinned header takes much of the screen (WCAG 1.4.10). Make the Root static with a height media query; it then sets no states.
- Nothing is announced when a Row hides or gets smaller.
- Row heights are measured, so text that is zoomed or resized needs no setting.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the examples has not been tested by hand, and neither have iOS Safari's collapsing toolbar or an on-screen keyboard.
- The server renders the header, the Rows and `data-scroll-policy`, with everything visible and in place. It has no variables, so until the page hydrates a `static` Row stays with the rest. Where its height is fixed, write it in your CSS; the component's value takes over.

  ```css
  [data-slot='header'] {
    --header-static-height: 28px;
  }
  ```

- The Root renders a `style` element with the nonce of the CSP provider. Where the provider turns style elements off, add the rules of [Sticky](sticky) and these to your stylesheet, in the same document or shadow root:

  ```css
  [data-slot='header']:focus-within:not(:active) [data-scroll-policy][data-shifted] {
    translate: none !important;
    transition: none !important;
  }
  [data-slot='header']:not(:active):has([data-scroll-policy='static']:focus-within) {
    --header-static-height: 0px !important;
  }
  ```

- In the web components, `<hamur-header>` is the banner and the sticky box, and `<hamur-header-row>` is a Row. Give both `display: block`, and do not put a `header` inside. `scroll-policy` is an attribute.

## Focus order

1. Nothing takes focus on mount, and Header never moves it.
2. The controls are reached where they are in the document, Row by Row.
3. Focus entering a hidden Row, or a `static` one that has scrolled away, shows it without scrolling the page.

## Or something else

| Component                              | Pick it when                                                  |
| -------------------------------------- | ------------------------------------------------------------- |
| [Sticky](sticky)                       | one bar stays, or several elements stack at an edge           |
| [Toolbar](toolbar)                     | a row of controls should be one tab stop                      |
| [Sidebar](sidebar)                     | the site's links sit in a side panel                          |
| [Bottom Navigation](bottom-navigation) | a phone-sized screen needs its top-level destinations at hand |

## Examples

| Example   | How                                                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `hero`    | A shop: a `static` row that scrolls away, a row with the search that stays, and the departments in a `hide` row.                     |
| `code`    | A code host: the repository's name and search in a `hide` row above section links that stay and move up into its place.              |
| `compact` | A tall brand row with `compact`: it gets smaller once scrolled past, and the content below does not move.                            |
| `phone`   | A narrow frame with a menu button that opens a Drawer; a container query shows the button or the links. Widen the frame to see both. |
| `small`   | A short view: a height media query makes the header static, so it scrolls away with the content.                                     |

## Animation

Animate `translate` and the size of a compact Row, and only without a reduced motion preference. Put the background on the Rows: the Root keeps its expanded height while a Row is compact. Its `z-index` puts the header over positioned content of the page.

```css
[data-slot='header'] {
  position: sticky;
  top: calc(var(--sticky-offset, 0px) - var(--header-static-height, 0px));
  z-index: 1;
  min-block-size: var(--header-expanded-height, 0px);
  pointer-events: none;
}
[data-slot='header-row'] {
  position: relative;
  pointer-events: auto;
  background: Canvas;
}
[data-slot='header-row']:not([data-scroll-policy='hide']) {
  z-index: 1;
}
[data-slot='header-row'][data-shifted] {
  translate: 0 calc(-1 * var(--header-row-shift));
}
@media (prefers-reduced-motion: no-preference) {
  [data-slot='header-row'] {
    transition: translate 0.3s;
  }
}
```

`translate` is set only under `data-shifted`, because any value of it, even `0px`, holds a `position: fixed` child inside the Row.
