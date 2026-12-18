# BottomNavigation

## Intro

The bar fixed to the bottom of a phone-sized screen that holds an app's top-level destinations, three to five of them. It is a `nav` landmark of a list of links, not a tab list: the page changes when a link is followed, so the Link marked `active` gets `aria-current="page"` and `data-active`, and the app's router, not the component, holds which one it is. A Link is named by its Label and described by its Badge, an Icon is hidden from assistive technology, and every Link stays a tab stop; `navigationKeys` adds the arrow keys, Home and End on top.

The component keeps out of the way through data attributes and one variable that your CSS uses, and paints nothing. `data-collapsed` is set while the bar is collapsed by scrolling, only with `collapseOnScroll` "down" or "up" ("never" by default, `scrollContainer` picks what is followed); it is cleared on a scroll back, at either end of the content, when focus enters the bar, on a press inside it and when the active Link changes. `data-keyboard-open` is set while an on-screen keyboard is open and focus is in a field. The Root writes its height, safe area included, to `--bottom-navigation-height` on the document element, and keeps the expanded height while collapsed so the page does not move.

## Pattern

Navigation landmark of links (APG), with the current page marked by aria-current

## Keyboard

| Keys                            | Does                                                                                   | Part | Test                                                                                                                              |
| ------------------------------- | -------------------------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------- |
| `Tab`, `Shift+Tab`              | Moves through every Link in turn: the bar is never a single tab stop                   | Link | `../../ui/src/bottom-navigation/BottomNavigation.test.tsx` "keeps every Link a tab stop"                                          |
| `ArrowRight`, `ArrowLeft`       | Moves focus to the next or the previous Item's Link, without wrapping                  | Link | `../../ui/src/bottom-navigation/BottomNavigation.test.tsx` "moves focus to the next Link with ArrowRight and back with ArrowLeft" |
| `ArrowLeft`, `ArrowRight`       | Swapped in a right-to-left layout                                                      | Link | `../../ui/src/bottom-navigation/BottomNavigation.test.tsx` "swaps ArrowLeft and ArrowRight in a right-to-left layout"             |
| `Home`, `End`                   | Moves focus to the first or the last Item's Link                                       | Link | `../../ui/src/bottom-navigation/BottomNavigation.test.tsx` "moves focus to the first Link with Home and to the last with End"     |
| `ArrowLeft`, `ArrowRight`       | Reaches a trigger in an Item that holds no Link, such as a More button, and comes back | Item | `../../ui/src/bottom-navigation/BottomNavigation.test.tsx` "reaches a trigger in an Item without a Link, and comes back"          |
| `ArrowUp`, `ArrowDown`, `Space` | Left to the page, which scrolls                                                        | Link | `../../ui/src/bottom-navigation/BottomNavigation.test.tsx` "leaves %s to the page"                                                |

`Enter` follows the link, as on any link. Keys with a modifier are not handled.

## Accessibility

| Part  | Sets                                                                                            | So that                                                                              |
| ----- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Root  | a `nav` landmark, named only by the `aria-label` or `aria-labelledby` you give it               | the bar is found among the landmarks; there is no default name to clash with another |
| List  | a `ul`                                                                                          | a reader says how many destinations there are                                        |
| Item  | an `li`, with `data-active` on the current destination                                          | each destination is one list item                                                    |
| Link  | `aria-current="page"` while `active`, `aria-labelledby` its Label, `aria-describedby` its Badge | the current page is announced, and a Link keeps its name when CSS hides the labels   |
| Icon  | `aria-hidden="true"`                                                                            | the glyph is not read                                                                |
| Label | the `id` its Link names itself from                                                             | the name stays when the label is hidden or faded by CSS                              |
| Badge | the `id` its Link is described by; no role and no live region                                   | the count is read after the name when the Link is reached                            |

- Name the Root when the page has another navigation landmark, with the same name as a Sidebar that holds the same links. An icon-only Link takes an `aria-label` of its own; development warns about a Link with no name, a Link that renders an `a` without `href`, more than one active Link, more than five Items (a More or search trigger included) and a second bar in the document.
- The collapsed look shrinks, fades or moves items. It never uses `display: none`, `visibility: hidden`, `inert` or `aria-hidden` on them, so every Link stays reachable by Tab, by a reader's swipe and by the landmark list, and focusing any of them expands the bar.
- A Badge that changes is not announced. When the change is the result of the user's own action, call the live announcer.
- Contrast on a translucent bar: the bar's labels need 4.5:1 (3:1 from 24px, or 18.5px bold) and its icons, active indicator and focus ring 3:1 against the darkest and the lightest content that can scroll under the bar, as seen through the bar's background. A translucent background must be opaque, dimmed or blurred enough to keep those ratios over any content; test it with the page's brightest and darkest images under the bar. Under `prefers-reduced-transparency: reduce`, `prefers-contrast: more`, or without `backdrop-filter`, switch to an opaque background. Safari does not report Reduce Transparency, so the default has to pass on its own.
- Safari paints the colour of a fixed element's background under its own bottom bar: give the bar a real background colour, expanded and collapsed.
- With the largest text size the bar grows, the page's padding follows the variable, and every Link keeps its name.

