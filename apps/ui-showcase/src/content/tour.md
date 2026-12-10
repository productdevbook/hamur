# Tour

## Intro

A guided tour of a page: a popup that walks through `steps`, one at a time, each anchored to the element it explains. `Root` takes the steps, an array of objects with an `id`, a `target` (a selector, an element, a ref or a getter) and the app's own `data`; its children may be a function of the shown step, so `Title` and `Description` render what the app keeps in `data`. `Trigger` starts the tour, `Portal` renders the rest outside the page, `Backdrop` dims the page around a hole at the target, `Spotlight` is a box at that hole, and `Positioner` anchors the `Popup`, with its `Arrow`, `Progress` and the `Previous`, `Next`, `Skip` and `Close` buttons.

A step whose target is `null` is centered in the viewport with no Arrow and no hole (`data-centered`). A target that is not on the page yet is waited for, up to `targetTimeout`: the shown step stays, the Popup carries `aria-busy` and `data-resolving`, and `missingTarget` decides what happens at the timeout. `open` and `step` can be controlled, `onStepChange` and `onOpenChange` say why each change happens (`next-press`, `keyboard`, `complete`, `skip-press`, `target-missing` and the others), and `actionsRef` starts, moves and closes the tour from code.

By default the tour is `modal`: focus stays in the Popup and the target, the rest of the page is hidden from assistive technology, and pointer presses outside the hole are blocked; a press on the Backdrop does nothing unless `disablePointerDismissal` is off. The page never scroll-locks.

## Pattern

A non-modal dialog anchored to the element it describes

## Keyboard

