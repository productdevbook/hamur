# ToggleGroup

## Intro

Provides a shared state to a series of toggle buttons. One toggle is pressed at a time unless `multiple` is on, and arrow keys move between them.

A group that saves to a server takes `valueChangeAction`: an async function called after `onValueChange` with the new value and the same details, plus a `signal`. While its promise is pending, the group gets `data-pending` and its toggles show the new value. When it resolves, the value is kept; when it rejects or throws, the group shows the last confirmed value again and `onActionError` is called with the reason (without it, the browser's reportError gets it). A change made while one is pending waits for it, and a later change replaces the waiting one. `details.cancel()` in `onValueChange` stops the action. A controlled group shows its `value` prop again once nothing is pending, so update your state inside the action. In React the action runs inside a Transition (startTransition).

```tsx
<ToggleGroup
  defaultValue={[view]}
  valueChangeAction={async ([next], { signal }) => {
    const response = await fetch('/api/view', {
      method: 'PUT',
      body: JSON.stringify({ view: next }),
      signal,
    })
    if (!response.ok) throw new Error('Could not save.')
  }}
  onActionError={() => setError('Could not save. The group is back to its last saved value.')}
>
  <Toggle value="list">List</Toggle>
  <Toggle value="grid">Grid</Toggle>
</ToggleGroup>
```

## Pattern

Group of toggle buttons with roving focus

## Keyboard

| Keys                      | Does                                                                                                            | Part        | Test                                                                                                        |
| ------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------- |
| `ArrowRight`, `ArrowLeft` | Moves focus to the next or previous toggle (`ArrowDown` and `ArrowUp` when vertical; reversed in right-to-left) | ToggleGroup | `src/toggle-group/ToggleGroup.test.tsx` "$direction, orientation: $orientation moves focus with arrow keys" |
| `Home`                    | Moves focus to the first toggle                                                                                 | ToggleGroup | `src/toggle-group/ToggleGroup.test.tsx` "Home key moves focus to the first item"                            |
| `End`                     | Moves focus to the last toggle                                                                                  | ToggleGroup | `src/toggle-group/ToggleGroup.test.tsx` "End key moves focus to the last item"                              |
| `Enter`, `Space`          | Presses or releases the focused toggle                                                                          | ToggleGroup | `src/toggle-group/ToggleGroup.test.tsx` "key: $key toggles the pressed state"                               |

## Accessibility

| Part        | Sets                                  | So that                                                    |
| ----------- | ------------------------------------- | ---------------------------------------------------------- |
| ToggleGroup | `role="group"`                        | the toggles are read as one set; name it with `aria-label` |
| ToggleGroup | one toggle in the tab order at a time | the group is a single tab stop                             |

- Pending sets no `aria-busy` and announces nothing, and a pending group stays focusable and operable.
- A rejected action rolls the group back, which a screen reader reads as a plain state change. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. The group is one tab stop.
2. Arrow keys, `Home` and `End` move between toggles; with `loopFocus` the arrows wrap at the ends.

## Or something else

Pick by what the buttons stand for.

| Component                 | Pick it when                                    |
| ------------------------- | ----------------------------------------------- |
| [RadioGroup](radio-group) | one value is chosen in a form                   |
| [Tabs](tabs)              | each button shows a different panel             |
| [Toolbar](toolbar)        | the group sits among other buttons and controls |

## Examples

| Example    | How                                                             |
| ---------- | --------------------------------------------------------------- |
| `hero`     | Three text-alignment toggles; pressing one releases the others. |
| `multiple` | `multiple` lets more than one toggle stay pressed.              |

## Animation

ToggleGroup has no open or close state to animate; style `data-orientation` and `data-disabled` directly.
