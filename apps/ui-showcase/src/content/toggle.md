# Toggle

## Intro

A two-state button that can be on or off. It is a native `<button>` that stays pressed, alone or inside a ToggleGroup.

A toggle that saves to a server takes `pressedChangeAction`: an async function called after `onPressedChange` with the new value and the same details, plus a `signal`. While its promise is pending, the toggle shows the new value and gets `data-pending`. When it resolves, the value is kept; when it rejects or throws, the toggle shows the last confirmed value again and `onActionError` is called with the reason (without it, the browser's reportError gets it). A change made while one is pending waits for it, and a later change replaces the waiting one. `details.cancel()` in `onPressedChange` stops the action. A controlled toggle shows its `pressed` prop again once nothing is pending, so update your state inside the action. In React the action runs inside a Transition (startTransition).

```tsx
<Toggle
  defaultPressed={bookmarked}
  pressedChangeAction={async (pressed, { signal }) => {
    const response = await fetch('/api/bookmark', { method: pressed ? 'PUT' : 'DELETE', signal })
    if (!response.ok) throw new Error('Could not save.')
  }}
  onActionError={() => setError('Could not save. The toggle is back to its last saved state.')}
>
  Bookmark
</Toggle>
```

## Pattern

Toggle button

## Keyboard

Toggle has no keys of its own; as a native `<button>` it takes `Enter` and `Space` from the browser.

## Accessibility

| Part   | Sets                                            | So that                                     |
| ------ | ----------------------------------------------- | ------------------------------------------- |
| Toggle | `aria-pressed` from `pressed`                   | a screen reader says whether it is on       |
| Toggle | renders a `<button>` while `nativeButton` is on | it is reached and activated like any button |

- Pending sets no `aria-busy` and announces nothing, and a pending toggle stays focusable and operable.
- A rejected action rolls the toggle back, which a screen reader reads as a plain state change. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. Toggle is one tab stop; inside a ToggleGroup the group decides which toggle takes it.

## Or something else

Pick by what the state means.

| Component                   | Pick it when                                     |
| --------------------------- | ------------------------------------------------ |
| [Switch](switch)            | the control turns a setting on or off right away |
| [Checkbox](checkbox)        | the choice is part of a form                     |
| [ToggleGroup](toggle-group) | several toggles share one value                  |

## Examples

| Example      | How                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `hero`       | A "Favorite" icon button with an `aria-label` that fills when pressed.                                                          |
| `controlled` | `pressed` from state: a Mute toggle and an Unmute button change the same value.                                                 |
| `action`     | `pressedChangeAction` where every second save fails: the toggle shows the new state while pending and goes back on the failure. |

## Animation

Toggle has no open or close state to animate; style `data-pressed` and `data-disabled` directly.
