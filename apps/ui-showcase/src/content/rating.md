# Rating

## Intro

A row of stars that sets a rating from 1 to `max` (5 by default). It is a radio group: each `Item` is a radio named "3 stars", the checked star is the group's one Tab stop, and the empty value is `null`. `step` of 0.5 (or any `1/n` up to a tenth) lets a star hold part of a value: the arrows move by the step, a press or a hover takes the step under the pointer, and the star that holds the value is named with it ("2.5 stars").

Each `Item` gets `data-fill` (`full`, `partial` or `empty`) and the CSS variable `--rating-item-fill` (a percentage) from the shown value, so a star draws its own fill. While a mouse or pen hovers the stars the shown value is the preview: `onPreviewValueChange` reports it and `data-previewing` marks the Root, the stars and `Value`. `onValueChange` reports the reason: `item-press`, `keyboard`, `clear-press` or `none` (a form reset).

`Clear` is a button that sets `null`, disabled while there is no value; `allowClear` also clears on a press, or Space, on the checked star. `Value` shows "3 out of 5", hidden from assistive technology since the checked star already says it. `readOnly` keeps the stars focusable and the value submitted; `disabled` takes them out of the Tab order and out of the form. `min` sets the lowest value, and an `Item` with `disabled` is skipped. In a [Field](field) the Root takes its label, its description, its errors and `required`; with `name` a hidden input submits the value, or an empty string for no rating. For a rating that is only read, such as an average of reviews, use [Rating Display](rating-display).

