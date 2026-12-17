# Form

## Intro

A native form element with consolidated error handling. It passes `errors` from a server to the matching fields and moves focus to the first invalid one on submit.

A form that saves to a server takes `submitAction`: an async function called after `onFormSubmit`, once validation passed, with the form values and their details, which carry a `signal`. While its promise is pending, the form gets `data-pending` and ignores further submits. Return `{ errors }` from it to show errors on the matching fields, as the `errors` prop does. When it rejects or throws, the form can be submitted again and `onActionError` is called with the reason (without it, the browser's reportError gets it). In React the action runs inside a Transition (startTransition).

## Pattern

Form

## Keyboard

Form adds no keys; `Enter` in a field submits it, as a native form does.

## Accessibility

| Part | Sets                                                         | So that                                                            |
| ---- | ------------------------------------------------------------ | ------------------------------------------------------------------ |
| Form | renders a `<form>`                                           | the browser's own submit, reset and autofill work                  |
| Form | moves focus to the first invalid field when a submit fails   | the person lands on the error to fix                               |
| Form | hands each entry of `errors` to the field with the same name | a server's error is read with its field, not elsewhere on the page |

- Pending sets no `aria-busy` and announces nothing; the fields stay focusable and editable.
- Errors the action returns are shown on their fields. A rejected action has no field to show it on. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. Form adds no tab stop; its fields keep document order.
2. A submit with errors moves focus to the first invalid field in document order.

## Or something else

Pick by what you are building.

| Component            | Pick it when                                       |
| -------------------- | -------------------------------------------------- |
| [Field](field)       | one control needs its label, description and error |
| [Fieldset](fieldset) | a part of the form needs one legend                |

## Examples

| Example       | How                                                               |
| ------------- | ----------------------------------------------------------------- |
| `hero`        | A form whose submit shows the server's errors next to the fields. |
| `form-action` | The form submits through a server function with the action state. |
| `zod`         | A Zod schema's field errors are passed to `errors` by field name. |

## Animation

Form has nothing to animate itself; animate each field's Error.