| Keys                      | Does                                                                       | Part     | Test                                                                                                                                                         |
| ------------------------- | -------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ArrowRight`, `ArrowLeft` | Moves to the next or previous step, from the Popup or the target           | Popup    | `../behavior-tests/src/tour/TourNavigation.test.tsx` "moves next on ArrowRight and previous on ArrowLeft with reason keyboard"                               |
| `ArrowRight`, `ArrowLeft` | Swapped in right-to-left text                                              | Popup    | `../behavior-tests/src/tour/TourNavigation.test.tsx` "swaps the arrows in rtl"                                                                               |
| `ArrowRight`, `ArrowLeft` | Does nothing at the first and the last step                                | Popup    | `../behavior-tests/src/tour/TourNavigation.test.tsx` "does nothing at the ends and never closes"                                                             |
| `Escape`                  | Closes the tour, also while a target is looked for                         | Popup    | `../behavior-tests/src/tour/TourRoot.test.tsx` "closes with escape-key on Escape"                                                                            |
| `Tab`                     | Moves from the Popup to the target and back, while `modal`                 | Popup    | `../behavior-tests/src/tour/TourModality.test.tsx` "cycles Tab from the popup to the target and back into the popup with modal $name"                        |
| `Tab`                     | With `modal` off, leaves the Popup for what follows the target             | Popup    | `../behavior-tests/src/tour/TourModality.test.tsx` "lets Tab leave the popup for the tabbable after the target with modal false"                             |
| `Enter`, `Space`          | Opens the tour, at its first step or at the Trigger's `step`               | Trigger  | `../behavior-tests/src/tour/TourTrigger.test.tsx` "opens the tour with trigger-press, the click and the Trigger as trigger"                                  |
| `Enter`, `Space`          | Moves to the next step; on the last step reads "Done" and closes           | Next     | `../behavior-tests/src/tour/TourNavigation.test.tsx` "reads Done on the last step, has data-last, and closes with complete"                                  |
| `Enter`, `Space`          | Moves to the previous step; on the first step it is disabled and focusable | Previous | `../behavior-tests/src/tour/TourNavigation.test.tsx` "makes Previous aria-disabled, data-disabled and focusable on the first step, and a press does nothing" |
| `Enter`, `Space`          | Ends the tour, with the reason `skip-press` or `close-press`               | Skip     | `../behavior-tests/src/tour/TourRoot.test.tsx` "closes with $reason on a $name press"                                                                        |

## Accessibility

| Part        | Sets                                                                                                                                    | So that                                                                             |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Trigger     | `aria-haspopup="dialog"`, and no `aria-expanded`                                                                                        | a reader hears that a dialog opens, and nothing claims the button controls the page |
| Popup       | `role="dialog"`, `tabindex="-1"`, named by the Title (or "Step 2 of 3" without one), described by the Description; focused on each step | each step is announced when it is shown, its title first                            |
| Popup       | `aria-busy="true"` while the target is looked for                                                                                       | a reader is not sent to a step whose element is not there yet                       |
| Description | its id added to the target's `aria-describedby`, beside the target's own, and removed on the next step                                  | the target, once reached with Tab, is read with what the step says about it         |
| Backdrop    | `aria-hidden="true"`, `role="presentation"`                                                                                             | the dim layer is never read                                                         |
| Spotlight   | `aria-hidden="true"`, `pointer-events: none`                                                                                            | the ring around the target is decoration only                                       |
| Arrow       | `aria-hidden="true"`; not rendered for a centered step                                                                                  | the arrow is decoration, and a centered step points at nothing                      |
| Progress    | text only, "2 of 3", no role                                                                                                            | the count is read with the Popup, not announced on every change                     |
| Previous    | `aria-disabled` on the first step, still focusable                                                                                      | the button keeps its place in the Tab order and says why it does nothing            |
| Root        | with `modal`, every element outside the Popup, the target and the spotlight element hidden from assistive technology, restored on close | a reader stays in the tour and on the element it explains                           |

- Labels: the buttons' text, the progress and the Popup's name without a Title come from `labels`, so a translated app passes its own.
- No live region: a step change moves focus to the Popup, which announces it; nothing else is spoken.
- Focus: on close focus returns to the Trigger that opened the tour, else to the element focused before `actionsRef` started it.
- Target size: the examples draw the close button 28 by 28 CSS px, over the 24 of WCAG 2.5.8.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the focus move to the Popup and the arrow keys in browse mode has not been tested by hand.
- Server rendering: the Trigger is rendered on the server and the Portal renders nothing there; `defaultOpen` opens after hydration, once the target can be measured.

## Focus order

1. The Popup itself, focused when the tour opens and after each step change.
2. Then its controls in order: Close, Skip, Previous and Next in the examples.
3. Then, with `modal`, the target and anything focusable in it, and back to the Popup; with `modal` off, Tab goes on to what follows the target.

## Or something else

| Component          | Pick it when                                                          |
| ------------------ | --------------------------------------------------------------------- |
| [Popover](popover) | one panel explains one control and the reader opens it when they want |
| [Tooltip](tooltip) | a short label for a control, shown on hover or focus                  |
| [Stepper](stepper) | the steps are the page itself, such as a checkout or a form           |
| [Dialog](dialog)   | one message or task needs the reader's attention, with no target      |

## Examples

| Example       | How                                                                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `hero`        | Three steps over a small page, a toolbar button, a search field and a settings panel, with every part: the dim layer, the ring, the progress and the four buttons. |
| `centered`    | A welcome step with a `null` target, centered with no Arrow and no hole, then steps anchored to the page.                                                          |
| `controlled`  | `open` and `step` held by the page, with its own list of the steps and a Restart button that calls `actionsRef`; `modal` is off.                                   |
| `late-target` | The second step's chart renders only after the report loads: the first step stays shown, `aria-busy` and `data-resolving`, until it appears.                       |

## Coming from @base-ui/react

Decision 91 applies to Tour (`BREAKING.md`, and [Popover](popover)'s section): a Positioner written without its Portal renders in place in the browser's top layer instead of throwing "<Tour.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<Tour.Root steps={steps}>
  <Tour.Trigger>Start</Tour.Trigger>
  <Tour.Positioner>
    <Tour.Popup>…</Tour.Popup>
  </Tour.Positioner>
</Tour.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.
- A centered step (no target) is centered in the top layer as it is with a Portal.
- `Tour.Backdrop` and `Tour.Spotlight` are not placed in the top layer: written without a Portal they render in place, beneath the Positioner.

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .TourSpotlight {
    transition:
      left 200ms,
      top 200ms,
      width 200ms,
      height 200ms;
  }
}

.TourSpotlight[data-instant] {
  transition: none;
}

.TourBackdrop[data-starting-style],
.TourBackdrop[data-ending-style] {
  opacity: 0;
}
```

The Spotlight glides from one target to the next; a move caused by a scroll or a resize carries `data-instant`, so it follows the target at once. The Backdrop fades in and out, and Base UI keeps it mounted until its transition ends.
