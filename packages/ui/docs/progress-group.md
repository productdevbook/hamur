# Progress Group

The stages of one task stacked on one bar, such as uploaded, processed and published, with a legend that names each one.

## Usage

Pass `value`, an array of amounts out of `max` (100 by default); `null` makes the whole group indeterminate. `ProgressGroup` renders only its children: a `ProgressGroupLabel` names the group, `ProgressGroupValue` shows the total, a `ProgressGroupTrack` holds one `ProgressGroupIndicator` per value, and one `ProgressGroupItem` per value, with a `ProgressGroupItemLabel` and a `ProgressGroupItemValue`, is the legend. `Indicator` and `Item` take the `index` of their value. Each Item is a `progressbar` that screen readers reach; keep one Item per value, visually hidden where no legend shows. Every part carries `data-progressing`, `data-complete` once the total reaches `max`, or `data-indeterminate`. The roles and values come from the headless [Progress Group](/docs/progress-group). For one value, use the [Progress](/ui/components/progress).

## Examples

| Example | Shows                                                          |
| ------- | -------------------------------------------------------------- |
| Default | An upload in three stages, with the total done and its legend. |

## Notes

The classes are Meter Group's: segments and legend dots in the primary colour, fading by `data-index`, a 2 px gap between segments, outlines under forced colours. While indeterminate the segments have no width, as Progress's indicator has none; style `[data-indeterminate]` to animate the track. This item takes Base UI's component ID as its slug.
