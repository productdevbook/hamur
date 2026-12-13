# Lightbox

## Intro

A full-screen viewer for a set of images. Each `Trigger` opens it at its `index`; the viewer is a modal dialog on Dialog's layer, with a `Viewport` that renders the slides of the current item and `preload` items on each side (2 by default), moved by transform. `items` describes the images (`src`, `alt`, `srcSet`, `width`, `height`, `thumbnail`, `caption`, `type`); an item of another `type` than `'image'` is rendered by the application in its Slide, as the `video` example's video. `value` is the index shown, 0-based (`defaultValue` 0); `onValueChange` reports a change with its reason (`trigger-press`, `previous-press`, `next-press`, `item-press`, `keyboard`, `swipe`, `wheel`, `autoplay`, `imperative-action`, `missing`) and `onValueChangeComplete` fires once the slide has settled. `loop` wraps from the last item to the first.

`ZoomIn`, `ZoomOut`, the keys, a double tap or double click, a pinch and Ctrl with the wheel zoom the current image between `minZoom` and `maxZoom` (1 to 4) by `zoomStep`; a drag pans it while zoomed, held inside the image's edges. At fit a horizontal swipe shows the previous or next item and a swipe down closes (`swipeToClose`); a click outside the image closes too, unless `disablePointerDismissal`. `zoom`, `onZoomChange` and `playing`, `onPlayingChange` (with `autoplayInterval` and an `AutoplayControl`) are there to hold the rest. `labels` sets every text: the dialog's name, the controls' names, the slide names and the status the Popup announces ("Image 2 of 5: " and the item's `alt`).

## Pattern

Modal dialog (APG) holding a carousel's slides, with a toolbar of thumbnails

## Keyboard

| Keys                                     | Does                                                                         | Part       | Test                                                                                                                                   |
| ---------------------------------------- | ---------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`                         | Opens the viewer at the Trigger's item                                       | Trigger    | `../behavior-tests/src/lightbox/Lightbox.test.tsx` "opens at the index of the pressed Trigger, as a modal dialog named by the label"   |
| `ArrowLeft`, `ArrowRight`, `Home`, `End` | Shows the previous, next, first or last item; at the ends without `loop` nothing | Popup      | `../behavior-tests/src/lightbox/Lightbox.test.tsx` "moves with the arrows, Home and End, and stops at the ends without loop"            |
| `+`, `-`, `0`                            | Zooms in, out, or back to fit; the arrows pan while zoomed                   | Popup      | `../behavior-tests/src/lightbox/Lightbox.test.tsx` "zooms with the buttons and the keys and resets when the item changes"              |
| `Enter`, `Space`                         | Presses Previous or Next; focus stays on the button                         | Next       | `../behavior-tests/src/lightbox/Lightbox.test.tsx` "goes round with loop, from Previous and Next"                                       |
| `ArrowLeft`, `ArrowRight`, `Home`, `End` | Moves focus along the thumbnails without showing their item                 | Thumbnails | `../behavior-tests/src/lightbox/Lightbox.test.tsx` "moves focus along the Thumbnails with the arrows without changing the item"         |
| `Escape`                                 | Closes; focus returns to the Trigger of the item shown                       | Popup      | `../behavior-tests/src/lightbox/Lightbox.test.tsx` "closes on Escape and moves focus to the Trigger of the item shown"                 |

Keys are left to a text field, a slider, a media element's controls and any key with a modifier other than Shift. Tab stays inside the viewer, through its controls in DOM order; the slides out of view are `inert`.

## Accessibility

| Part       | Sets                                                                                                                   | So that                                                             |
| ---------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Trigger    | `aria-haspopup="dialog"`, `aria-expanded`; named by its image's `alt`                                                    | the thumbnail says what it opens                                    |
| Popup      | `role="dialog"`, `aria-modal`, named "Image viewer" unless a Title names it, described by the current position         | the viewer is a dialog that says where it is                        |
| Popup      | a polite status region that reads "Image 2 of 5: " and the `alt` after each change                                           | a change by key, swipe or button is announced once                  |
| Slide      | `role="group"` with the role description "slide" and the name "2 of 5"; `inert` unless current                        | each slide says where it is, and only the current one is reachable  |
| Image      | the item's `alt`, `srcset` and a `sizes` that follows the zoom; described by its Caption                                | the image is named and a zoomed image stays sharp                   |
| Previous   | a `button` named "Previous image", `aria-controls` the Viewport; `aria-disabled` and still focusable at the first item | focus is not lost when the button stops working                     |
| ZoomIn     | a `button` named "Zoom in", disabled until the image has loaded and at `maxZoom`                                       | the controls are an alternative to every gesture (WCAG 2.5.1, 2.5.7) |
| Thumbnails | `role="toolbar"` named "Thumbnails", one Tab stop; each Thumbnail `aria-current` on the item shown                       | the strip is one control, crossed with the arrows                   |
| Value      | the text "2 of 5", not a live region                                                                                   | the position is shown without being announced twice                 |

- A development warning names an item without `alt`; `''` marks a decorative one.
- Every gesture has a button: Previous and Next, ZoomIn and ZoomOut, Close (WCAG 2.5.1, 2.5.7).
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack speak the status region, the slide names and the toolbar has not been tested by hand.

## Focus order

1. The viewer opens with focus on the Popup, so the arrow keys work at once (`initialFocus` moves it); Tab moves through the controls in DOM order, then the thumbnails.
2. Previous, Next and the zoom buttons keep focus when pressed, and when disabled.
3. The thumbnail of the item shown is the strip's Tab stop.
4. On close, focus returns to the Trigger of the item shown, else to the one that opened it.

## Or something else

| Component           | Pick it when                                                      |
| ------------------- | ----------------------------------------------------------------- |
| [Carousel](carousel) | the slides stay in the page, not in a full-screen viewer          |
| [Dialog](dialog)     | the window holds content of any kind, not a set of images         |

## Examples

| Example      | How                                                                                                                                     |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`       | A grid of five thumbnails, each a Trigger; the viewer has the counter, zoom buttons, Close, captions, Previous and Next and a thumbnail strip. |
| `video`      | A video between two photos: its Slide renders a `video` element, which pauses when the slide leaves.                                    |
| `controlled` | `open` and `value` in the example's state, with `loop`; a button outside opens the viewer at the last photo.                             |

## Animation

```css
.lightbox-slide {
  transition: transform 0.3s;
}
.lightbox-viewport:is([data-swiping], [data-zoomed]) .lightbox-slide {
  transition: none;
}
.lightbox-image {
  transition: transform 0.3s, clip-path 0.3s;
}
.lightbox-backdrop {
  opacity: calc(1 - var(--lightbox-swipe-progress, 0));
}
```

The Image grows from its thumbnail on open and returns to it on close through `--lightbox-origin-transform` and `--lightbox-origin-clip`, which hold the thumbnail's place while the Popup has data-starting-style or data-ending-style. A swipe writes `--lightbox-swipe-offset` on the Viewport and a swipe down `--lightbox-swipe-progress` on the Popup; the zoom and pan are `--lightbox-zoom`, `--lightbox-pan-x` and `--lightbox-pan-y` on the Image.
