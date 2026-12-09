# Fieldset

## Intro

A native fieldset with an easily stylable legend. It groups related fields under one name.

## Pattern

Group with a legend

## Keyboard

Fieldset takes no focus and adds no keys.

## Accessibility

| Part   | Sets                                                                     | So that                                                   |
| ------ | ------------------------------------------------------------------------ | --------------------------------------------------------- |
| Root   | renders a `<fieldset>`, `aria-labelledby` to Legend                      | the group is read with its legend                         |
| Legend | renders a `<div>` with an id                                             | the legend can be styled freely and still names the group |
| Root   | the native `disabled` attribute when disabled; a nested Root inherits it | every control inside is disabled with it                  |

## Focus order

1. Fieldset adds no tab stop; the controls inside keep their order.

## Or something else

Pick by what you are grouping.

| Component                       | Pick it when                                           |
| ------------------------------- | ------------------------------------------------------ |
| [Field](field)                  | one control needs a label, a description and an error  |
| [RadioGroup](radio-group)       | the group is a set of options of which one is chosen   |
| [CheckboxGroup](checkbox-group) | the group is a set of checkboxes with one shared value |

## Examples

| Example | How                            |
| ------- | ------------------------------ |
| `hero`  | A legend over two text fields. |

## Animation

Fieldset has no open or close state to animate; style `data-disabled` on Legend directly.
