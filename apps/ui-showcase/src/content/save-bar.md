# SaveBar

## Intro

One form with one submit button needs no component, and neither does warning about it: a `beforeunload` listener added while the form has changes is enough. SaveBar is for what that leaves to you: one state of unsaved changes over several forms, validation of all of them before anything is sent, saved values that Discard and a form reset go back to, focus that is not lost when the bar goes away, and messages a screen reader hears.

The Root renders nothing. `forms` names the forms to track, by the `id` of each `<form>` or by the element, and `dirty` adds changes no form holds, such as a new order of a list. A value typed back to what it was is not a change. The Bar is a `div` of your text and the two buttons; while there is nothing to save it has `data-hidden` and is `inert`. It paints and positions nothing: your CSS pins it with `position: sticky`, as for [Sticky](sticky), whose stacked offsets and scroll padding it shares. Put it after the forms, inside an element that holds them too. The Status is a visually hidden live region and goes beside the Bar, never inside it.

Save validates every form with changes first. If a field is invalid nothing is sent, and focus goes to the first one in the order of the page. With `saveAction` it then calls your function once, with the values of every tracked form in one flat object, so give the fields names that differ across forms, and with a `signal` in the details. Return `{ errors }` to put errors on the fields of a [Form](form); a rejection goes to `onActionError`, or to the browser's `reportError`. Without `saveAction` each form with changes is submitted, and keeps its own `submitAction` or `onSubmit`. A form that is not saved keeps its changes, so the bar stays for it: use `saveAction` when the save must be all or nothing.

A save is followed for `saveAction` and for a Form with `submitAction`, also one the user submits with `Enter`. A form that only handles `submit` or `onFormSubmit` in script cannot be followed: call `actionsRef.commit()` when it has saved. A script that writes a value fires no event: call `actionsRef.check()`. After a save the saved values are the form's baseline, so `data-dirty` of its Fields is taken back, and Discard and `reset` return to them.

Discard and `reset` leave a controlled value to you: put it back in `onDiscard`, with the fields you added, removed or mounted again since. `onDiscard` runs once every form is reset, and not at all when a form prevented its reset. A chosen file cannot come back, so its input stays empty.

These rules hold for the forms in `forms` while the bar is on the page. A form no SaveBar tracks resets as it does without one: to the first values, and a control whose value is its own, such as a Switch, keeps it. Putting a value back runs no change action. One that still runs, such as a `checkedChangeAction`, is not ended by the reset: the control goes back once it has finished, and a failure still goes to its `onActionError`.

`actionsRef` receives `save`, `discard`, `check`, `commit` and `isDirty`. `save()` resolves to `true` only when no form has changes left, so not when the person went on typing while it ran. `guard`, on by default, makes the browser ask before the page is left with unsaved changes. A navigation inside your app is your router's to stop: ask `isDirty()` there and show an [Alert Dialog](alert-dialog), as the `leave` example does. With Hamur's `useBlocker`, which adds the browser's question itself, keep the state from `onDirtyChange` and set `guard={false}`. Discard asks nothing; where a change is costly to lose, ask first and then call `actionsRef.discard()`.



## Pattern

No pattern of its own: a [region landmark](https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/) with two buttons, and a [status message](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)

## Keyboard

| Keys                  | Does                                                                | Part    | Test                                                                                                                   |
| --------------------- | ------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------- |
| `Ctrl+S`, `⌘S`        | Saves the changes, from anywhere on the page, a text field included | Root    | `../../ui/src/save-bar/SaveBar.test.tsx` "saves with Mod+S from a text field, and only once while the key repeats"     |
| `Ctrl+S`, `⌘S`        | With nothing to save, does nothing and opens no dialog              | Root    | `../../ui/src/save-bar/SaveBar.test.tsx` "takes the key with nothing to save"                                          |
| `Enter`, in a field   | Submits the form; with `saveAction`, saves through the bar           | Root    | `../../ui/src/save-bar/SaveBar.test.tsx` "saves on Enter in a form instead of leaving the page"                        |

`hotkey` changes the shortcut, and `false` removes it. In a modal dialog it does not save. `Escape` does nothing: no stray key discards.

## Accessibility

| Part    | Sets                                                                    | So that                                                            |
| ------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Bar     | `role="region"`, named by `labels.bar`                                  | the bar is found among the landmarks while there is work to save   |
| Bar     | `inert` while there is nothing to save                                   | hidden buttons are out of the Tab order and the tree               |
| Status  | `role="status"`, polite and atomic, visually hidden                      | unsaved changes, saving and the result are read without moving focus |
| Save    | `aria-disabled` while a save runs, and `aria-keyshortcuts` while it can save | focus stays on the button, and the shortcut is announced           |
| Discard | `aria-disabled` while a save runs                                        | focus stays on the button                                          |

- The Status says `labels.dirty` once, after a pause in typing, then `labels.saving` and `labels.saved` or `labels.failed`. An empty label says nothing. Taking a change back says nothing.
- When the bar appears over the focused field, the field is scrolled out from under it (WCAG 2.4.11). Sticky's scroll padding counts the bar while it is shown.
- A failure with no field, such as a network error, moves no focus. Show it in text too: the Status only says that the save failed.
- Legal, financial and data changes need a way to review, undo or confirm them (WCAG 3.3.4). The bar gives none by itself.
- At small heights a pinned bar takes much of the screen (WCAG 1.4.10): make it static with a height media query.
- Safari on iOS shows no question before a page is left.
- The server renders the Bar hidden and the Status empty. Without JavaScript the bar never shows, so keep each form's own submit button.
- Screen readers: how VoiceOver, NVDA and JAWS read the examples has not been tested by hand.

## Focus order

1. Appearing never moves focus.
2. The Bar is reached where it is in the document, after the forms.
3. Focus inside the Bar when it goes away returns to the field of a tracked form focused last, else to that form's first control.
4. A save that fails validation, or returns errors, moves focus to the first invalid field.

## Or something else

| Component                    | Pick it when                                                  |
| ---------------------------- | ------------------------------------------------------------- |
| [Form](form)                 | one form has its own submit button                            |
| [Sticky](sticky)             | a bar stays at an edge and follows no form                    |
| [Alert Dialog](alert-dialog) | the person has to answer before going on                      |
| [Toast](toast)               | a visible confirmation that something was saved               |

## Examples

| Example  | How                                                                                                                  |
| -------- | -------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A profile form and a billing form, each with its own `submitAction`, saved or discarded from one bar.               |
| `action` | One `saveAction` for two forms, with an error returned to a field.                                                   |
| `leave`  | A view switch that asks `isDirty()` and offers to stay, to discard and leave, or to save and leave.                  |

## Animation

The component animates nothing. Add a transition to what `data-hidden` changes, and keep `visibility` in it so the hidden bar stays out of the way.

```css
.SaveBar {
  position: sticky;
  bottom: var(--sticky-offset, 0px);
  padding-bottom: env(safe-area-inset-bottom);
}
.SaveBar[data-hidden] {
  visibility: hidden;
  translate: 0 100%;
}
@media (prefers-reduced-motion: no-preference) {
  .SaveBar {
    transition:
      translate 0.2s,
      visibility 0.2s;
  }
}
```

Over a [Bottom Navigation](bottom-navigation), set `bottom: var(--bottom-navigation-height)`.
