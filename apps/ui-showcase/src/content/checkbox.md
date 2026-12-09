# Checkbox

## Intro

An easily stylable checkbox. It renders its own element for the box and a hidden native input beside it, so it submits with a form and works with a `<label>`.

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

| Example | How                                                     |
| ------- | ------------------------------------------------------- |
| `hero`  | A checkbox inside a `<label>` with a tick in Indicator. |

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
