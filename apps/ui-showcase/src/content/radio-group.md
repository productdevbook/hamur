# RadioGroup

## Intro

Provides shared state to a series of radio buttons: one `value`, one `name` for the form, and arrow-key movement between them.

A group that saves to a server takes `valueChangeAction`: an async function called after `onValueChange` with the new value and the same details, plus a `signal`. While its promise is pending, the group gets `data-pending` and its radios show the new value. When it resolves, the value is kept; when it rejects or throws, the group shows the last confirmed value again and `onActionError` is called with the reason (without it, the browser's reportError gets it). A change made while one is pending waits for it, and a later change replaces the waiting one. `details.cancel()` in `onValueChange` stops the action. A controlled group shows its `value` prop again once nothing is pending, so update your state inside the action. In React the action runs inside a Transition (startTransition).

```tsx
<RadioGroup
  defaultValue={plan}
  valueChangeAction={async (next, { signal }) => {
    const response = await fetch('/api/plan', {
      method: 'PUT',
      body: JSON.stringify({ plan: next }),
      signal,
    })
    if (!response.ok) throw new Error('Could not save.')
  }}
  onActionError={() => setError('Could not save. The group is back to its last saved plan.')}
>
  <Radio.Root value="free" />
  <Radio.Root value="pro" />
</RadioGroup>
```

## Pattern

Radio group

## Keyboard

| Keys                                              | Does                                               | Part       | Test                                                                                      |
| ------------------------------------------------- | -------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------- |
| `ArrowDown`, `ArrowUp`, `ArrowLeft`, `ArrowRight` | Moves to the next or previous radio and selects it | RadioGroup | `src/radio-group/RadioGroup.test.tsx` "should automatically select radio upon navigation" |
| `Space`                                           | Selects the focused radio                          | RadioGroup | `src/radio-group/RadioGroup.test.tsx` "should select an item with Space on keyup"         |
| `Enter`                                           | Does not select, as with native radios             | RadioGroup | `src/radio-group/RadioGroup.test.tsx` "should not select an item with Enter"              |
| `Tab`                                             | Leaves the group in one step                       | RadioGroup | `src/radio-group/RadioGroup.test.tsx` "moves focus with arrow keys and Tab"               |

## Accessibility

| Part       | Sets                                                                                         | So that                               |
| ---------- | -------------------------------------------------------------------------------------------- | ------------------------------------- |
| RadioGroup | `role="radiogroup"`                                                                          | the radios are announced as one set   |
| RadioGroup | `aria-labelledby` to the Field label or the Fieldset legend                                  | the set is read with its question     |
| RadioGroup | `aria-disabled`, `aria-readonly`, `aria-required` from `disabled`, `readOnly` and `required` | the group's constraints are announced |

- Pending sets no `aria-busy` and announces nothing, and a pending group stays focusable and operable.
- A rejected action rolls the group back, which a screen reader reads as a plain state change. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. The group is one tab stop: the checked radio, or the first one.
2. Arrow keys move focus and the selection together.

## Or something else

Pick by how many options can be chosen.

| Component                       | Pick it when                                        |
| ------------------------------- | --------------------------------------------------- |
| [CheckboxGroup](checkbox-group) | several options can be chosen                       |
| [Select](select)                | the options are many, or space is short             |
| [ToggleGroup](toggle-group)     | the options are buttons in a row, such as alignment |
| [Tabs](tabs)                    | the choice switches which panel is shown            |

## Examples

| Example | How                                                                                                                             |
| ------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `hero`  | Three labeled radios; the group is named through `aria-labelledby`.                                                             |
| `cards` | Each radio is a card with a title and a detail line inside one `<label>`; `:has([data-checked])` marks the chosen card.         |
| `form`  | `name` and `defaultValue` in a `<form>`: the checked radio submits `size=m`, and a disabled radio is skipped by the arrow keys. |

## Animation

RadioGroup has nothing to animate itself; animate each radio's Indicator.
