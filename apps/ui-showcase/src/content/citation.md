# Citation

## Intro

Numbered markers in running text that point at sources: a marker that opens the source or sources in a popup, a source list below the text, links from the popup to the list and from the list back to the text, and a footnote marker that is a plain link. It fits answers that cite what they were written from, and documents with notes.

You may not need it. When a note only has to be read and returned from, HTML is enough: a link in superscript to an item of an ordered list, and a link back, work with no script.

```html
<p>A claim.<sup><a href="#note-1" id="ref-1">1</a></sup></p>
<ol>
  <li id="note-1">The note. <a href="#ref-1">Back to text</a></li>
</ol>
```

Citation is for what that markup does not give you: numbers, names, ids and back links that follow one list of sources, a popup shared by every marker with a pager for several sources, and focus that moves with the links.

`sources` is the list, `{ id, title }` each, and its order is the numbering. Add new sources at the end, so no number changes while text streams. A document that numbers by first appearance orders its list with `orderSources(sources, references)` of `@hamur/ui-core` before it renders. The component parses no text and no URL, and fetches nothing: the app or its renderer places the markers, and titles, addresses and excerpts are your own children.

There are two markers. `Trigger` is a button that opens the popup, built on [Popover](popover): it takes one id or a list, and its text is their numbers, with a run of three or more as "1–3". `NoteRef` is a link to the entry of one source: it needs no script and opens nothing. A marker whose id is not in `sources` shows "?" (a `Trigger`) or has no `href` (a `NoteRef`), warns once in development, and starts working when the source arrives.

A mouse resting on a `Trigger` opens the popup after 300 ms without moving focus (`openOnHover`, `delay`, `closeDelay`). A press, `Enter` or `Space` opens it with focus on the popup. Focus alone never opens it. While the popup is open, another marker takes it over the same way: a press or a key moves focus to the popup, a hover does not. The popup is not modal. `actionsRef` receives `close` and `unmount`, for a popup kept mounted with `details.preventUnmountOnClose()`.

Inside the popup, a `Page` per source is written once; only the pages of the open marker render, one at a time. `Previous` and `Next` render when the marker has more than one source and do not wrap. `Status` is empty until the first page change, then says "2 of 3". `Popup`'s state has `index` and `count` for a readout of your own.

`ListLink` closes the popup, focuses the entry and scrolls it into view. `BackLink` returns to the marker last used, else the first. With `reference={n}` it goes to the nth marker that cites the source, is lettered when there are several, and renders nothing while there is no such marker. `onNavigate(details)` reports each of the three moves (`type` is `'list'`, `'note'` or `'back'`); `details.event.preventDefault()` stops it, which is what a hash router needs. A click with a modifier is left to the browser.

From the server, numbers, names, `value`s, ids and `href`s of the markers and the entries are in the HTML, so a `NoteRef` and its entry work before any script. A `Trigger` does nothing without script, and the popup is not in the server HTML.

- Back links need to know the markers. Without `references` they appear after the page's script runs. With `references`, what each marker cites in text order, they are in the server HTML: `references={['a', ['a', 'b'], 'b']}`.
- When several markers have the same lowest number, give each one its `occurrence` (1, 2, ...) so its id matches the link.
- A marker with an `id` of your own is named as `{ sources: 'a', id: 'claim' }` in `references`, so the link goes to that id.
- With the web components, `sources` is a property set by a script, so the server HTML of a marker is unresolved until that script runs.

The parts paint nothing. What to style:

- A `Trigger` has no `sup` of its own, so it can be a chip; wrap `NoteRef` in `sup` for a footnote, or raise it with CSS.
- Give markers and entries `scroll-margin-top` so a sticky header does not cover them, and do not add smooth scrolling under reduced motion.
- Make the popup's controls and the list's links at least 24px.
- Show `[data-active]`, set on the marker and the entry last navigated between, with more than colour.
- `user-select: none` (with `-webkit-`) on the markers keeps them out of copied text.



## Pattern

