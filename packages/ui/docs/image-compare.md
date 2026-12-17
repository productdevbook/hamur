# Image Compare

Two layers of one picture, a before and an after, with a divider the person drags, presses or moves with the keys to uncover one over the other.

## Usage

Put an `ImageCompareBefore` and an `ImageCompareAfter` in `ImageCompare`, each holding an image of the same size, then an `ImageCompareDivider` and an `ImageCompareHandle`. The Before layer shows from the start edge up to the divider and the After layer from there to the end edge. Give the Handle a name with `aria-label` or `aria-labelledby`: it holds the visually hidden range input that takes the keys (arrows by `step`, Page Up and Page Down by `largeStep`, Home and End) and tells assistive technology the position as a percentage. `defaultValue` or `value` sets the share of the Before layer, `orientation="vertical"` stacks the layers, and `moveOnHover` moves the divider with the mouse. A label such as "Before" belongs inside its layer, so the two are told apart by text. The pointer handling, the keys and the value text come from the headless [Image Compare](/docs/image-compare).

## Examples

| Example | Shows                                                            |
| ------- | ---------------------------------------------------------------- |
| Default | One scene drawn dull as the Before layer and vivid as the After. |

## Notes

The Divider is a white line with a dark edge, and the Handle a 36 pixel white disc with two dark arrows, so both stay at least 3:1 against any picture (WCAG 1.4.11, 2.5.8). The Handle shows a black ring with a white gap when its input has keyboard focus (WCAG 2.4.7), grows while dragged and turns its arrows to the vertical axis under `orientation="vertical"`. A disabled comparison is drawn at 60% opacity with `cursor-not-allowed`. The Root pans on the other axis, so a vertical swipe on a phone still scrolls the page. Size the Root, which is `aspect-[3/2]` and at most `max-w-md` by default. This item takes the component ID as its slug and one name per part.
