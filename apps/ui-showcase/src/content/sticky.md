# Sticky

## Intro

One header of a known height needs no component: `position: sticky` on it and a `scroll-padding-top` of its height on the scroller are enough. Sticky is for what CSS cannot say: whether an element is stuck, how much several stacked layers cover, that measured height as a variable and as scroll padding, and a bar that stays away until something has been scrolled past.

It is one part, a `div`, and `render` makes it a `header`, a `nav`, an `aside` or a link. It never positions anything: your CSS pins it with `position: sticky` or `fixed`, and it finds the other layers of the same scroll container by itself, with no provider and no placeholder element. `side` says which edge it holds, and layers stack in the order of the document, bottom layers from the last one up.

Each layer gets `--sticky-offset`, what the earlier layers of its side cover, for its own `top` or `bottom`, and `--sticky-available-height`, what the other layers leave. The scroll container, the document element for the page, gets `--sticky-offset-top` and `--sticky-offset-bottom`, covered now, and `--sticky-scroll-padding-top` and `--sticky-scroll-padding-bottom`, the padding in all, hidden layers included. `stack={false}` keeps a layer out of those sums, for a side column or a floating button. A layer your CSS makes static covers nothing.

`data-stuck` is present while the element is shifted from its place to hold its edge, so a header at the top of an unscrolled page does not have it, and a `fixed` element never does; `onStuckChange` reports each change. With `revealTarget`, an element or a function that returns one, it is hidden (`data-hidden`, `inert`) until that target has been scrolled past, and `onRevealedChange` reports it; `null` means there is no target yet. `data-overflowing` is set when the element is taller than the space left, and is taken back only once the scroll container is taller or wider, or the other layers leave more, so CSS that unpins or shrinks it cannot make it flicker.

## Pattern