[Link](https://www.w3.org/WAI/ARIA/apg/patterns/link/) for `NoteRef`, `ListLink` and `BackLink`; a non-modal [dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) opened by a button for `Trigger`

## Keyboard

| Keys               | Does                                                                 | Part           | Test                                                                                                                      |
| ------------------ | -------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`   | Opens the popup with focus on it; again on the marker closes it      | Trigger        | `../../ui/src/citation/Citation.test.tsx` "opens with Enter and Escape returns focus to the marker"                       |
| `Tab`, `Shift+Tab` | Moves through the popup, then on to what follows the marker          | Popup          | `../../ui/src/citation/Citation.test.tsx` "leaves the popup with Tab to what follows the marker that now holds it"        |
| `Enter`, `Space`   | Shows the previous or the next source; focus stays                   | Previous, Next | `../../ui/src/citation/Citation.test.tsx` "pages through the sources, staying focusable and put at each end"              |
| `Escape`           | Closes the popup and returns focus to the marker                     | Popup          | `../../ui/src/citation/Citation.test.tsx` "opens with Enter and Escape returns focus to the marker"                       |
| `Enter`            | Goes to the list, to a note or back, and focuses what it goes to     | ListLink       | `../../ui/src/citation/Citation.test.tsx` "goes from the popup to the entry, and focus does not return to the marker"     |

`Enter` on a `NoteRef` or a `BackLink` follows it, as on any link. There is no arrow-key paging: the popup holds reading content, and the arrows belong to the screen reader and the scroller.

## Accessibility

| Part             | Sets                                                                                        | So that                                                               |
| ---------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Trigger          | `aria-label` "Source 1: Title" or "Sources 1–3", `aria-haspopup="dialog"`, `aria-expanded` | a bare number does not run into the sentence, and the button says what it does |
| NoteRef          | `href`, `aria-label` "Note 1"                                                               | it is a link that works without script and is told from the text      |
| Popup            | `role="dialog"`, `aria-labelledby` the Title                                                | the popup is announced with the source it shows                       |
| Previous, Next   | a name, `aria-disabled` at an end                                                           | the button keeps focus when it runs out                               |
| Status           | `role="status"`                                                                             | a page change is announced without moving focus                       |
| List, ListItem   | `ol`, `li` with `value`, `tabindex="-1"`                                                      | the number in the list is the number in the text, and it takes focus  |
| BackLink         | `aria-label` "Back to text" or "Back to text, reference a"                                  | the arrow or the letter alone does not have to be read                |

- The names come from `labels`; an empty label leaves the name to the text. A marker with your own children should keep the number in its name; an `aria-label` of yours wins.
- Nothing is announced when the popup opens on hover, and no marker is described by its source.
- Render a `Close` in the popup: a touch screen reader has no `Escape`.
- No DPUB-ARIA role is set. You may pass `role="doc-noteref"` or `role="doc-backlink"`.
- Screen readers: how VoiceOver, NVDA and JAWS treat the examples, and going to an entry and back on iOS, have not been tested by hand.

## Focus order

1. Each marker is a tab stop in the order of the text.
2. A press or a key moves focus to the popup, so its title is read first; hover moves nothing. Set the Popup's `initialFocus` to choose otherwise.
3. In the popup: the card's links, the pager, `ListLink` and `Close`, in the order you write them.
4. Closing returns focus to the marker. Following `ListLink` leaves focus on the entry.

## Or something else

| Component                   | Pick it when                                                            |
| --------------------------- | ----------------------------------------------------------------------- |
| [Popover](popover)          | the popup belongs to one button and nothing is numbered                  |
| [PreviewCard](preview-card) | a link has a preview for pointer and focus users of what its page holds  |
| [Collapsible](collapsible)  | the source list should open and close: put `Citation.List` in its panel |

## Examples

| Example    | How                                                                                                                              |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `hero`     | A paragraph with a marker of one source and one of two, the popup with a page per source and a pager, and the list with back links. |
| `footnote` | `NoteRef` in `sup`, `references` for back links in the server HTML, and two lettered back links on the note cited twice.          |
| `preview`  | A `PreviewCard` trigger rendered as a `NoteRef`: the note shows on hover and focus, and the link still goes to the list.           |

There is no web component `preview` example: a `preview-card` trigger and a `NoteRef` cannot share one link.
