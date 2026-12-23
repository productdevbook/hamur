# ListDetail

## Intro

A list of things and the thing picked from it, side by side in a wide box and one at a time in a narrow one, for mail, settings or an issue list. Your CSS decides which. The component moves focus when a pane goes away or comes back, marks the open item, and shows what you give it for an empty selection.

The platform alone is often enough. With a page per item, a list of links and a detail page need no component: the browser handles the address, Back and focus. A list that is always beside its detail, at every width, is two elements in a grid. ListDetail is for the case between: both panes are in one page, and a narrow box shows one of them.

It holds no list, no resize line and no history. The list is your markup, a [GridList](grid-list) or a [Listbox](listbox), resizing is a [Splitter](splitter), and the address is your router's.

| Part | Renders | |
| --- | --- | --- |
| `Root` | `div` | Holds the open item and watches the layout. |
| `List` | `div` | The list pane. |
| `Item` | `button` | Optional. Opens its `value`. |
| `Detail` | `div` | The detail pane. Keep it in the page while nothing is open. |
| `Title` | `h2` | The heading of the detail, and where focus goes. |
| `Back` | `button` | Sets the value to `null`. |
| `Empty` | `div` | Rendered while `value` is `null`. |

| Prop | On | Default | |
| --- | --- | --- | --- |
| `value`, `defaultValue` | Root | `null` | The open item. |
| `onValueChange` | Root | | Reasons `item-press` and `close-press`. `details.cancel()` keeps the pane. |
| `onStackedChange` | Root | | Called when your CSS starts or stops showing one pane, and after mounting stacked. |
| `initialFocus` | Root | the Title | Where focus goes when a stacked detail is shown; `false` leaves it. |
| `finalFocus` | Root | the Item that was open | Where focus goes back to; for a deleted item or a virtualized list. |
| `value` | Item | required | |
| `disabled` | Item | `false` | |
| `nativeButton` | Item, Back | `true` | `false` when the part renders a link. |

In Vue the events are `@value-change` and `@stacked-change`, in Angular `(valueChange)` and `(stackedChange)` with `{ value, details }`, and in the web components `valuechange` and `stackedchange` events with the same two in their `detail`.

## Layout

The component never measures a breakpoint. The server renders both panes and `data-view="list"` or `data-view="detail"` on the Root, and your CSS hides one pane with `display: none` when there is no room for two. A container query follows the width of the component, not of the window:

```css
.Wrapper {
  container-type: inline-size;
}
.Back {
  display: none;
}
@container (max-width: 40rem) {
  .Root[data-view='list'] .Detail,
  .Root[data-view='detail'] .List {
    display: none;
  }
  .Back:not([hidden]) {
    display: inline-flex;
  }
}
```

After mounting, the component reads what is painted: one pane without a box is a stacked layout, and `data-stacked` appears on the Root, the panes and Back. Hide Back in CSS in the wide layout too, as above, so the first paint is right.

- Hide a pane with `display: none`. A pane moved off screen or made transparent counts as shown, and stays in the tab order and the accessibility tree.
- To animate, style the pane that comes in with `@starting-style`, or use `transition-behavior: allow-discrete` to animate the one that leaves; a pane leaving that way counts as hidden.
- With a [Splitter](splitter), put each pane in a Panel, and in the narrow layout hide the Panel and the Separator and set `min-width: 0 !important` and `max-width: none !important` on both Panels. The sizes come back unchanged.

## URL and history

ListDetail does not touch history. For an address per item, render each Item as your router's link with `nativeButton={false}` and pass the id of the route as `value`. A click with Ctrl, Meta, Shift or Alt, and a link with a `target` or `download`, are left to the browser.

A Back that pushes the list's address leaves the detail behind it in history, so the browser's back returns to it. Go back in history when your app pushed the detail, and replace the address when the detail was opened by a link from elsewhere:

```js
function onValueChange(next, details) {
  details.event.preventDefault()
  if (next !== null) history.pushState({ pushed: true }, '', `/mail/${next}`)
  else if (history.state?.pushed) history.back()
  else history.replaceState(null, '', '/mail')
}
```

A router that resets focus or scroll on every navigation undoes what the component does; turn that off for these two routes. Without an address per item, the system's back gesture leaves the page.

## Pattern

The ARIA Authoring Practices have no list and detail pattern, and HTML has no element for it. The open item is marked with [aria-current](https://www.w3.org/TR/wai-aria-1.2/#aria-current). The parts have no roles: make a pane a `nav`, `main` or named `section` as your page needs.

## Keyboard

ListDetail has no keys of its own. Tab follows the order of the page, and a pane that is hidden is out of it. There is no Escape: the detail is not a popup.

## Accessibility

| Part | Sets | So that |
| --- | --- | --- |
| Item | `aria-current="true"` while open | the open item is told apart without its colour |
| Detail | `aria-labelledby` the Title, when its element can have a name and has none | a landmark is named |
| Title | `tabindex="-1"`, only while it holds focus | it can be focused without becoming a tab stop |
| Back | `hidden` while both panes are shown | it is not offered where it does nothing |

- Nothing is announced by a live region. Stacked, the focused Title says what opened. Side by side, the reader moves to the detail when they want.
- A new item does not rename the document: name it after the item in your app when items have their own address.
- In the web components, `<hamur-list-detail-item>` and `<hamur-list-detail-back>` wrap your `<button>`, or your `<a>` with `native-button="false"`. Give the Root, the panes and the Title `display: block` unless your CSS sets another. The Title is a heading of level 2.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the examples has not been tested by hand.

## Focus order

1. Nothing takes focus on mount, also when an item is open.
2. Stacked, when a detail opens, focus moves to the Title, or to the Detail without one, and the detail starts at its top.
3. Stacked, on the way back, the list's scroll is restored and focus moves to `finalFocus`, else the Item that was open, else the last focused element of the List, else the List.
4. Side by side, a change moves no focus, unless it removed or hid the focused element.
5. When a resize, zoom or rotation hides the pane that had focus, focus moves to the pane that is shown.
6. Focus elsewhere on the page is never taken.

## Data attributes

| Attribute | On | |
| --- | --- | --- |
| `data-view` | Root | `list` or `detail`, from `value`, also on the server. |
| `data-stacked` | Root, List, Detail, Back | One pane is shown at a time. |
| `data-empty` | Root, Detail | No item is open. |
| `data-activation-direction` | Root | `forward` into an item, `backward` to the list; absent before the first change. |
| `data-selected`, `data-disabled` | Item | |

## Examples

| Example | How |
| --- | --- |
| `hero` | A mail list: drag the corner of the box to stack it, pick a message and go back. |
| `router` | Items and Back are links, with an address per message, a browser back and a deep link. |
| `splitter` | A [Splitter](splitter) between the panes, its sizes kept through a stacked layout. |
