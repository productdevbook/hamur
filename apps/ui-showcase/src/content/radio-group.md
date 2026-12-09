# RadioGroup

## Intro

Provides shared state to a series of radio buttons: one `value`, one `name` for the form, and arrow-key movement between them.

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

| Example | How                                                                 |
| ------- | ------------------------------------------------------------------- |
| `hero`  | Three labeled radios; the group is named through `aria-labelledby`. |

## Animation

RadioGroup has nothing to animate itself; animate each radio's Indicator.
