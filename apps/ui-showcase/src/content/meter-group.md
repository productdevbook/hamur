# MeterGroup

## Intro

Shows several measurements that share one range on a single bar, such as storage used by apps, photos and the system. `value` is an array of amounts, each out of `max`; the segments are drawn one after another along the track, and the total is shown as text.

Each value is an `Item`, a `meter` with its own name and value, and the `Item`s together are the legend: a screen reader reads each one, while the segments are only drawn. Keep one `Item` per value, and hide them visually rather than with `display: none` where no legend shows. When the total passes `max`, the segments keep their proportions and fill the track, and every part gets `[data-overflow]`. For one value, use a [Meter](meter).

## Pattern

Group of meters (`role="group"` around one `meter` per value)

## Keyboard

MeterGroup takes no focus and has no keys of its own.

## Accessibility

| Part      | Sets                                                                                                   | So that                                                        |
| --------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| Root      | `role="group"`, `aria-labelledby` to Label                                                             | the values are read as one named group                         |
| Item      | `role="meter"`, `aria-valuemin="0"`, `aria-valuemax`, `aria-valuenow` (clamped to `max`)               | a screen reader reads each value within its range              |
| Item      | `aria-valuetext` from `format`, `getAriaValueText` or `aria-valuetext`, `aria-labelledby` to ItemLabel | each value is read with its name and as written, such as "20%" |
| Value     | the formatted total as text, unclamped                                                                 | the total is read in place, above the range of any one value   |
| ItemValue | `aria-hidden="true"`                                                                                   | the visible number is not read twice                           |

- Colour: the name and value of each segment are text in its `Item`, so the bar never relies on colour alone (WCAG 1.4.1). Part adjacent segments with a gap or a 3:1 contrast (1.4.11), and outline them under `forced-colors: active`, where backgrounds are not drawn.
- Segments: an `Indicator` takes no role and no text; text put in a segment repeats its `Item`. A tooltip on a segment is extra, since segments are not focusable.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the group and its meters has not been tested by hand.

## Focus order

1. MeterGroup is not focusable; focus passes over it.

## Or something else

Pick by what the numbers mean.

| Component                       | Pick it when                                          |
| ------------------------------- | ----------------------------------------------------- |
| [Meter](meter)                  | there is one value                                    |
| [ProgressGroup](progress-group) | the values are the stages of a task toward completion |

## Examples

| Example    | How                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------ |
| `hero`     | Storage used by apps, photos and the system, with the total and a legend; photos can be imported or deleted. |
| `overflow` | A monthly budget in dollars that a trip pushes past its limit, with the total marked by `[data-overflow]`.   |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .Indicator {
    transition: width 200ms;
  }
}
```

Each `Indicator` has `--meter-group-indicator-start` and `--meter-group-indicator-size` for layouts other than a row. With reduced motion the segments jump to their new sizes.
