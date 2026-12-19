# Progress

## Intro

Displays the status of a task that takes a long time, such as an upload or an export. Leave `value` empty while the amount of work is unknown.

## Pattern

Progress bar

## Keyboard

Progress takes no focus and has no keys of its own.

## Accessibility

| Part  | Sets                                                                                                          | So that                                                              |
| ----- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Root  | `role="progressbar"`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow` (left out while the value is unknown) | a screen reader reads how far the task is, or that it is in progress |
| Root  | `aria-valuetext` from `format`, `getAriaValueText` or `aria-valuetext`                                        | the value is read as written, such as "40%"                          |
| Root  | `aria-labelledby` to Label                                                                                    | the bar is read with its name                                        |
| Value | `aria-hidden="true"`                                                                                          | the visible number is not read twice                                 |

## Focus order

1. Progress is not focusable; focus passes over it.

## Or something else

Pick by what the number means.

| Component      | Pick it when                                                     |
| -------------- | ---------------------------------------------------------------- |
| [Meter](meter) | the value is a measurement, not progress toward an end           |
| [Toast](toast) | the person should hear when the task finishes, wherever they are |

## Examples

| Example  | How                                                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A labeled export bar that fills as the value grows.                                                                                               |
| `upload` | A file upload that a timer advances by 10 every 250 ms: Start, Pause, Resume and Restart on one button, `data-complete` at 100 and a status line. |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .Indicator {
    transition: width 500ms;
  }
}

.Indicator[data-indeterminate] {
  width: 30%;
}
```

With reduced motion the indicator jumps to the new value.
