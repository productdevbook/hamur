# Marquee

## Intro

Content that scrolls on its own, in a loop, with a button that stops it. `Root` holds the motion, `PlayControl` stops and starts it, `Viewport` is the box that clips it, and `Content` is what moves: it is drawn once and then once more per copy needed to fill the `Viewport`, so the loop has no gap. The copies are hidden from screen readers and left out of the Tab order, and they still take clicks.

The motion is a CSS animation on each `Content`, at `speed` CSS pixels per second (50 by default), so a longer content takes longer and moves just as fast. The space between copies is the `Viewport`'s own CSS `gap`, read as `--marquee-gap`. `orientation` moves it on the block axis, `reverse` turns its direction, and in a right-to-left layout it moves toward the inline start. `overflowOnly` keeps it still, with no copies, while the content fits. `loopCount` ends the run after that many passes, with `onLoopComplete` after each one and `onComplete` at the end; a press on the `PlayControl` then starts it again from the beginning.

`playing`, `defaultPlaying` and `onPlayingChange` hold whether it moves. Hovering the Root with a mouse or a pen holds it (`data-paused`) and a touch press holds it until it ends, without changing `playing`; keyboard focus inside stops it, unless the `PlayControl` started it. It starts stopped under the system's reduced motion setting, and the `PlayControl` can still start it. `actionsRef` gives `play()`, `pause()` and `restart()`, and `labels` translates the `PlayControl`'s names.

## Pattern

A marquee (`role="marquee"`) with a button that stops it, as the carousel pattern's rotation control

## Keyboard

| Keys                   | Does                                                                     | Part        | Test                                                                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Enter`, `Space`       | Stops or starts the motion; focus stays on the button and its name turns | PlayControl | `../behavior-tests/src/marquee/Marquee.test.tsx` "keeps focus on the PlayControl pressed with Enter and Space"                                                     |
| `Tab` into the marquee | Keyboard focus inside stops the motion; leaving starts nothing           | Root        | `../behavior-tests/src/marquee/Marquee.test.tsx` "stops with reason focus-in when keyboard focus enters the Root on the PlayControl; focus leaving starts nothing" |
| `Tab`                  | Walks the original's links once and leaves; the copies are not Tab stops | Content     | `../behavior-tests/src/marquee/Marquee.test.tsx` "walks the original’s four links with Tab and leaves the Root on the fifth"                                       |
| `Tab` to a hidden item | Brings the focused item fully inside the Viewport                        | Viewport    | `../behavior-tests/src/marquee/Marquee.test.tsx` "brings a focused item outside the Viewport fully inside, without scrolling the Viewport"                         |

## Accessibility

| Part        | Sets                                                                                                                                                          | So that                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Root        | `role="marquee"` and `aria-live="off"`, named by the app's `aria-labelledby` or `aria-label`; the app's `role` replaces it                                    | the strip is said as content that changes on its own, and its changes are never read out |
| PlayControl | a `button` of type `button` named "Pause scrolling" while it moves and "Start scrolling" otherwise, unless it has text or an `aria-label`; no `aria-pressed`  | the name says what a press does, and its change is the feedback for the press            |
| PlayControl | `aria-disabled="true"` while `overflowOnly` holds the motion off because the content fits; it stays focusable                                                 | focus is not lost when the button stops applying                                         |
| Viewport    | a `div` with no role, clipped on its axis with `overflow: clip`, so focus never scrolls it                                                                    | the moving box is not a scroll container a reader or the keyboard can get lost in        |
| Content     | the original with no role and no ARIA, `data-index="0"`; each copy `aria-hidden="true"`, `data-copy`, and `tabindex="-1"` on every tabbable element inside it | the content is read and tabbed through once, while every copy still takes a click        |

- Moving content (WCAG 2.2.2): a marquee that runs longer than five seconds needs a `PlayControl`, and a development warning says so when it is missing and `playing` is not controlled. Hover holds the motion and keyboard focus stops it, as the carousel pattern does.
- Reduced motion (WCAG 2.3.3): under the system's setting the marquee starts stopped, and the `PlayControl` can still start it.
- Focus not obscured (WCAG 2.4.11): an item that takes focus while partly outside the `Viewport` is moved fully inside it.
- Copies repeat the app's ids; references resolve to the original, first in the document, and a development warning names an `id` inside the copied content.
- Server rendering: the server draws the original only, with no motion; the copies and the motion come once the browser has measured it.
- Screen readers: how VoiceOver, NVDA and JAWS say the marquee role and its name has not been tested by hand.

## Focus order

1. The `PlayControl` comes before the `Viewport`, so it is reached before the moving content.
2. The original's focusable items follow, once each; the copies take no focus from Tab.
3. Focus stays on the `PlayControl` through the press and the change of its name. Nothing takes focus on mount, after a pass or at the end.

## Or something else

| Component                  | Pick it when                                                                |
| -------------------------- | --------------------------------------------------------------------------- |
| [Carousel](carousel)       | the reader moves through slides one page at a time, or they rotate by steps |
| [Scroll Area](scroll-area) | the reader scrolls the content themselves                                   |
| [Toast](toast)             | a message comes and goes by itself, once                                    |

## Examples

| Example    | How                                                                                                 |
| ---------- | --------------------------------------------------------------------------------------------------- |
| `hero`     | A strip of partner links named by a heading, with an icon PlayControl and a faded edge.             |
| `vertical` | Headlines that scroll upwards in a Viewport 120 px high.                                            |
| `reverse`  | A departures strip with a Reverse button that turns its direction; the content keeps its place.     |
| `overflow` | A track title with `overflowOnly`: still while it fits, scrolling once a longer title is shown.     |
| `loop`     | An announcement with `loopCount` 3 that counts its passes and stops; the PlayControl runs it again. |

## Animation

```css
.Viewport {
  transition: opacity 200ms;
}
.Viewport[data-completed] {
  opacity: 0.6;
}
```

Marquee has no open or close state. Its motion is the `base-ui-marquee` keyframes, injected once per document, which translate each `Content` by `--marquee-translate` over `--marquee-duration`; both are set on the `Viewport`. When the CSP provider disables style elements nothing is injected, and the app ships `@keyframes base-ui-marquee { from { translate: 0 0 } to { translate: var(--marquee-translate) } }` itself.
