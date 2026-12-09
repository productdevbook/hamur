# Segment Group

A bar of a few options of which the reader picks one, the chosen one drawn on a pill that slides to it.

## Usage

Put a `SegmentGroupIndicator` and one `SegmentGroupItem` per option inside `SegmentGroup`. Each Item has a `value` and its text as its name; the group holds the chosen one in `value` or `defaultValue`. Give the `SegmentGroup` a name (`aria-label`, `aria-labelledby`, or a Field label). Arrow keys move between the Items and check them, as in a radio group. `orientation`, `disabled`, `readOnly`, `required`, `name`, `form` and `onValueChange` come from the headless [Segment Group](/docs/segment-group). Use it for a choice that changes a view or a setting; for content panels that change with the choice, use [Tabs](/ui/components/tabs).

## Examples

| Example | Shows                                    |
| ------- | ---------------------------------------- |
| Default | A Day, Week and Month bar with Week set. |

## Notes

The chosen Item is marked by the pill as well as by its text colour (WCAG 1.4.1). The pill's border is at least 3:1 against the track in every preset theme, light and dark (WCAG 1.4.11), and in forced colours the pill takes the system highlight. Every Item is at least 24 by 24 CSS pixels (WCAG 2.5.8) and shows a focus ring (WCAG 2.4.7). The pill moves with a 200ms transition, none under `prefers-reduced-motion` or while the group resizes. A vertical group stacks its Items, each the full width. This item takes Base UI's component ID as its slug and one name per Base UI part.
