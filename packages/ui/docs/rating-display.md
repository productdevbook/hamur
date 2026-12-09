# Rating Display

Stars that show a score that cannot be changed, such as an average of reviews.

## Usage

Pass `value` (any number, clamped to 0 to `max`) and write one `RatingDisplayItem` per star, with `index` from 1 to `max`. Each star fills as far as the value reaches through `--rating-item-fill`, so 4.3 fills a third of the fifth star. The stars are one image, named "Rated 4.3 out of 5", from the headless [Rating Display](/docs/rating-display).

## Examples

| Example | Shows                          |
| ------- | ------------------------------ |
| Default | An average of 4.3 out of five. |

## Notes

shadcn/ui has no Rating Display, so this item takes Base UI's component ID as its slug and one name per Base UI part. It is [Rating](/ui/components/rating)'s star at icon size; use Rating where the reader picks a score.
