# Separator

## Intro

A separator element accessible to screen readers: a line between groups of content that is also announced as a break.

## Pattern

Separator (not focusable)

## Keyboard

Separator takes no focus and has no keys.

## Accessibility

| Part      | Sets                                  | So that                                            |
| --------- | ------------------------------------- | -------------------------------------------------- |
| Separator | `role="separator"`                    | a screen reader announces the break between groups |
| Separator | `aria-orientation` from `orientation` | the break is read as horizontal or vertical        |

## Focus order

1. Separator is not focusable; focus passes over it.

## Or something else

Pick by where the line sits.

| Component          | Pick it when                                                           |
| ------------------ | ---------------------------------------------------------------------- |
| [Toolbar](toolbar) | the line divides groups of buttons in a toolbar; use its own Separator |
| [Menu](menu)       | the line divides groups of items in a menu; use its own Separator      |

## Examples

| Example    | How                                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`     | A vertical line between links in a row.                                                                                                                 |
| `labelled` | Two separators around the word "or", between a passkey button and a sign-in link button; both lines keep `role="separator"` and the word is plain text. |

## Animation

Separator has no state to animate.