A rating that saves to a server takes `valueChangeAction`: an async function called after `onValueChange` with the new value and the same details, plus a `signal`. While its promise is pending, the parts get `data-pending` and the stars show the new value. When it resolves, the value is kept; when it rejects or throws, the rating shows the last confirmed value again and `onActionError` is called with the reason (without it, the browser's reportError gets it). A hover preview is not a change and runs nothing; a clear runs the action with `null`. A change made while one is pending waits for it, and a later change replaces the waiting one. `details.cancel()` in `onValueChange` stops the action. A controlled rating shows its `value` prop again once nothing is pending, so update your state inside the action. In React the action runs inside a Transition (startTransition).

```tsx
<Rating.Root
  defaultValue={stars}
  valueChangeAction={async (next, { signal }) => {
    const response = await fetch('/api/rating', {
      method: 'PUT',
      body: JSON.stringify({ stars: next }),
      signal,
    })
    if (!response.ok) throw new Error('Could not save.')
  }}
  onActionError={() => setError('Could not save. The rating is back to its last saved value.')}
>
  {[1, 2, 3, 4, 5].map((star) => (
    <Rating.Item key={star} value={star} />
  ))}
</Rating.Root>
```

## Pattern

Radio group (the APG rating radio group example)

## Keyboard

| Keys                        | Does                                                                                                   | Part  | Test                                                                                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------------------ | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Tab`                       | Moves into the group on the checked star, or the first star when there is no value, and checks nothing | Root  | `../behavior-tests/src/rating/Rating.test.tsx` "checks nothing when Tab moves focus into the group"                                                |
| `ArrowRight`, `ArrowDown`   | Raises the value by one step and moves focus to the star that holds it                                 | Item  | `../behavior-tests/src/rating/Rating.test.tsx` "$name, with focus on the new star"                                                                 |
| `ArrowLeft`, `ArrowUp`      | Lowers the value by one step; in RTL `ArrowRight` lowers and `ArrowLeft` raises, the up and down stay  | Item  | `../behavior-tests/src/rating/Rating.test.tsx` "in RTL, $name"                                                                                     |
| `ArrowUp`, `ArrowDown`      | With `orientation="vertical"`: the only arrows that move; left and right do nothing                    | Root  | `../behavior-tests/src/rating/Rating.test.tsx` "moves with ArrowDown and ArrowUp and ignores ArrowRight and ArrowLeft with orientation="vertical"" |
| `Home`, `End`               | Sets the lowest value (`min`, `step` by default) or `max`                                              | Item  | `../behavior-tests/src/rating/Rating.test.tsx` "goes to step with Home and to max with End when step is fractional"                                |
| Arrows at an end            | Stop at the first and last value; with `loopFocus` they wrap                                           | Root  | `../behavior-tests/src/rating/Rating.test.tsx` "stops at the last and first star by default"                                                       |
| `Space`                     | Checks the focused star; on the checked star it clears when `allowClear`                               | Item  | `../behavior-tests/src/rating/Rating.test.tsx` "checks the focused star with Space"                                                                |
| `1` to `max`                | Sets that whole value; `0` clears when `allowClear`                                                    | Item  | `../behavior-tests/src/rating/Rating.test.tsx` "sets the whole value of a digit key from 1 to max"                                                 |
| `Enter`                     | Nothing: a star is not a button                                                                        | Item  | `../behavior-tests/src/rating/Rating.test.tsx` "does nothing on Enter"                                                                             |
| `Enter`, `Space` on `Clear` | Clears the value with reason `clear-press`; focus stays on `Clear`                                     | Clear | `../behavior-tests/src/rating/Rating.test.tsx` "clears with Clear, reason clear-press, and keeps focus on it"                                      |

## Accessibility

| Part  | Sets                                                                                                                                                       | So that                                                                                                 |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Root  | `role="radiogroup"`, `aria-orientation`, `aria-readonly`, `aria-required`, `aria-disabled`; its name from `Field.Label`, `aria-label` or `aria-labelledby` | the stars are read as one choice with its name and state; a development build warns when it has no name |
| Item  | `role="radio"`, `aria-checked` on the star that holds the value only, `aria-label` "1 star", "3 stars"                                                     | the value is one checked radio among `max` stars                                                        |
| Item  | on the checked star of a fractional value, the exact value: "2.5 stars"                                                                                    | the half is in the name of the focused star, not only in its fill                                       |
| Item  | `aria-disabled` and `tabIndex -1` on a disabled star, never `disabled`                                                                                     | a disabled star stays in the group and the arrows skip it                                               |
| Clear | a `button` with `type="button"`, named "Clear rating" (`labels.clear`) or by its text                                                                      | clearing is a control of its own, reached without a gesture on a star                                   |
| Value | `aria-hidden="true"`                                                                                                                                       | "3 out of 5" is not read again after the checked star                                                   |

- Fractional stars: with a fractional `step`, the checked star is renamed with the exact value ("2.5 stars") and the arrows move within the star before they move focus. How VoiceOver, NVDA, JAWS and TalkBack announce a star whose name changes while it keeps focus has not been tested by hand. If your audience depends on it, keep `step` at 1, or show the exact value next to the stars, as the examples do with `Value`.
- Names: `labels` sets every text in one place (the star names, the name of Clear and the text of Value, with `{value}` and `{max}` replaced), and `locale` formats the numbers ("2,5 stars" in German). An `aria-label` on an `Item` wins over `labels`, so each item can have its own name, as the faces of `custom` do.
- Target size: the examples draw every star at 32 by 32 CSS px and every face at 40 px high, above the 24 by 24 of WCAG 2.5.8.
- Not colour alone (WCAG 1.4.1): an empty star is an outline and a filled one is solid, a part of a star is a part of the shape, the checked face has a thick frame and bold text, and a disabled group is in a dashed frame with "(disabled …)" in its label.
- Hover preview: only a mouse or pen previews; a touch press sets the value at once. The preview never moves `aria-checked`, so a screen reader hears the value, not the hover.
- Server rendering: the stars, their names and fill and the hidden input are rendered on the server, and the client hydrates the same markup.
- Pending sets no `aria-busy` and announces nothing, and a pending rating stays focusable and operable.
- A rejected action rolls the rating back, which a screen reader reads as a plain state change. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. The group is one Tab stop: the checked star, or the first star that is not disabled when there is no value. Nothing takes focus on mount, and Tab into the group checks nothing.
2. The arrows, Home, End and the digits move focus to the star that holds the new value as they change it; a change within one star (a half step) keeps focus there.
3. `Clear` is a Tab stop of its own after the stars, focusable while disabled; after a press focus stays on it.
4. A read-only group keeps its Tab stop; a disabled one has none. A required, invalid group in a [Form](form) gets focus on submit, on its checked or first star.

## Or something else

| Component                        | Pick it when                                                                |
| -------------------------------- | --------------------------------------------------------------------------- |
| [Rating Display](rating-display) | the rating is only read, such as an average of 4.3, and nothing is set      |
| [Radio Group](radio-group)       | the choices have words of their own, not a count on a scale                 |
| [Slider](slider)                 | the value is continuous or has many steps, such as a volume                 |
| [Toggle Group](toggle-group)     | each option is a button that is pressed or not, and more than one can be on |

## Examples

| Example     | How                                                                                                                                                                                            |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`      | Five stars named by a visible label, starting at 3, with `Value` ("3 out of 5") and a `Clear` button that is disabled once the rating is empty.                                                |
| `half`      | `step` of 0.5 from 2.5: the pointer previews the half star it is over, `Value` shows the preview in italics, and the text under it says the value and preview.                                 |
| `form`      | A required rating in a [Field](field) of a [Form](form): Send without a rating shows "Choose a rating before you send.", and a rated form submits `stay=4`.                                    |
| `read-only` | `readOnly` at 4, focusable and submitted, and `disabled` at 2, out of the Tab order, each with its state in its label.                                                                         |
| `custom`    | Five faces from "Very bad" to "Very good", each with its own icon and `aria-label`, in a column with `orientation="vertical"`, right to left through [Direction Provider](direction-provider). |

## Animation

Rating has no open or close state to animate; transition the fill of a star through `--rating-item-fill`, or style `data-previewing` and `data-fill` directly.
