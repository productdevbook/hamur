# TableOfContents

## Intro

The "On this page" list: links to the sections of a page, with the one the reader is in marked. Often the platform is enough. A `nav` with a list of `<a href="#section">` links already scrolls to the section, updates the address, the history and `:target`, and moves the focus starting point there, and `scroll-padding-top` keeps the heading out from under a sticky header. In browsers with CSS scroll markers, `scroll-target-group: auto` on the `nav` and `a:target-current` also style the current link, with no script. Check the support before you rely on it, and note that CSS sets no `aria-current` attribute and reports no change.

Use TableOfContents when you need the current link in every browser, `aria-current` on it, a change event (to name the section in a compact trigger or to write the address), or a focus stop on a target that cannot take focus by itself.

The component never prevents a click and never scrolls the page. You render the links, so the server renders the whole list; there is no list of items to pass and no scan for headings. A Link's `href` is `#` and the `id` of a section, or a URL with that fragment, which counts while it is the current page. A List inside an Item holds the sections below it.

`value` is the `id` of the current section, or `null`. `defaultValue` is what the server marks. After a press on a Link, a `hashchange`, a `popstate` or a load with a fragment, that section stays current until the reader scrolls. Otherwise it follows the scroll position, read with the scroller's `scroll-padding-top` and each target's `scroll-margin-top`, by the rule CSS scroll markers describe; a short section at the end still becomes current in its turn. Where a browser's own `:target-current` picks differently from that rule, the component follows the rule.

`onValueChange` reports each change with a reason: `initial`, `scroll`, `link-press` or `hash-change`. `cancel()` keeps the old value.

## Pattern

A [navigation landmark](https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/) holding a list of links, with [`aria-current="location"`](https://www.w3.org/TR/wai-aria-1.2/#aria-current) on the current one

## Keyboard

The links are ordinary links: `Tab` and `Shift+Tab` move between them and `Enter` follows one, as the browser does. The component adds no key and no roving focus.

## Accessibility

| Part | Sets                                                                                          | So that                                            |
| ---- | --------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Root | a `nav` named "On this page" (`labels.root`), or by your `aria-label` or `aria-labelledby` | it is told apart from the site's other navigation  |
| Item | `data-active` on the current section's Item                                                   | your CSS can mark the branch                       |
| Link | `aria-current="location"` and `data-active` on the current Link                               | one link is announced as the current location      |

- Do not mark the current link by color alone (WCAG 1.4.1): add a bar, a weight or an underline.
- A focused heading or link must not be hidden under a sticky layer (WCAG 2.4.11): set `scroll-padding-top` on the scroller, or let [Sticky](sticky) or [Header](header) write it.
- With `focusTarget` (on by default), a plain click on a Link gives a target that cannot take focus `tabindex="-1"` until it loses focus, so the next Tab goes on from the section. Show a focus style on it.
- Turn smooth scrolling on only under `prefers-reduced-motion: no-preference`.
- Nothing is announced while the reader scrolls.
- The server marks `defaultValue` only: a server never sees the fragment.
- Screen readers: how VoiceOver, NVDA and JAWS read the examples has not been tested by hand.

## Focus order

1. Nothing takes focus on mount, and focus never follows the scroll.
2. Every Link is a tab stop, in the order of the document.
3. After a Link is followed, the browser puts focus, or the point Tab goes on from, at the section.

## Or something else

| Component                      | Pick it when                                                  |
| ------------------------------ | ------------------------------------------------------------- |
| [Sidebar](sidebar)             | the links lead to other pages                                 |
| [Tabs](tabs)                   | one view shows at a time                                      |
| [Skip Nav Link](skip-nav-link) | a keyboard user should get past the header to the main content |

## Examples

| Example    | How                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `hero`     | A nested list beside the sections, under a sticky header: [Sticky](sticky) writes the scroll padding and holds the list.                    |
| `scroller` | The sections scroll in their own box, padded by its own CSS, and the list scrolls itself to keep the current link in view.                 |
| `compact`  | The list in a [Collapsible](collapsible) kept mounted, so its links are followed while it is closed, and the trigger names the value. |
| `hash`     | `onValueChange` writes the fragment with `history.replaceState` for the reason `scroll`, after the scroll pauses.                           |

## Animation

There is nothing to animate by itself. Smooth scrolling is the page's CSS, and the look of the current link is yours.

```css
@media (prefers-reduced-motion: no-preference) {
  html {
    scroll-behavior: smooth;
  }
}
html {
  scroll-padding-top: 4rem;
}
.Contents {
  max-height: var(--sticky-available-height, 100vh);
  overflow: auto;
}
.Link[data-active] {
  border-inline-start-color: currentColor;
  font-weight: 600;
}
```

The Root keeps the current Link in view only when it scrolls itself, with `overflow-y` `auto` or `scroll`.

Writing the address while the reader scrolls is not built in: it changes history, does not update `:target`, and browsers limit how often a page may do it. Where you want it, wait for a pause, as the `hash` example does.
