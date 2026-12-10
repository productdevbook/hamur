# ProgressGroup

## Intro

Shows the stages of one task on a single bar, such as uploading, processing and publishing a video. `value` is an array of amounts, each out of `max`, or `null` while the amounts are unknown; the segments are drawn one after another along the track, and the total is shown as text.

Each stage is an `Item`, a `progressbar` with its own name and value, and the `Item`s together are the legend: a screen reader reads each one, while the segments are only drawn. Keep one `Item` per value, and hide them visually rather than with `display: none` where no legend shows. Every part carries `[data-progressing]`, `[data-complete]` once the total reaches `max`, or `[data-indeterminate]` while `value` is `null`. For one value, use a [Progress](progress).

## Pattern

Group of progress bars (`role="group"` around one `progressbar` per stage)

## Keyboard

ProgressGroup takes no focus and has no keys of its own.

## Accessibility

| Part      | Sets                                                                                                              | So that                                                                |
| --------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Root      | `role="group"`, `aria-labelledby` to Label                                                                        | the stages are read as one named task                                  |
| Item      | `role="progressbar"`, `aria-valuemin="0"`, `aria-valuemax`, `aria-valuenow` (left out while the value is unknown) | a screen reader reads how far each stage is, or that it is in progress |
| Item      | `aria-valuetext` from `format`, `getAriaValueText` or `aria-valuetext`, `aria-labelledby` to ItemLabel            | each stage is read with its name and as written, such as "40%"         |
| Value     | the formatted total as text                                                                                       | the progress of the whole task is read in place                        |
| ItemValue | `aria-hidden="true"`                                                                                              | the visible number is not read twice                                   |

- Announcements: the group writes no live region. NVDA reports each progress bar that changes, so a task that updates often reads quieter as one [Progress](progress) for the total with the stages in text; say when the task finishes with a [Toast](toast) (WCAG 4.1.3).
- Colour: the name and value of each stage are text in its `Item` (WCAG 1.4.1); part adjacent segments with a gap or a 3:1 contrast (1.4.11), and outline them under `forced-colors: active`.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the group and its progress bars has not been tested by hand.

## Focus order

1. ProgressGroup is not focusable; focus passes over it.

## Or something else

Pick by what the numbers mean.

| Component                 | Pick it when                                                     |
| ------------------------- | ---------------------------------------------------------------- |
| [Progress](progress)      | the task has one value                                           |
| [MeterGroup](meter-group) | the values are measurements, not progress toward an end          |
| [Toast](toast)            | the person should hear when the task finishes, wherever they are |

## Examples

| Example         | How                                                                                     |
| --------------- | --------------------------------------------------------------------------------------- |
| `hero`          | A video published in three stages, each filling its share of the bar until complete.    |
| `indeterminate` | A backup whose amounts are unknown until scanning finishes; the track animates instead. |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .Indicator {
    transition: width 200ms;
  }
  .Track[data-indeterminate] {
    animation: stripes 1.2s linear infinite;
  }
}
```

While indeterminate the indicators have no size, so animate the track. With reduced motion the segments jump to their new sizes and the stripes stand still (WCAG 2.2.2).
