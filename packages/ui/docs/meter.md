# Meter

A bar that shows a measurement within a known range, such as storage used.

## Usage

Pass `value` (0 to 100 by default, or set `min` and `max`). `Meter` renders its track and indicator itself after its children, as Progress does, so `MeterLabel` and `MeterValue` go inside it. Use a Meter for a level that can go up and down, and a [Progress](/ui/components/progress) for a task moving to its end. The `meter` role and its values come from the headless [Meter](/docs/meter).

## Examples

| Example | Shows                                   |
| ------- | --------------------------------------- |
| Default | Storage used, with its label and value. |

## Notes

shadcn/ui has no Meter, so this item takes Base UI's component ID as its slug and one name per Base UI part. Its look follows shadcn's Progress.
