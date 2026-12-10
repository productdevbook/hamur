# Password Input

A password field with a button that shows or hides what was typed.

## Usage

Put a `PasswordInputInput` and a `PasswordInputToggle` inside a `PasswordInput`. The Toggle draws a `PasswordInputIndicator` with an eye while the password is hidden and a crossed eye while it is shown, unless it has content of its own. Name the field with a `Field` label or `aria-label`; the Toggle is named "Show password" and states whether the password is shown with `aria-pressed`. Visibility is `defaultVisible` or `visible` with `onVisibleChange` on the Root, and the Input and the Toggle take `disabled` from the Root or a `Field`. Inside a form, the password is hidden again on submit, on reset and when the page is restored from the back-forward cache. The caret and the selection, the focus rule and the autofill attributes come from the headless [Password Input](/docs/password-input).

## Examples

| Example | Shows                                                 |
| ------- | ----------------------------------------------------- |
| Default | A labelled password field with the Toggle at its end. |

## Notes

The Input is the [Input](/ui/components/input)'s with `pe-10` at its end so the text never runs under the Toggle, and without the reveal button Edge adds to a password field (`::-ms-reveal`). The Toggle is the [Button](/ui/components/button)'s ghost variant at the 24px `icon-xs` size, centered at the end of the Root, and stays a tab stop. This item takes Base UI's component ID as its slug and one name per Base UI part; shadcn has no password input.
