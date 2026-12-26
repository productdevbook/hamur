# Field

A form control with its label, description and error, wired together.

## Usage

Wrap a control in `Field` with a `FieldLabel`, a `FieldDescription` and a `FieldError`; the Field labels the control, describes it and shows the error when it is invalid. `FieldSet` and `FieldLegend` group fields, `FieldGroup` stacks them.

Wrap each choice and its label in `FieldItem` inside `Field`. For custom feedback, render `<FieldValidity>{({ validity }) => validity.valueMissing && "Required"}</FieldValidity>`.

## Examples

| Example | Shows                                |
| ------- | ------------------------------------ |
| Default | Payment method, billing address and comments. |
