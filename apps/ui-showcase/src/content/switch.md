# Switch

## Intro

A control that indicates whether a setting is on or off. It renders its own element and a hidden native checkbox beside it, so it submits with a form.

A switch that saves to a server takes `checkedChangeAction`: an async function called after `onCheckedChange` with the new value and the same details, plus a `signal`. While its promise is pending, the switch shows the new value, Root and Thumb get `data-pending`, and the hidden input submits the new value. When it resolves, the value is kept; when it rejects or throws, the switch shows the last confirmed value again and `onActionError` is called with the reason (without it, the browser's reportError gets it). A change made while one is pending waits for it, and a later change replaces the waiting one. `details.cancel()` in `onCheckedChange` stops the action. A controlled switch shows its `checked` prop again once nothing is pending, so update your state inside the action. In React the action runs inside a Transition (startTransition).

```tsx
<Switch.Root
  defaultChecked={settings.email}
  checkedChangeAction={async (checked, { signal }) => {
    const response = await fetch('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify({ email: checked }),
      signal,
    })
    if (!response.ok) throw new Error('Could not save the setting.')
  }}
  onActionError={() => setError('Could not save. The switch is back to its last saved value.')}
>
  <Switch.Thumb />
</Switch.Root>
```

## Pattern

Switch

## Keyboard

| Keys             | Does                       | Part | Test                                                                   |
| ---------------- | -------------------------- | ---- | ---------------------------------------------------------------------- |
| `Enter`, `Space` | Turns the switch on or off | Root | `src/switch/root/SwitchRoot.test.tsx` "can be activated with $key key" |

## Accessibility

| Part  | Sets                                                                             | So that                                                            |
| ----- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Root  | `role="switch"`, `aria-checked`                                                  | a screen reader reads it as a switch and whether it is on          |
| Root  | `aria-readonly`, `aria-required` from `readOnly` and `required`                  | the constraints are announced                                      |
| Root  | `aria-labelledby` to an associated label                                         | a `<label>` or Field label names the switch                        |
| Root  | a hidden `<input type="checkbox">` with `aria-hidden="true"` and `tabindex="-1"` | the form gets the value without a second control to read or tab to |
| Thumb | renders a `<span>`                                                               | the moving part is decoration; the state is on Root                |
| Root  | `aria-checked` and the hidden input follow the new value while pending           | the change is announced at once, as any state change               |

- A native `<label>`, around the switch or pointing at it with `for`, names the default Root after it mounts, so the server's HTML has no name yet. For a name in the server's HTML, set `nativeButton` and render Root as a `<button>`, which the label names by itself, or set `aria-label`.
- Pending sets no `aria-busy` and announces nothing, and a pending switch stays focusable and operable.
- A rejected action rolls the switch back, which a screen reader reads as a plain state change. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. Root is one tab stop. The hidden input is skipped.

## Or something else

Pick by when the change takes effect.

| Component                 | Pick it when                                                   |
| ------------------------- | -------------------------------------------------------------- |
| [Checkbox](checkbox)      | the choice is submitted later with a form, or is one of a list |
| [Toggle](toggle)          | the control is a button that stays pressed, such as Bold       |
| [RadioGroup](radio-group) | there are more than two options                                |

## Examples

| Example  | How                                                                                                                                                             |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A switch with a sliding Thumb inside a `<label>`.                                                                                                               |
| `form`   | Two switches in a `<form>`: `name` and `value` submit the on state, `uncheckedValue` sends "off" for one, and the other sends nothing when off.                 |
| `action` | `checkedChangeAction` with a 700 ms save: the switch shows the new value with `data-pending`, and a failing save puts it back and writes the error in an alert. |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .Thumb {
    transition: translate 150ms ease;
  }
}

.Thumb[data-checked] {
  translate: 14px 0;
}
```

With reduced motion the thumb jumps to its new side.

A pending indicator that appears only when the save takes a while, so a fast request does not flicker:

```css
.Root[data-pending] .Spinner {
  animation: show 0s steps(1) 400ms both;
}

@keyframes show {
  from {
    visibility: hidden;
  }
}
```
