# Checkbox

## Intro

An easily stylable checkbox. It renders its own element for the box and a hidden native input beside it, so it submits with a form and works with a `<label>`.

A checkbox that saves to a server takes `checkedChangeAction`: an async function called after `onCheckedChange` with the new value and the same details, plus a `signal`. While its promise is pending, the checkbox shows the new value, Root and Indicator get `data-pending`, and the hidden input submits the new value. When it resolves, the value is kept; when it rejects or throws, the checkbox shows the last confirmed value again and `onActionError` is called with the reason (without it, the browser's reportError gets it). A change made while one is pending waits for it, and a later change replaces the waiting one. `details.cancel()` in `onCheckedChange` stops the action. A controlled checkbox shows its `checked` prop again once nothing is pending, so update your state inside the action. In React the action runs inside a Transition (startTransition).

```tsx
<Checkbox.Root
  defaultChecked={settings.newsletter}
  checkedChangeAction={async (checked, { signal }) => {
    const response = await fetch('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify({ newsletter: checked }),
      signal,
    })
    if (!response.ok) throw new Error('Could not save.')
  }}
  onActionError={() => setError('Could not save. The checkbox is back to its last saved value.')}
>
  <Checkbox.Indicator />
</Checkbox.Root>
```

## Pattern

Checkbox (two-state, or mixed with `indeterminate`)

## Keyboard

| Keys    | Does                                                                                 | Part | Test                                                                                             |
| ------- | ------------------------------------------------------------------------------------ | ---- | ------------------------------------------------------------------------------------------------ |
| `Space` | Checks or unchecks the box                                                           | Root | `src/checkbox/root/CheckboxRoot.test.tsx` "can be activated with Space key"                      |
| `Enter` | Does not toggle; submits the form the checkbox belongs to, as a native checkbox does | Root | `src/checkbox/root/CheckboxRoot.test.tsx` "submits the form when Enter is pressed while focused" |

## Accessibility

| Part      | Sets                                                                             | So that                                                            |
| --------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Root      | `role="checkbox"`, `aria-checked` (`"mixed"` while `indeterminate`)              | a screen reader reads it as a checkbox and its state               |
| Root      | `aria-readonly`, `aria-required` from `readOnly` and `required`                  | the constraints are announced                                      |
| Root      | `aria-labelledby` to an associated label                                         | a `<label>` or Field.Label names the checkbox                      |
| Root      | a hidden `<input type="checkbox">` with `aria-hidden="true"` and `tabindex="-1"` | the form gets the value without a second control to read or tab to |
| Indicator | renders a `<span>` with your mark                                                | the tick is decoration; the state is on Root                       |

- A native `<label>`, around the checkbox or pointing at it with `for`, names the default Root after it mounts, so the server's HTML has no name yet. For a name in the server's HTML, set `nativeButton` and render Root as a `<button>`, which the label names by itself, or set `aria-label`.
- Pending sets no `aria-busy` and announces nothing, and a pending checkbox stays focusable and operable.
- A rejected action rolls the checkbox back, which a screen reader reads as a plain state change. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. Root is one tab stop. The hidden input is skipped.

## Or something else

Pick by what the choice does.

| Component                       | Pick it when                                                       |
| ------------------------------- | ------------------------------------------------------------------ |
| [Switch](switch)                | the choice turns a setting on or off and takes effect at once      |
| [CheckboxGroup](checkbox-group) | several checkboxes share one value, or a parent checks all of them |
| [RadioGroup](radio-group)       | only one of several options can be chosen                          |
| [Toggle](toggle)                | the control is a pressed button rather than a box                  |

## Examples

| Example         | How                                                                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`          | A checkbox inside a `<label>` with a tick in Indicator.                                                                                           |
| `indeterminate` | A Select all checkbox over three controlled ones: `indeterminate` while some are ticked, `aria-checked="mixed"`, and one press ticks all or none. |
| `form`          | Three checkboxes with the same `name` and a `value` each: the form gets one `topics=value` entry per ticked box.                                  |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .Indicator {
    transition: opacity 100ms;
  }
}

.Indicator[data-starting-style],
.Indicator[data-ending-style] {
  opacity: 0;
}
```

With reduced motion there is no transition, and the tick appears and disappears at once: Base UI waits only for animations that run.
