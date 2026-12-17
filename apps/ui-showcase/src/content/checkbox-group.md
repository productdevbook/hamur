# CheckboxGroup

## Intro

Provides shared state to a series of checkboxes: one array `value` for all of them, and an optional parent checkbox that checks or clears them together.

A group that saves to a server takes `valueChangeAction`: an async function called after `onValueChange` with the new value and the same details, plus a `signal`. While its promise is pending, the group gets `data-pending` and its checkboxes show the new value. When it resolves, the value is kept; when it rejects or throws, the group shows the last confirmed value again and `onActionError` is called with the reason (without it, the browser's reportError gets it). A change made while one is pending waits for it, and a later change replaces the waiting one. `details.cancel()` in `onValueChange` stops the action. A controlled group shows its `value` prop again once nothing is pending, so update your state inside the action. In React the action runs inside a Transition (startTransition).

```tsx
<CheckboxGroup
  defaultValue={settings.channels}
  valueChangeAction={async (value, { signal }) => {
    const response = await fetch('/api/channels', {
      method: 'PUT',
      body: JSON.stringify(value),
      signal,
    })
    if (!response.ok) throw new Error('Could not save.')
  }}
  onActionError={() => setError('Could not save. The boxes are back to their last saved values.')}
>
  <Checkbox.Root value="email" />
  <Checkbox.Root value="sms" />
</CheckboxGroup>
```

## Pattern

Group of checkboxes

## Keyboard

Each checkbox keeps its own keys (`Space` toggles it); the group adds none.

## Accessibility

| Part          | Sets                                                                 | So that                                              |
| ------------- | -------------------------------------------------------------------- | ---------------------------------------------------- |
| CheckboxGroup | `role="group"`                                                       | the checkboxes are announced as one set              |
| CheckboxGroup | `aria-labelledby` to the Field label around it                       | the set is read with its name                        |
| CheckboxGroup | `aria-controls` on the parent checkbox, listing the child checkboxes | a screen reader knows which boxes the parent changes |

- Pending sets no `aria-busy` and announces nothing, and a pending group stays focusable and operable.
- A rejected action rolls the group back, which a screen reader reads as a plain state change. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. Each checkbox is its own tab stop, in document order; the group adds none.

## Or something else

Pick by how many options can be chosen.

| Component                   | Pick it when                                               |
| --------------------------- | ---------------------------------------------------------- |
| [RadioGroup](radio-group)   | exactly one option can be chosen                           |
| [ToggleGroup](toggle-group) | the options are buttons in a row, such as formatting tools |
| [Select](select)            | the list is long and several choices fit in a dropdown     |

## Examples

| Example  | How                                                                                           |
| -------- | --------------------------------------------------------------------------------------------- |
| `hero`   | Three checkboxes share one array value.                                                       |
| `parent` | `allValues` and a parent checkbox check or clear every child; the parent is mixed in between. |
| `nested` | A parent checkbox controls a nested group of parents and children.                            |

## Animation

CheckboxGroup has nothing to animate itself; animate each checkbox's Indicator.
