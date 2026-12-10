# CheckboxGroup

## Intro

Provides shared state to a series of checkboxes: one array `value` for all of them, and an optional parent checkbox that checks or clears them together.

## Pattern

Group of checkboxes

## Keyboard

Each checkbox keeps its own keys (`Space` toggles it); the group adds none.

## Accessibility

| Part          | Sets                                                                 | So that                                              |
| ------------- | -------------------------------------------------------------------- | ---------------------------------------------------- |
| CheckboxGroup | `role="group"`                                                       | the checkboxes are announced as one set              |
| CheckboxGroup | `aria-labelledby` to the Field label around it                       | the set is read with its name                        |
| CheckboxGroup | `aria-controls` on the parent checkbox, listing the child checkboxes | a screen reader knows which boxes the parent changes |

## Focus order

1. Each checkbox is its own tab stop, in document order; the group adds none.

## Or something else

Pick by how many options can be chosen.

| Component                   | Pick it when                                               |
| --------------------------- | ---------------------------------------------------------- |
| [RadioGroup](radio-group)   | exactly one option can be chosen                           |
| [ToggleGroup](toggle-group) | the options are buttons in a row, such as formatting tools |
| [Select](select)            | the list is long and several choices fit in a dropdown     |

## Examples

| Example  | How                                                                                           |
| -------- | --------------------------------------------------------------------------------------------- |
| `hero`   | Three checkboxes share one array value.                                                       |
| `parent` | `allValues` and a parent checkbox check or clear every child; the parent is mixed in between. |
| `nested` | A parent checkbox controls a nested group of parents and children.                            |

## Animation

CheckboxGroup has nothing to animate itself; animate each checkbox's Indicator.
