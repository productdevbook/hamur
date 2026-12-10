# FocusTrap

## Intro

Keeps keyboard focus inside a region while it is active, for an overlay or an editing area that is not a dialog. `FocusTrap` renders a `div`; while it is active, `Tab` and `Shift+Tab` wrap at its edges, `Escape` calls `onActiveChange` with `false`, and with `modal`, the default, the rest of the page is `inert`. Deactivating it, by `Escape`, by `active` turning `false` or by unmounting it, returns focus to the element that had it before.

`modal={false}` keeps only `Tab` inside: the page stays usable with a pointer, and a screen reader can still read outside. `inside` adds elements outside the region, such as a toolbar or a portalled part, to the Tab cycle after the region and keeps them out of `inert`. `initialFocus` and `finalFocus` choose the element focused on activation and on deactivation, or turn either move off. `active` with `onActiveChange` controls the trap, and `defaultActive` starts an uncontrolled one. The trap has no role and no name: give the region the semantics of what it holds, and use a [Dialog](dialog) for a dialog.

## Pattern

Focus containment for a custom modal panel or an editing region (no role of its own)

## Keyboard

| Keys               | Does                                                                          | Part      | Test                                                                                                                                            |
| ------------------ | ----------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `Tab`              | On the last control, moves to the first                                       | FocusTrap | `../behavior-tests/src/focus-trap/FocusTrap.test.tsx` "moves Tab on the last control to the first, in the same keydown"                         |
| `Shift+Tab`        | On the first control, moves to the last                                       | FocusTrap | `../behavior-tests/src/focus-trap/FocusTrap.test.tsx` "moves Shift+Tab on the first control to the last, in the same keydown"                   |
| `Tab`              | From the last control, moves to an `inside` element, and from it to the first | FocusTrap | `../behavior-tests/src/focus-trap/FocusTrap.test.tsx` "moves Tab from the last control to the inside element, and from it to the first control" |
| `Tab`, `Shift+Tab` | With nothing tabbable inside, keeps focus on the region                       | FocusTrap | `../behavior-tests/src/focus-trap/FocusTrap.test.tsx` "prevents $name and keeps focus on the region when nothing is tabbable"                   |
| `Escape`           | Calls `onActiveChange` with `false` and the reason `escape-key`               | FocusTrap | `../behavior-tests/src/focus-trap/FocusTrap.test.tsx` "calls onActiveChange(false, details) once with reason escape-key"                        |
| `Escape`           | Deactivates an uncontrolled trap and returns focus                            | FocusTrap | `../behavior-tests/src/focus-trap/FocusTrap.test.tsx` "deactivates an uncontrolled trap, prevents the key and returns focus"                    |
| `Escape`           | In a nested trap, deactivates only the inner one                              | FocusTrap | `../behavior-tests/src/focus-trap/FocusTrap.test.tsx` "deactivates only the inner trap on Escape inside it"                                     |
| `Escape`           | In a trap inside a dialog, deactivates the trap and leaves the dialog open    | FocusTrap | `../behavior-tests/src/focus-trap/FocusTrap.test.tsx` "deactivates a trap inside a Dialog first and closes the Dialog on the next Escape"       |

## Accessibility

| Part      | Sets                                                                                                      | So that                                                                                         |
| --------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| FocusTrap | no role, no name, no `aria-modal`                                                                         | the region is announced as what it holds; the app gives it a role and a name where it needs one |
| FocusTrap | `tabindex="-1"` and `[data-active]` while active                                                          | the region can hold focus itself when nothing inside is tabbable                                |
| FocusTrap | a visually hidden focus guard as its first and last child while active, with `[data-base-ui-focus-guard]` | Tab out of either edge, and a screen reader's virtual cursor, land back inside                  |
| FocusTrap | `inert` and `[data-base-ui-inert]` on the rest of the page while `modal` is on, live regions left out     | the page behind cannot be focused, pressed or read, and announcements still reach the reader    |

- Scanners: the focus guards are focusable and `aria-hidden`, which an accessibility scanner may report. They never keep focus, and VoiceOver needs them exposed, so leave them out of the scan with the selector `[data-base-ui-focus-guard]`, for example axe's `exclude: [['[data-base-ui-focus-guard]']]`.
- No `aria-hidden` is written anywhere: `inert` hides the page from assistive technology and the pointer alike, and is removed when the last trap or popup that set it ends.
- `modal={false}` contains `Tab` only. A screen reader's reading cursor is not contained, so use it where the page around stays meaningful, as in an inline editing region.
- Name: the trap writes no name. A panel that acts as a dialog is better built with [Dialog](dialog); a region that is a group or a form takes `role` and `aria-labelledby` from the app.
- Escape: an `Escape` that the trap handles is stopped before it reaches a parent's listener, so a trap inside a dialog closes first; `eventDetails.allowPropagation()` lets it through, and `eventDetails.cancel()` keeps the trap active.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the trapped region and the guards has not been tested by hand.

## Focus order

1. Activating moves focus to the first element with an `autofocus` attribute, else the first tabbable element, else the region itself (the region after a touch), or to `initialFocus`; focus already inside stays where it is.
2. `Tab` and `Shift+Tab` move through the region's controls, then the `inside` elements in their order, and wrap at either end.
3. When the focused control is removed, hidden or disabled, focus moves to the region without scrolling.
4. Deactivating returns focus to the element focused at activation, or to `finalFocus`, without scrolling; under `modal={false}`, focus the user moved outside stays there.

## Or something else

Pick by what the region is.

| Component                   | Pick it when                                                                  |
| --------------------------- | ----------------------------------------------------------------------------- |
| [Dialog](dialog)            | the panel is a dialog: it gets a role, a title, a backdrop and focus handling |
| [AlertDialog](alert-dialog) | the person must answer before going on                                        |
| [Drawer](drawer)            | the panel slides in from an edge                                              |
| [Popover](popover)          | the content belongs to one control and leaves the page usable                 |

## Examples

| Example  | How                                                                                                                                                                 |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A custom panel over the page: focus moves into it, `Tab` stays in it, the page behind is `inert`, and `Escape` or Cancel closes it and returns focus to Open panel. |
| `inline` | An address edited in place with `modal={false}`: `Tab` wraps inside the form while the page stays usable, and `Escape` cancels.                                     |
| `inside` | A note panel whose formatting toolbar sits outside its element and joins the Tab cycle through `inside`.                                                            |
| `nested` | A settings panel that opens a confirm panel inside it; `Escape` closes the inner one first, then the outer.                                                         |

## Animation

FocusTrap has nothing to animate. `data-active` is on the region while it is active, so the app can style an active region with its own CSS.