No pattern of its own and no role: the element you render carries them, as [landmark regions](https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/) describes for a header and a navigation; the padding is WCAG technique [C43](https://www.w3.org/WAI/WCAG22/Techniques/css/C43)

## Keyboard

Sticky takes no focus and has no keys.

## Accessibility

| Part   | Sets                                                                 | So that                                                             |
| ------ | -------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Sticky | `scroll-padding` on the scroll container, for the stacked layers     | a focused control or an anchor target is not left under a layer     |
| Sticky | no padding while one of its layers or a popup holds focus            | focusing or typing in a field of a header does not move the page    |
| Sticky | `inert` while `revealTarget` keeps it hidden                         | a hidden copy of a control is out of the Tab order and the tree     |

- Focus is not obscured (WCAG 2.4.11) while `scrollPadding` is on. A larger `scroll-padding` of your own stays, and is put back on unmount. `scrollPadding={false}` on any layer of a container leaves the padding to you.
- While a layer or a popup in a portal holds focus, the scroll container has no padding, yours included. A click on a link or a button there brings it back, so a jump lands below the layers.
- A reveal bar stays shown while focus is inside it. Put it in the document where its place in the Tab order makes sense, normally after the main content, and name a duplicated action as the original.
- Nothing is announced when an element sticks or a bar appears.
- At small heights a pinned header takes much of the screen (WCAG 1.4.10). Make it static with a height media query, or by `data-overflowing`.
- Hide with `visibility: hidden`, or move the bar out with a transition; `data-hidden` paints nothing by itself.
- The server renders `data-side`, and `data-hidden` and `inert` for a reveal bar: no variable and no padding until the page hydrates. Give a second layer a fallback, `var(--sticky-offset, 3rem)`, and a page that must land on a hash before that writes its own `scroll-padding-top`. Without JavaScript a reveal bar stays hidden, except in the web components.
- In the web components, `<hamur-sticky>` is the layer: give it `display: block`, and write a `header`, a link or a button inside it. `revealTarget` is a property, so the server's HTML has neither `data-hidden` nor `inert`: a reveal bar shows until your script sets it, and without JavaScript it stays shown. `stuckchange` and `revealedchange` are events, with the value in `event.detail.value`.
- The rule that drops the padding is a `style` element with the nonce of the CSP provider. Where the provider turns style elements off, put it in your stylesheet, in the same document or shadow root as the scroll container:

  ```css
  [data-sticky-scroller] {
    --sticky-focus-scroll-padding: initial;
  }
  [data-sticky-scroller='0']:has([data-sticky-layer='0']:focus-within),
  [data-sticky-scroller='1']:has([data-sticky-layer='1']:focus-within),
  [data-sticky-scroller='2']:has([data-sticky-layer='2']:focus-within),
  [data-sticky-scroller='3']:has([data-sticky-layer='3']:focus-within),
  [data-sticky-scroller]:not([data-sticky-scroller='']):has([data-base-ui-portal]:focus-within) {
    --sticky-focus-scroll-padding: 0px;
  }
  ```

- Back to top is a link, not a part of its own: Sticky with `side="bottom"`, `stack={false}` and a `revealTarget` at the top of the page, whose height is the threshold. The link points at the start of the content, a `main` with `tabindex="-1"` and the id a Skip Nav Link uses, so the next Tab goes into the content. Under a hash router or a `<base href>`, render a button and move by script:

  ```js
  main.focus({ preventScroll: true })
  window.scrollTo({ top: 0 })
  ```

- Screen readers: how VoiceOver, NVDA and JAWS read the examples has not been tested by hand.

## Focus order

1. Nothing takes focus on mount, and Sticky never moves it.
2. The layers are reached where they are in the document.
3. A hidden reveal bar is skipped; once shown it is reached in its place.

## Or something else

| Component                              | Pick it when                                                    |
| -------------------------------------- | --------------------------------------------------------------- |
| [Bottom Navigation](bottom-navigation) | a phone-sized screen needs its top-level destinations at hand   |
| [Skip Nav Link](skip-nav-link)         | a keyboard user should get past the header to the main content  |

## Examples

| Example              | How                                                                                                                                     |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`               | A header in a scrolling frame that takes a shadow while `data-stuck` is set, with links that jump below it.                              |
| `stacked`            | A banner and a header: the header sits under the banner by `--sticky-offset`, and the frame is padded by both.                           |
| `sidebar`            | A side column with `stack={false}` under a header, its height `--sticky-available-height`, scrolling by itself.                          |
| `reveal`             | An add to cart bar at the bottom with a `revealTarget`: it shows once the first button has been scrolled past.                           |
| `small`              | A short frame: a header made static by a height media query, and a notice that unpins itself through `data-overflowing`.                 |
| `back-to-top`        | A link that shows once the start of the frame has been scrolled past and leads back to its heading.                                     |
| `back-to-top-button` | The same as a button that focuses the heading and scrolls the frame by script, for an app whose router owns the fragment.              |

## Animation

Sticky has nothing to animate by itself. Pin with your CSS, and add a transition to what `data-stuck` and `data-hidden` change.

```css
.Sticky {
  position: sticky;
  top: var(--sticky-offset, 0px);
}
.Sticky[data-side='bottom'] {
  top: auto;
  bottom: var(--sticky-offset, 0px);
}
.Sticky[data-stuck] {
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.15);
}
.Cart[data-hidden] {
  visibility: hidden;
  translate: 0 100%;
}
@media (prefers-reduced-motion: no-preference) {
  .Cart {
    transition:
      translate 0.2s,
      visibility 0.2s;
  }
}
```

For a whole page, back to top is fixed above any bar at the bottom, and its sentinel sits at the start of a positioned wrapper. The padding keeps the control off the last content.

```css
.TopSentinel {
  position: absolute;
  top: 0;
  width: 1px;
  height: 200vh;
  max-height: 100%;
  pointer-events: none;
}
.BackToTop {
  position: fixed;
  inset-inline-end: calc(1rem + env(safe-area-inset-right));
  bottom: calc(
    1rem +
      max(env(safe-area-inset-bottom), var(--sticky-offset-bottom, 0px), var(--bottom-navigation-height, 0px))
  );
}
.BackToTop[data-hidden] {
  visibility: hidden;
}
footer {
  padding-bottom: 4rem;
}
html {
  scroll-padding-bottom: 4rem;
}
@media (prefers-reduced-motion: no-preference) {
  html {
    scroll-behavior: smooth;
  }
}
```

A browser that has scroll state queries can style a child of a stuck element with `@container scroll-state(stuck: top)`; `data-stuck` works in every browser.
