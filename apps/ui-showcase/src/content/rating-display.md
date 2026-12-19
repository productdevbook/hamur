# RatingDisplay

## Intro

A rating to read and not to set, such as the average of a product's reviews. The Root is one image named "Rated 4.3 out of 5", and each `Item` is a star that fills up to the value: `data-fill` is `full`, `partial` or `empty`, and the CSS variable `--rating-item-fill` gives the filled part as a percentage (30% for the fourth star of 3.3), so a star can clip its solid shape to it. `value` is any number, clamped to 0 through `max` (5 by default); `labels.root` and `locale` change the name and how its numbers are written. For a rating the reader sets, use [Rating](rating).

## Pattern

Image (`role="img"`) with a text alternative

## Keyboard

Rating Display takes no focus and has no keys of its own.

## Accessibility

| Part | Sets                                                                                                             | So that                                                                          |
| ---- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Root | `role="img"`, `aria-label` "Rated 4.3 out of 5" (`labels.root`), unless it has `aria-label` or `aria-labelledby` | the stars are read once, as the value they show, and not as five separate shapes |
| Item | no role of its own, inside the image                                                                             | a screen reader does not stop on each star                                       |

- The value is in the name, at most two fraction digits, formatted with `locale`; a value above `max` reads as `max`.
- Not colour alone (WCAG 1.4.1): the example's empty star is an outline and the filled part is solid, clipped at `--rating-item-fill` from the inline start.
- Text next to the stars: the example writes "4.3" hidden from assistive technology, since the name already says it, and "128 reviews" as plain text.

## Focus order

1. Rating Display is not focusable, and none of its stars is; focus passes over it.

## Or something else

| Component        | Pick it when                                                       |
| ---------------- | ------------------------------------------------------------------ |
| [Rating](rating) | the reader sets the rating                                         |
| [Meter](meter)   | the value is a measurement in a range shown as a bar, not as stars |

## Examples

| Example  | How                                                                                                                                       |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | An average of 4.3 out of 5: four full stars and the fifth filled 30% through `--rating-item-fill`, next to the count of reviews.          |
| `halves` | Values that end on a half star (4.5 and 3.5 out of 5) and one on a scale of three (`max={3}`), each named "Rated 4.5 out of 5" and so on. |

## Animation

Rating Display has no open or close state to animate; transition the fill of a star through `--rating-item-fill`.
