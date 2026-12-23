# Popover

## Intro

An accessible popup anchored to a button. It holds any content, such as a form or a list of notifications, and leaves the rest of the page usable unless `modal` is on.

**Toggletip.** A toggletip is a short note behind a button that does nothing else, often an "i" or a "?". It is a Popover, not a Tooltip: it opens on a press, so it works on touch, and the button is not described by the text before it is pressed.

Try the plain Popover first. It moves focus into the popup, so the note is read as part of the focus change, with no prop. Set `announce` when focus should stay on the button. The parts are the same; the `toggletip` example writes them without a Portal.

- Trigger has no `aria-haspopup`, Popup is a note, and an unset `initialFocus` acts as `false`.
- A status region is added right after Trigger, empty until a press. A press writes the popup's text into it, text that changes while the note is open is written again, and closing empties it. A selector such as `:last-child` or `+` next to Trigger sees this extra element.
- Only a press speaks. Opening on hover, with `defaultOpen`, or by setting `open` or calling a handle shows the note without reading it.
- The text is read as one plain string, so keep it short and leave links, buttons and fields out. A development warning says so, as it does when `modal` is set together with `announce`.
- Without a Portal, as above, the note also follows its button in the reading order.
- The platform alone is enough when the note only has to be seen: `<button popovertarget="billing">` with `<div id="billing" popover>` opens on a press and closes on `Escape` or an outside press with no script. It announces nothing when it opens.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the note has not been tested by hand.



## Pattern

Dialog anchored to a button (non-modal by default)

## Keyboard

| Keys             | Does                                                                                     | Part    | Test                                                                                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space` | Opens and closes the popover, also when Trigger renders an element other than `<button>` | Trigger | `src/popover/trigger/PopoverTrigger.test.tsx` "should toggle closed with Enter or Space when rendering a <div>"                                       |
| `Escape`         | Closes the popover                                                                       | Popup   | `src/popover/root/PopoverRoot.test.tsx` "rewires dismiss interactions after closing and reopening"                                                    |
| `Tab`            | From the last element in the popup, moves on to the element after the trigger            | Popup   | `src/popover/root/PopoverRoot.test.tsx` "moves focus to the element following the trigger when tabbing forward from the open popup"                   |
| `Enter`, `Space` | With `announce`, opens and closes the note while focus stays on Trigger                  | Trigger | `../../ui/src/popover/PopoverAnnounce.test.tsx` "stays on the trigger for the key"                                                                    |
| `Tab`            | With `announce`, closes the note and moves on to the next element                        | Trigger | `../../ui/src/popover/PopoverAnnounce.test.tsx` "closes on Tab and moves to the next element"                                                         |
| `Shift+Tab`      | From the popup, moves back to the trigger                                                | Popup   | `src/popover/root/PopoverRoot.test.tsx` "moves focus to the trigger when tabbing backward from the open popup then to the popup when tabbing forward" |

## Accessibility

| Part     | Sets                                                                           | So that                                                                     |
| -------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Trigger  | with `announce`: no `aria-haspopup`, and a status region right after it        | the button only says whether it is open, and the note is read after a press |
| Popup    | with `announce`: `role="note"`                                                 | the popup is read as a note beside the content, not as a dialog             |
| Trigger  | `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`                     | a screen reader says the button opens a popup and whether it is open        |
| Popup    | `role="dialog"`, `aria-labelledby` to Title, `aria-describedby` to Description | the popup is announced with its heading and description                     |
| Popup    | `aria-modal="true"` when `modal` is `true`, with a Close, not opened on hover  | a screen reader keeps its navigation inside the modal popup                 |
| Popup    | sits right after the trigger in the tab order, wherever it is portaled         | keyboard users reach the content from the button that opened it             |
| Arrow    | `aria-hidden="true"`                                                           | the decorative arrow is not read                                            |
| Backdrop | `role="presentation"`                                                          | the overlay is not read                                                     |

## Focus order

1. Opening with a click or a key moves focus into Popup, or to `initialFocus`; opening on hover leaves focus where it was.
2. `Tab` moves through the popup and then to the element after Trigger; `Shift+Tab` goes back to Trigger.
3. Closing returns focus to Trigger, or to `finalFocus`.
4. With `announce`, focus stays on Trigger the whole time. An `initialFocus` you set still wins.

## Or something else

Pick by what the popup holds and what happens to the page.

| Component                   | Pick it when                                       |
| --------------------------- | -------------------------------------------------- |
| [Tooltip](tooltip)          | the popup is a short visual hint on hover or focus |
| [PreviewCard](preview-card) | the popup previews a link on hover                 |
| [Dialog](dialog)            | the content needs the whole page's attention       |
| [Menu](menu)                | the popup is a list of actions                     |

## Examples

| Example                        | How                                                                               |
| ------------------------------ | --------------------------------------------------------------------------------- |
| `hero`                         | A button opens a popover of notifications.                                        |
| `open-on-hover`                | `openOnHover` and `delay` open the popover when the pointer rests on the trigger. |
| `detached-triggers-simple`     | A trigger outside Root opens it through a `handle`.                               |
| `detached-triggers-controlled` | `open` with `triggerId` lets several triggers share one popover.                  |
| `detached-triggers-full`       | Viewport animates the content when another trigger opens the same popover.        |
| `top-layer`                    | Written without a Portal, it opens in place in the top layer, above its clipping. |
| `toggletip`                    | `announce` reads a short note out while focus stays on its info button.           |

## Coming from @base-ui/react

Decision 91 (`BREAKING.md`): a Positioner written without its Portal renders where it is written and opens in the browser's top layer, above `overflow`, transforms and every `z-index`. In `@base-ui/react` the same markup throws "<Popover.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
// Before: portaled to the body
<Popover.Root>
  <Popover.Trigger>Open</Popover.Trigger>
  <Popover.Portal>
    <Popover.Positioner>
      <Popover.Popup>…</Popover.Popup>
    </Popover.Positioner>
  </Popover.Portal>
</Popover.Root>

// After: in place, in the top layer
<Popover.Root>
  <Popover.Trigger>Open</Popover.Trigger>
  <Popover.Positioner>
    <Popover.Popup>…</Popover.Popup>
  </Popover.Positioner>
</Popover.Root>
```

