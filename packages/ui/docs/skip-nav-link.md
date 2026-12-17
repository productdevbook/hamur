# Skip Nav Link

A link that stays out of sight until the keyboard reaches it, and takes the focus past the navigation to the main content.

## Usage

Put `SkipNavLink` first in the page, before the header, with the text a user should hear ("Skip to main content"). It links to `#main-content` unless `targetId` names another id, and the target is your own element with that id, normally `<main id="main-content">`. While it has no focus the link is clipped to a pixel, still in the tab order; the first Tab reveals it and Enter moves the focus to the target without changing the URL. The reveal, the focus move and the fallback to a plain link come from the headless [Skip Nav Link](/docs/skip-nav-link).

## Examples

| Example | Shows                                                                                     |
| ------- | ----------------------------------------------------------------------------------------- |
| Default | A site header with a nav, a link to the section below it, revealed in the frame's corner. |

## Notes

Revealed, the link is [Button](/ui/components/button)'s default colours at `h-9` with its border and focus ring, fixed four pixels' worth of spacing from the start corner of the page above everything (`z-[100]`), so a sticky header does not cover it (WCAG 2.4.11), and it keeps an outline in forced colors (WCAG 2.4.7). The position uses logical properties, so it moves to the right edge in a right-to-left page. Its text is 14 pixels on `primary`, at least 4.5:1 in every preset theme. Inside a frame that is not the page, `data-revealed:absolute` keeps it in the frame, as the example does. This item takes Base UI's component ID as its slug and has one part.
