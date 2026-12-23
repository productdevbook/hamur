# SearchHighlight

## Intro

Find in content: a search over one region of a page, such as a log, a code listing or a long document. It marks every match, moves between them, says where the reader is, opens folded content a match sits in and searches the data of a windowed list.

The platform alone is often enough. The browser's find-in-page already marks and steps through everything on the page, opens `<details>` and `hidden="until-found"` content, and needs no code. A search field with a list that hides what does not match is filtering, and marking one known word in text you render yourself is a `<mark>` element. SearchHighlight is for a search that belongs to one region: its own field and count, matches the app can read, or rows the browser cannot find because they are not rendered. It does not take over Ctrl+F or Cmd+F, and it neither edits nor replaces text.

`SearchHighlight.Root` holds the state. `Search` is a [SearchField](search-field) whose value is the query: put its `Input`, `Icon` and `Clear` inside. `Content` is the only thing searched. `Count` shows the position, such as `3/12`, and `Previous` and `Next` step.

Matches are painted with the [CSS Custom Highlight API](https://drafts.csswg.org/css-highlight-api-1/), so the elements of your content are never wrapped or changed. A highlight has no style of its own: **until you write one, nothing shows.**

```css
::highlight(search-highlight) {
  background-color: Mark;
  color: MarkText;
}
::highlight(search-highlight-current) {
  background-color: Highlight;
  color: HighlightText;
  text-decoration: underline 2px;
}
```

Make the current match differ by more than its color. Safari paints no highlight on text under `user-select: none`. In a browser without the API there are no marks, and counting, stepping and scrolling still work.

- `query`, `defaultQuery`, `onQueryChange` (default `''`): The searched text.
- `index`, `defaultIndex`, `onIndexChange` (default `-1` with no match): The current match, from 0. The details carry its `range` while it is rendered.
- `onCountChange`: The number of matches; the details say whether there are more than `maxMatches`.
- `caseSensitive`, `accentSensitive`, `wholeWord` (default `false`): How text is matched.
- `locale` (default the document's): The language whose lower case and words are used.
- `minLength` (default `1`): A shorter query matches nothing.
- `maxMatches` (default `1000`): With more, the count reads `1000+`.
- `loop` (default `true`): Whether the first match follows the last.
- `scrollInsetBlock` (default `0`): Space kept clear above and below a match, for sticky bars.
- `source`: The data of a windowed list.
- `onReveal`: Open what only your app can open, such as a tab.
- `highlightName` (default `search-highlight`): The name for `::highlight()`; the current match adds `-current`.
- `labels` (default English): `previous`, `next`, `noResults`, `count`, `results`, `announcement`.
- `actionsRef`: `next()`, `previous()`, `goTo(index)`, `refresh()`.

- Text across inline elements is one text; no match runs from one block into the next.
- Case and accents are folded, and a run of white space counts as one space.
- Left out: `script`, `style`, `inert`, `hidden` and unrendered content, and any element with `data-search-highlight-ignore`, such as a column of line numbers. No match runs across an `inert` or ignored element.
- Searched although folded: `hidden="until-found"` content and a closed `<details>`.
- Not reached: the values of form controls, shadow roots, frames and text that CSS generates.
- The content is watched: added and removed text changes the count, without an announcement. A change of class or style is not seen; call `refresh()`.

Typing opens nothing. The step that reaches a folded match opens it: `hidden="until-found"` elements get the same `beforematch` event the browser's find sends, so [Collapsible](collapsible), [Accordion](accordion) and [Tree](tree) with `hiddenUntilFound` open themselves, and a `<details>` is opened. After typing, the first Enter opens the current match rather than moving past it. Without `loop`, Next stays enabled for that. If an owner cancels the change, the match stays counted and the next step goes past it. For tabs, dialogs and anything else, open it in `onReveal(element)`.

A windowed list renders only some rows, so give the Root the data:

```ts
const source = {
  count: rows.length,
  getText: (index) => rows[index].text,
  scrollToIndex: (index) => virtualizer.scrollToIndex(index),
}
```

Each rendered row needs its index in `data-index`, which [Virtualizer](virtualizer) writes. Keep the object the same while the data is. Make `getText` return the text the row renders: a row that renders something else can put the current match in the wrong place. Without `source`, only the rendered rows are searched.

## Pattern

There is no ARIA Authoring Practices pattern for find in content. Previous and Next are [buttons](https://www.w3.org/WAI/ARIA/apg/patterns/button/) and the announcements are status messages ([WCAG 4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)).

## Keyboard

| Keys | Does |
| --- | --- |
| `Enter` in the field | The next match; opens it first when it is folded. |
| `Shift` + `Enter` in the field | The previous match. |
| `Escape` in a filled field | Clears the search and its marks. |
| `Tab` | Moves from the field to Previous and Next. |
| `Enter`, `Space` on a button | Steps; focus stays on the button. |

No shortcut is bound on the page. To focus the field with one, use [Hotkeys](hotkeys), and leave Ctrl+F and Cmd+F to the browser.

## Accessibility

| Part | Sets | So that |
| --- | --- | --- |
| Root | a status region as its last child | the number of results and each step are announced, politely |
| Count | `aria-hidden="true"` | the position is not read twice |
| Previous, Next | names from `labels`, `aria-disabled` when there is nowhere to go | a button that runs out keeps focus |

- A highlight is visual only. After typing pauses, the status says how many results there are; on a step it says the position and the text around the match. Drop `{context}` from `labels.announcement` if that text must not be spoken.
- Typing scrolls only when the first match from what is in view is not visible.
- A reader who scrolls while a match is on its way is not scrolled back to it.
- The search belongs to no form. Fields in the content keep their Field, Form and Fieldset.
- Focus and the selection are never moved.
- Give Previous and Next at least 24 by 24 CSS px.
- A content region that scrolls needs `tabindex="0"` and a name, so the keyboard can scroll it.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the examples has not been tested by hand.
- Server rendering: the content is written as yours, with no marks and no count until the page is hydrated, also with `defaultQuery`.
- In the web components, the parts are `<hamur-search-highlight>` and `<hamur-search-highlight-search>`, `-content`, `-count`, `-previous` and `-next`. Give `content` and `count` `display: block`.

## Focus order

1. Nothing takes focus on mount.
2. The field, then Previous and Next in the order you place them.
3. Stepping leaves focus where it is.

## Or something else

| Component | Pick it when |
| --- | --- |
| [SearchField](search-field) | the term goes to your own search, such as a server |
| [Combobox](combobox) | the term picks a value from a list |
| [DataTable](data-table) | rows that do not match should be hidden |
| [Log](log) | the region is live output; put a SearchHighlight around it |

## Examples

| Example | How |
| --- | --- |
| `hero` | A handbook with a Match case button, the count and the two buttons. |
| `folded` | Matches in a collapsed panel and a closed `details`, opened when a step reaches them. |
| `virtualized` | Ten thousand log lines, searched through `source`. |

## Animation

SearchHighlight animates nothing. It scrolls at once, whatever `scroll-behavior` says.
