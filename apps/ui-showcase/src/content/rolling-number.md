# RollingNumber

## Intro

A formatted number, such as a price, a count or a score, whose digits move when the value changes. Only a place that differs moves, one step: the old digit leaves and the new one enters, up when the value grows and down when it shrinks. Screen readers and copying get the newest value as ordinary text, never the moving digits.

The platform alone is often enough. If the number does not have to move, `Intl.NumberFormat` in a `span` with `font-variant-numeric: tabular-nums` shows it without a component, and an [`output`](https://html.spec.whatwg.org/multipage/form-elements.html#the-output-element) announces the result of a calculation. RollingNumber is for the movement, and for keeping the text right while it happens. It owns no clock and counts through no values in between: a countdown or a stopwatch is a [Timer](timer), and a value within a range is a [Meter](meter).

`RollingNumber` is one part and takes no children. It draws the number and places nothing else.

| Prop | Default | |
| --- | --- | --- |
| `value` | required | The number to show. |
| `locale` | the runtime locale | As in `Intl.NumberFormat`. It is `en-US` on the server and until the page has hydrated. |
| `format` | | `Intl.NumberFormatOptions`: a currency, a unit, a percentage or the compact form. |
| `trend` | `'auto'` | The direction of the movement. `'up'` and `'down'` fix it, whatever the change. |
| `animated` | `true` | `false` swaps at once, for a value that follows a drag or typing. |
| `announce` | `false` | Announces a new value politely. |
| `announceDelay` | `1000` | The milliseconds without another change before it is announced, so only the last of several is. |

Units and currencies belong to `format`; other words are your text beside the number. A server-rendered app passes `locale`, or the format can change once after the page loads.

Nothing moves on the first render, when `locale` or `format` changes, when the reader prefers reduced motion, in a hidden document, or in an element that has no box.

## Pattern

Real text beside a drawn copy that is hidden from assistive technology, and an optional [status message](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html). The ARIA Authoring Practices have no pattern for a number that changes.

## Keyboard

RollingNumber takes no focus and has no keys of its own.

## Accessibility

| Part | Sets | So that |
| --- | --- | --- |
| RollingNumber | the formatted number as visually hidden text, in the `rolling-number-value` element | the newest value is read, also while digits move |
| RollingNumber | `aria-hidden="true"` on the `rolling-number-display` element | the drawn digits are not read a second time, or one by one |
| RollingNumber | a `rolling-number-status` element with `role="status"`, `aria-live="polite"` and `aria-atomic="true"`, only with `announce` | a change is announced as the whole number |

- The number has no name of its own: the text around it labels it.
- `announce` speaks the number only. When the sentence matters, such as "Total $50.00", announce it with [LiveAnnouncer](live-announcer) and leave `announce` off.
- The first value is never announced, and the status region is emptied a few seconds after it speaks, so the number is not met twice while browsing.
- A value that updates by itself needs a control that pauses it ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)). That control is yours: the component cannot pause your data.
- Reduced motion is handled by the component: no second digit is drawn, so your CSS needs no rule for it.
- Right to left: a string without right-to-left letters or direction marks reads as its locale writes it, also in a right-to-left page, so `-$5` stays `-$5`. A string that has them, such as a negative amount in `he-IL` or a currency in `fa-IR`, is drawn as one plain text in the page's direction, with no movement.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the examples has not been tested by hand.

## Focus order

1. RollingNumber is not focusable; focus passes over it.

## Or something else

| Component | Pick it when |
| --- | --- |
| [Timer](timer) | the number is a time that runs by itself |
| [Meter](meter) | the number is a measurement within a range |
| [Progress](progress) | the number is how far a task has got |
| [NumberField](number-field) | the person types or steps the number |

## Examples

| Example | How |
| --- | --- |
| `hero` | Seats are added and removed: the count and the total roll, and the total is announced once the changes stop. |
| `format` | A compact count, euros in `de-DE`, a percentage and Indian digit grouping. |
| `live` | A price that updates by itself once started, with the button that pauses it and a colour of its own while it falls. |

## Animation

The component swaps the digits; the movement is your CSS. While a digit changes it holds two glyphs: the new one has `data-starting-style` for its first frame, the old one has `data-ending-style` and is removed when its transition ends. `data-direction` on the Root says which way to move. Without this CSS the number still changes, at once.

```css
.RollingNumber {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.RollingNumber [data-slot='rolling-number-glyph'] {
  transition:
    translate 0.3s,
    opacity 0.3s;
}
.RollingNumber[data-direction='up'] [data-starting-style],
.RollingNumber[data-direction='down'] [data-ending-style] {
  translate: 0 1em;
  opacity: 0;
}
.RollingNumber[data-direction='up'] [data-ending-style],
.RollingNumber[data-direction='down'] [data-starting-style] {
  translate: 0 -1em;
  opacity: 0;
}
```

Each digit has `--rolling-number-position`, `0` for the rightmost, to stagger them:

```css
.RollingNumber [data-slot='rolling-number-glyph'] {
  transition-delay: calc(var(--rolling-number-position) * 30ms);
}
```

Every element has a `data-slot`: `rolling-number` on the Root, then `rolling-number-` and `value`, `display`, `number`, `digit`, `glyph`, `text` and `status`. Digits and texts have `data-type`, the part type `Intl` gives (`integer`, `fraction`, `group`, `currency`), to style a symbol or the decimals.

Keep the movement short, and do not give a digit a fixed height: enlarged text and wider line spacing must still fit.
