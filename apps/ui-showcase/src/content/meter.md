# Meter

## Intro

A graphical display of a numeric value within a known range, such as disk usage or a password's strength. It shows a measurement, not progress.

## Pattern

Meter

## Keyboard

Meter takes no focus and has no keys of its own.

## Accessibility

| Part  | Sets                                                                   | So that                                          |
| ----- | ---------------------------------------------------------------------- | ------------------------------------------------ |
| Root  | `role="meter"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`      | a screen reader reads the value within its range |
| Root  | `aria-valuetext` from `format`, `getAriaValueText` or `aria-valuetext` | the value is read as written, such as "75%"      |
| Root  | `aria-labelledby` to Label                                             | the meter is read with its name                  |
| Value | `aria-hidden="true"`                                                   | the visible number is not read twice             |

## Focus order

1. Meter is not focusable; focus passes over it.

## Or something else

Pick by what the number means.

| Component            | Pick it when                                          |
| -------------------- | ----------------------------------------------------- |
| [Progress](progress) | the value is the progress of a task toward completion |
| [Slider](slider)     | the person sets the value                             |

## Examples

| Example | How                                             |
| ------- | ----------------------------------------------- |
| `hero`  | A labeled storage meter with its value as text. |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .Indicator {
    transition: width 500ms;
  }
}
```

With reduced motion the indicator jumps to the new value.