In Angular, drop the `ng-template hamurPopoverPortal` and keep the Positioner where it is:

```html
<ng-container hamurPopoverRoot>
  <button hamurPopoverTrigger>Open</button>
  <div hamurPopoverPositioner>
    <div hamurPopoverPopup>…</div>
  </div>
</ng-container>
```

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.

Decision 209 (`BREAKING.md`): the Popup of a modal popover has `aria-modal="true"`. It is written while `modal` is `true`, a `Popover.Close` is inside the Popup and the popover was not opened by hover: focus is trapped, the rest of the page is hidden from assistive technology and outside presses are blocked. `@base-ui/react` writes no `aria-modal` on the Popup. The markup you write does not change.

```tsx
<Popover.Root modal>
  <Popover.Trigger>Open</Popover.Trigger>
  <Popover.Portal>
    <Popover.Positioner>
      <Popover.Popup>
        {/* Before: role="dialog". After: role="dialog" aria-modal="true" */}
        <Popover.Title>Notifications</Popover.Title>
        <Popover.Close>Close</Popover.Close>
      </Popover.Popup>
    </Popover.Positioner>
  </Popover.Portal>
</Popover.Root>
```

In Angular the same holds for `hamurPopoverPopup` inside `<ng-container hamurPopoverRoot [modal]="true">`.

- `modal="trap-focus"`, `modal={false}`, a `true` popover without a Close and one opened by hover keep no `aria-modal`: the page outside stays reachable to some users.
- A test or selector that expected no `aria-modal` on a modal popover's popup reads `aria-modal="true"` now; an `aria-modal` you set on the Popup yourself can go.

## Animation

```css
.Popup {
  transform-origin: var(--transform-origin);
}

@media (prefers-reduced-motion: no-preference) {
  .Popup {
    transition:
      opacity 150ms,
      transform 150ms;
  }
}

.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
  transform: scale(0.9);
}

.Popup[data-instant] {
  transition: none;
}
```

With reduced motion there is no transition, and the popover opens and closes at once: Base UI waits only for animations that run.