## Focus order

1. Nothing takes focus on mount. The component moves focus only on the keys above; after a route change, focus is the router's.
2. Every Link is a tab stop, in the order of the document.
3. Focus entering the bar, or a press inside it, expands a collapsed bar at once; the press is not cancelled, so the Link's own activation goes on.
4. An accessory placed after the nav is reached after the last Link.

## Or something else

| Component                         | Pick it when                                               |
| --------------------------------- | ---------------------------------------------------------- |
| [Sidebar](sidebar)                | the same links sit in a side panel on wide screens         |
| [NavigationMenu](navigation-menu) | the site's navigation runs across the top and opens panels |
| [Tabs](tabs)                      | the views switch in place and the page does not change     |

## Examples

| Example    | How                                                                                                                                                                                                                                 |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`     | A phone frame with four destinations, their labels and a badge on one; the safe-area padding; a page that pads and scroll-pads by the bar's height; `collapseOnScroll` "down"; an accessory after the nav; and the fallbacks below. |
| `router`   | Links that drive a small in-memory router: each click or `Enter` is prevented, sets the route, and moves `active` with the page heading and address, while the `href`s stay real.                                                   |
| `more`     | Four Links and a More button in the fifth Item that opens a Menu above the bar with the other destinations; the arrow keys reach the button and focus returns to it.                                                                |
| `floating` | A rounded bar inside a 12px gap from the sides and the bottom, icons only when `data-collapsed`, with the page padding the published height plus the same gap.                                                                      |
| `chat`     | `collapseOnScroll="up"` on a column-reverse message list that starts at its end, with a message input: a scroll up collapses the bar and an open keyboard sets `data-keyboard-open` and hides it.                                   |

## Animation

BottomNavigation has no open or close state to animate. What it sets are data attributes and one variable, and the look is yours. Put `viewport-fit=cover` in the viewport meta, then hold the safe area in the pattern Chrome recommends for a fixed bottom bar: the padding is the largest bottom inset, and `bottom` pulls the bar down by what the largest inset has over the current one, so the bar's height does not change while Chrome's gesture bar slides away (a padding of `safe-area-inset-bottom` would keep that bar on screen). The 36px fallback is the largest bottom inset of Safari. The page pads and scroll-pads by the variable, whose fallback is the bar's CSS height for the server render; a floating bar adds its gap from the edge in the same `calc()`.

```css
.Root {
  position: fixed;
  inset-inline: 0;
  bottom: calc(env(safe-area-inset-bottom, 0px) - env(safe-area-max-inset-bottom, 36px));
  padding-bottom: env(safe-area-max-inset-bottom, 36px);
  background: var(--surface);
}
body {
  padding-bottom: var(
    --bottom-navigation-height,
    calc(4rem + env(safe-area-max-inset-bottom, 36px))
  );
  scroll-padding-bottom: var(
    --bottom-navigation-height,
    calc(4rem + env(safe-area-max-inset-bottom, 36px))
  );
}
```

Collapsing is a shrink, a fade or a slide, never a removal. Turn the transition off under `prefers-reduced-motion`, and hide the bar while the keyboard is open.

```css
.Root[data-collapsed] .Link {
  min-height: 3rem;
}
.Root[data-collapsed] .Label {
  opacity: 0;
  height: 0;
}
.Root[data-keyboard-open] {
  display: none;
}
@media (prefers-reduced-motion: no-preference) {
  .Link,
  .Label {
    transition:
      min-height 0.2s,
      height 0.2s,
      opacity 0.15s;
  }
}
```

A glass bar is an enhancement over an opaque one, kept mostly opaque so the contrast above holds, and the opaque background returns where the user or the browser asks for it.

```css
@supports (backdrop-filter: blur(1px)) {
  .Root {
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    backdrop-filter: blur(20px) saturate(1.4);
  }
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
  .Root {
    background: var(--surface);
    backdrop-filter: none;
  }
}
```

A bottom accessory, such as a player, is your own element after the nav, not a part: it is not navigation, so it stays out of the landmark. Place it above the bar, give the page room for it with your own variable, and switch it to its compact layout from the bar's `data-collapsed`. Name it when it is more than a control or two.

```css
.Accessory {
  position: fixed;
  bottom: calc(
    var(--bottom-navigation-height) + env(safe-area-inset-bottom, 0px) -
      env(safe-area-max-inset-bottom, 36px)
  );
}
.Root[data-collapsed] ~ .Accessory {
  /* the compact, inline layout */
}
body {
  padding-bottom: calc(var(--bottom-navigation-height) + var(--bottom-accessory-height, 0px));
}
```

In a short landscape viewport the bar and the accessory are static, in the flow after the page. Keep this block last, so it wins over the rules above.

```css
@media (orientation: landscape) and (max-height: 480px) {
  .Root,
  .Accessory {
    position: static;
  }
  .Root {
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }
  body {
    padding-bottom: 0;
    scroll-padding-bottom: 0;
  }
}
```
