# SkipNavLink

## Intro

A link that stays out of sight until the keyboard reaches it, and moves the focus past the navigation to the main content when it is activated. `SkipNavLink` renders one `a` with `href="#main-content"`. It is the first focusable element in the page, so the first Tab shows it, Enter takes a keyboard user past the header and the menus, and the next Tab starts at the first control of the content.

The part has no target part. The target is your own element with an id, normally `<main id="main-content">` whose first content is its `h1`; `targetId` names another id (default `main-content`). The link's text is yours, "Skip to main content", and it is the link's name.

While it is not revealed the part writes the style of [Visually Hidden](visually-hidden), so the link is clipped to one pixel, out of the layout, and still in the tab order. It is revealed while it has focus, and while a pointer is pressed on it, and then writes none of those declarations and sets data-revealed. How it looks revealed is your CSS: position, stacking, colours and the focus indicator, on [data-revealed] rather than on `:focus`, which Safari drops when the pointer goes down.

On a click without a modifier that your own handler did not prevent, the part looks the target up by id, focuses it, scrolls it to the start of the view and prevents the default. The URL, the history and `:target` do not change. Its `tabindex="-1"` is added when the target needs one to take focus and removed when the target loses it, and the target's focus ring is not painted. When the target is missing, or cannot take focus, nothing is prevented: the browser follows the link natively, and in development one warning names the id.

## Pattern

[G1: Adding a link at the top of each page that goes directly to the main content area](https://www.w3.org/WAI/WCAG22/Techniques/general/G1), WCAG 2.4.1 Bypass Blocks; the link is a plain [link](https://www.w3.org/WAI/ARIA/apg/patterns/link/)

## Keyboard

| Keys    | Does                                                                      | Part        | Test                                                                                                                          |
| ------- | ------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `Tab`   | Reaches the link as the first stop of the page and reveals it             | SkipNavLink | `../behavior-tests/src/skip-nav-link/SkipNavLink.test.tsx` "is revealed when it receives focus from the Tab key"              |
| `Enter` | Moves the focus to the target, scrolls it to the start and leaves the URL | SkipNavLink | `../behavior-tests/src/skip-nav-link/SkipNavLink.test.tsx` "focuses the target on Enter and leaves the URL and history alone" |

Safari on macOS skips links by default: with "Press Tab to highlight each item on a webpage" off, Tab reaches only form controls and Option-Tab reaches the link. That is the browser's setting, not the page's.

## Accessibility

| Part        | Sets                                                                                       | So that                                                                         |
| ----------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| SkipNavLink | `href`, the hidden style until revealed, data-revealed while revealed; no role and no ARIA | the link is a link in the tab order that a keyboard user sees when it has focus |

- Put it first in `body`, before the header and its navigation (G1). Several links, such as "Skip to search", are each their own `SkipNavLink` with their own `targetId`; one is enough for most pages.
- The target is the page's own `<main id="main-content">`, and its first content is its `h1`. The part never wraps or marks it; a target that needs a `tabindex` to take focus gets `tabindex="-1"` while it has focus, and a `tabindex` you wrote stays.
- A revealed link needs a focus indicator that meets WCAG 2.4.7 and 2.4.13, and a `z-index` above a sticky header (2.4.11). The first example gives the link `position: absolute`, a few pixels from the corner, a background and an outline.
- Under a sticky header, give the target a `scroll-margin-top` of the header's height (`scroll-margin-block-start`), or give the scrolling root a `scroll-padding-top` (WCAG C43). The browser applies it to the part's scroll and to the native fallback alike. The second example does this.
- Under a router, the part does not touch the URL or the history, so a hash router (React Router's HashRouter, Vue Router's createWebHashHistory, Angular's useHash) and a `<base href>` (the Angular CLI default) do not turn `#main-content` into another page. The click is already prevented when a router's own link handler sees it. Where the target is missing and the browser follows the link, a hash router or a `<base href>` can take the page elsewhere, so give the main content its id.
- Without JavaScript the link is followed by the browser, but nothing reveals it on focus. A page that must work without JavaScript uses a plain `a` and a stylesheet instead of the part:

  ```html
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <main id="main-content" tabindex="-1">…</main>
  ```

  ```css
  .skip-link:not(:focus):not(:active) {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    border: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .skip-link:focus,
  .skip-link:active {
    position: fixed;
    inset-block-start: 8px;
    inset-inline-start: 8px;
    z-index: 100;
  }
  ```

  The same declarations are visuallyHiddenCssText, which the Visually Hidden page exports next to visuallyHiddenStyle. The `main` needs `tabindex="-1"` here, so the browser's fragment navigation can move the focus into it and not only the starting point of the next Tab.

- Under a Content Security Policy that blocks `style` attributes the hidden style is dropped and the link is always visible, which meets G1 as well; the activation is unchanged.
- Keep it a link. Give `render` another element that is an `a` with an `href`, never a `button`.
- Screen readers: how VoiceOver, NVDA and JAWS read the examples has not been tested by hand.

## Focus order

1. The link is the first stop; it is the first focusable element in `body`.
2. After Enter, the target holds the focus, and the next Tab goes to the first control inside it, not to the header again.
3. A focusable control inside the target keeps its own focus ring; only a target made focusable for the jump hides it.

## Or something else

| Component                          | Pick it when                                                            |
| ---------------------------------- | ----------------------------------------------------------------------- |
| [Visually Hidden](visually-hidden) | the words should never show, and the element is not meant to take focus |
| [Breadcrumb](breadcrumb)           | the links show a trail and are always visible                           |
| [Sticky](sticky)                   | the reader is far down the page and wants to get back: Back to top      |

## Examples

| Example  | How                                                                                                                                           |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A skip link before a mock header and its navigation; Tab shows it, Enter focuses the content region by its own id, set with `targetId`.       |
| `sticky` | The same link in a scrolling frame with a sticky header; `scroll-margin-top` on the target keeps its heading below the header after the jump. |

## Animation

```css
.SkipNavLink[data-revealed] {
  position: fixed;
  inset-block-start: 8px;
  inset-inline-start: 8px;
}
```

The part reveals the link at once, with no transition, so a keyboard user sees it on the first Tab.
