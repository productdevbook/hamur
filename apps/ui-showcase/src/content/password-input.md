# PasswordInput

## Intro

A password field with a button that shows the password as text and hides it again. `Root` holds whether the password is shown, `visible` or `defaultVisible`, and calls `onVisibleChange` before it changes; `Input` is the field, and `Toggle` the button beside it, with an `Indicator` inside for the eye and the eye-off icons, swapped in CSS on `data-visible`. There is no label part: put the Root in a Field, and `Field.Label`, `Field.Description` and `Field.Error` name and describe the `Input` as they do any control.

The `Input` is a Field control, so its value, `name`, `required`, the minimum length and the rest of an input's attributes work as on `Input`, and the value is submitted in both states. Its type is written by the component, `password` or `text`; `autoComplete` is `current-password` unless you set it, and a sign-up or change form sets `new-password`. The caret and the selection are kept when the type changes, and a pointer press on the button leaves focus in the field. The password is hidden again when its form is submitted or reset, and when the page comes back from the back-forward cache, each through `onVisibleChange` with its own reason, so a controlled Root can refuse it. A strength meter, a requirements list or a confirm field are not parts: the new-password example builds them from a Meter, `Field.Description` and `Field.Error`.

## Pattern

A toggle button (aria-pressed) beside a password input

## Keyboard

| Keys             | Does                                                                    | Part   | Test                                                                                                                               |
| ---------------- | ----------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `Tab`            | Moves from the field to the button, which is always a Tab stop          | Toggle | `../behavior-tests/src/password-input/PasswordInputToggle.test.tsx` "is reached by Tab from the Input"                             |
| `Enter`, `Space` | Shows or hides the password and leaves focus on the button              | Toggle | `../behavior-tests/src/password-input/PasswordInputToggle.test.tsx` "reveals on $name and leaves focus on the Toggle"              |
| `Enter`          | In the field, submits its form, which hides the password before sending | Input  | `../behavior-tests/src/password-input/PasswordInputInput.test.tsx` "passes the value to onFormSubmit and hides on the Form submit" |

## Accessibility

| Part      | Sets                                                                                                                           | So that                                                                                                         |
| --------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Input     | `type="password"` or `"text"`, `autocomplete`, `autocapitalize="off"`, `spellcheck="false"`; no name of its own                | the field is named by its `Field.Label`, password managers fill it, and the text is not sent to a spell checker |
| Toggle    | a `button` of type `button` with `aria-pressed`, `aria-controls` the Input's id, and the fixed name "Show password" (`labels`) | readers say "Show password, toggle button, pressed" or "not pressed"; the name does not flip with the state     |
| Indicator | `aria-hidden="true"`, always mounted                                                                                           | the icons are not read beside the button's name                                                                 |
| Root      | a `div` with `data-visible` and `data-disabled`; `disabled` disables the Input and the Toggle                                  | the field and its button cannot disagree; a read-only Input still lets the password be shown                    |

- Name: give the Toggle an `aria-label` or `aria-labelledby` to replace "Show password"; a button with visible text sets `labels` to contain that text and keeps it the same in both states (WCAG 2.5.3).
- Announcement: there is no live region; `aria-pressed` reports the state on NVDA and JAWS. How VoiceOver reads the change has not been tested by hand.
- Target size: the examples draw the button at 24 by 24 CSS px, the minimum of WCAG 2.5.8, inside the field's 40 px height.
- Accessible authentication (WCAG 3.3.8): the value is never blocked from paste or password managers, and `autoComplete` names the field for them.
- Server rendering: the server writes the final type, `aria-pressed` and `aria-controls`; the button stays hidden (`visibility: hidden`) until the page is hydrated, so it is never a button that does nothing.

## Focus order

1. The field, then the button: the Toggle is always in the Tab order and nothing takes it out.
2. A pointer press on the button keeps focus in the field, with its caret and selection, and focuses the field when it was not focused; a key press leaves focus on the button.
3. Nothing takes focus on mount or when the password is hidden by a submit or a reset.

## Or something else

| Component              | Pick it when                                               |
| ---------------------- | ---------------------------------------------------------- |
| [Input](input)         | the value is not a secret, or it never needs to be shown   |
| [OTP Field](otp-field) | the secret is a short code typed one character per box     |
| [Field](field)         | a label, a description and errors around any other control |

## Examples

| Example        | How                                                                                                                                                                                    |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`         | A password in a Field with a label and a description; the Toggle holds an Indicator with an eye and an eye-off icon, swapped on `data-visible`.                                        |
| `controlled`   | A controlled `visible` on the Root, changed by the Toggle and by a checkbox beside the field; the state is shown below.                                                                |
| `new-password` | A sign-up Form: `autoComplete="new-password"`, `required` and a minimum length, a Meter and `Field.Description` for the strength, `Field.Error` on submit; sending hides the password. |

## Animation

PasswordInput has nothing to animate: the type changes at once, and the icons swap on `data-visible`. A transition on the Indicator's icons, such as a fade, is the app's CSS.
