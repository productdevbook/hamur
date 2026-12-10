# Meter Group

Several measurements stacked on one bar, such as storage used by kind, with a legend that names each one.

## Usage

Pass `value`, an array of amounts out of `max` (100 by default). `MeterGroup` renders only its children: a `MeterGroupLabel` names the group, `MeterGroupValue` shows the total, a `MeterGroupTrack` holds one `MeterGroupIndicator` per value, and one `MeterGroupItem` per value, with a `MeterGroupItemLabel` and a `MeterGroupItemValue`, is the legend. `Indicator` and `Item` take the `index` of their value. Each Item is a `meter` that screen readers reach; the segments are drawn only, so keep one Item per value, visually hidden where no legend shows. When the total passes `max`, the segments keep their proportions and every part gets `data-overflow`. The roles and values come from the headless [Meter Group](/docs/meter-group). For one value, use the [Meter](/ui/components/meter).

## Examples

| Example | Shows                                                                   |
| ------- | ----------------------------------------------------------------------- |
| Default | Storage used by apps, photos and the system, with the total and legend. |

## Notes

Segments and legend dots take the primary colour, fading by `data-index`; colour a value with `className` on its Indicator and Item. The name and value of each segment are text in its Item, not colour alone (WCAG 1.4.1), adjacent segments are parted by a 2 px gap (1.4.11), and under forced colours, where backgrounds are not drawn, the segments and dots are outlined. This item takes Base UI's component ID as its slug.
