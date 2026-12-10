# Number Field

A field for a number, with buttons to step it up and down.

## Usage

`NumberFieldGroup` holds the decrement button, the input and the increment button; `NumberFieldScrubArea` lets the reader drag its label to change the value. `min`, `max`, `step` and the format are the headless Number Field's.

## Examples

| Example | Shows                     |
| ------- | ------------------------- |
| Default | A quantity with steppers. |

## Notes

shadcn/ui has no Number Field, so this item takes Base UI's component ID as its slug and one name per Base UI part. Its group is drawn as an Input Group's box, its input as an Input's text, and its steppers as ghost buttons.
