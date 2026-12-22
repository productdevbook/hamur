# LinkCard

## Intro

A card, a list item or a table row whose whole surface follows one link, while its own buttons and links keep working. The Root is the surface and the Link is the one real link in it: a press on plain surface is handed to the Link, so a router's handler and the Link's own click handler run, and Ctrl, Cmd, Shift and Alt act as they do on the link, except that Safari, which downloads a link clicked with Alt, does nothing for Alt on the surface. A middle click on the surface opens the Link's address in a new tab. A press that ends with text selected in the card does not follow, so the text stays selectable and copyable, also inside a shadow root or slotted into the card.

The platform alone is often enough. A card with no controls of its own, whose text nobody needs to select, can be an `<a>` around its content, and a card with controls can stretch its title link over itself with CSS (below): both keep the browser's own menu, status bar and long-press preview, with no script. Use LinkCard when the text on the surface has to stay selectable.

The surface is not a link to the browser. Hovering it shows no address, its right click and long press open the page's menu without "Open in new tab" or "Copy link" (the Link itself has both), and a tab opened by a middle click may take focus. Before hydration, or without script, only the Link works.

A button, a link, a form control, a label, a summary or anything with a tab stop inside the card keeps its own press, also inside a shadow root, and a popup portaled out of the card does not follow. A press that goes down or up on one of them does not follow either, so sliding off a button cancels it. For a region that is not a control, such as a chart, call `preventDefault()` in its click handler, and in its auxclick handler for the middle button. With nested cards the inner one wins. A click handler of your framework on an ancestor of the Root hears one click for a press on the surface, the one on the Link. A click handler on the Root itself hears two in every framework, the press and the click on the Link: to act once for each visit, put it on the Link. A listener added with `addEventListener` on an ancestor can hear two in React, Svelte and Solid, the press and then the click on the Link, because their handlers run after it; in Vue, Angular and Web Components it hears one. A capture listener above the Root sees both everywhere. To count presses there, count the clicks whose target is inside a link. A second Link in one Root warns in development and the first in document order is followed.

## Pattern

A native link with a larger pointer target; the APG has no card pattern

## Keyboard

| Keys               | Does                                                                         | Part | Test                                                                                                                          |
| ------------------ | ---------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------- |
| `Tab`, `Shift+Tab` | Moves to the Link and to each control once, in document order; never to Root | Link | `../../ui/src/link-card/LinkCard.test.tsx` "stops at the Link and each control once, never at the Root, and follows on Enter" |
| `Enter`            | Follows the Link, as on any link                                             | Link | `../../ui/src/link-card/LinkCard.test.tsx` "stops at the Link and each control once, never at the Root, and follows on Enter" |

No keys are added.

## Accessibility

| Part | Sets                                                      | So that                                                                   |
| ---- | --------------------------------------------------------- | ------------------------------------------------------------------------- |
| Root | no role and no tab stop; `data-linked` once it can follow | headings, lists, rows and the controls inside stay what they are          |
| Link | a native `a` with your `href`                             | the keyboard and every screen reader get one real link, named by its text |

- Put the title in a heading and the Link around its words only: the Link's text is its name.
- Give a decorative image `alt=""`, and put a set of cards in a list.
- Put other links after the title in the DOM, so the title is reached first.
- Show a visible focus style on the Link or on the whole card while the Link has keyboard focus, and do not mark the card as clickable by colour alone.

## Focus order

1. Nothing takes focus on mount, and a press on the surface moves no focus before it follows.
2. The Link and each control of the card are tab stops in the order of the document.

## Or something else

| Component               | Pick it when                                                                  |
| ----------------------- | ----------------------------------------------------------------------------- |
| [GridList](grid-list)   | the list is one tab stop with arrow keys, and a row runs an action or selects |
| [DataTable](data-table) | the table sorts and selects, and a press on a row runs an action              |
| [Button](button)        | pressing does something and does not go to an address                         |

## Examples

| Example  | How                                                                                                                                                             |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A list of articles, each with a title link, selectable text, a chart that prevents the press on it, an author link and a Save button.                           |
| `table`  | Invoices whose rows are the Root through `render`, with a Remind button in each row. There is no web component version: a custom element cannot be a table row. |
| `router` | The Link is a router's link: a press on the surface runs its handler, which changes the route, and a modified click is left to the browser.                     |

## Animation

LinkCard has no open or close state to animate and paints nothing. Its one attribute, `data-linked`, is set on the client once the surface can follow, so a pointer cursor never promises a click the server HTML cannot deliver. Hover, press and focus are plain CSS.

```css
.Card[data-linked] {
  cursor: pointer;
}
.Card:has([data-slot='link-card-link']:focus-visible) {
  outline: 2px solid;
}
```

To keep the browser's own menu on the surface, and give up selecting the text the link covers, stretch the Link over the card. Presses then land on the Link and the Root leaves them alone; this also needs no component at all.

```css
.Card {
  position: relative;
}
.Link::after {
  content: '';
  position: absolute;
  inset: 0;
}
.Card button,
.Card a:not(.Link) {
  position: relative;
  z-index: 1;
}
```
