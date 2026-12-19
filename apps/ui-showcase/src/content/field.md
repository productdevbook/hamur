# Field

## Intro

Labels and validates a form control. Field.Root connects a label, a description and an error message to the control inside it, which can be Control or any Base UI input.

## Pattern

Labeled form field with a description and an error message

## Keyboard

Field adds no keys; the control inside keeps its own. Pressing `Enter` in a form still submits it, and the field validates first.

## Accessibility

| Part    | Sets                                                                                           | So that                                                              |
| ------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Label   | a `<label>` tied to the control, or `aria-labelledby` on the control when `nativeLabel` is off | the control is read with its name, and clicking the label focuses it |
| Control | `aria-describedby` to Description and Error                                                    | the hint and the error are read with the control                     |
| Control | `aria-invalid="true"` when validation fails                                                    | a screen reader says the value is not accepted                       |
| Error   | renders only while there is an error to show                                                   | an empty error is never announced                                    |
| Item    | groups one checkbox or radio with its own label and description                                | each option in a group is named on its own                           |

## Focus order

1. Control is the field's tab stop; Label, Description and Error are not focusable.
2. When a form is submitted with errors, focus moves to the first invalid control (Form).

## Or something else

Pick by what you are labeling.

| Component            | Pick it when                                                         |
| -------------------- | -------------------------------------------------------------------- |
| [Fieldset](fieldset) | several fields share one legend                                      |
| [Form](form)         | fields need consolidated errors, such as errors returned by a server |
| [Input](input)       | only a styled input is needed, and Field is around it already        |

## Examples

| Example            | How                                                                                                                                                  |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`             | A text field with a label, a description and an error that shows after validation.                                                                   |
| `async-validation` | An async `validate` with `validationMode="onChange"` and a `validationDebounceTime` of 200: a taken username shows its error once the check returns. |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .Error {
    transition: opacity 150ms;
  }
}

.Error[data-starting-style],
.Error[data-ending-style] {
  opacity: 0;
}
```

With reduced motion there is no transition, and the error appears and disappears at once: Base UI waits only for animations that run.
