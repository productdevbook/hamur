# Lightbox

A full-screen viewer for a gallery of images, opened from a thumbnail, with arrows, a position, zoom, a slideshow, fullscreen and a strip of thumbnails.

## Usage

Give `Lightbox` every item in `items` (each needs an `alt`; `''` for a decorative image) and put a `LightboxTrigger` with an `index` on each thumbnail of the page. Under `LightboxPortal`, a `LightboxBackdrop` and a `LightboxPopup` hold the viewer: a `LightboxBar` with the `LightboxValue` and the controls (`LightboxZoomOut`, `LightboxZoomIn`, `LightboxAutoplayControl`, `LightboxFullscreenButton`, `LightboxClose`), a `LightboxStage` with the `LightboxViewport`, `LightboxPrevious` and `LightboxNext`, and the `LightboxThumbnails`. The Viewport renders one `LightboxSlide` per item it keeps, from a function child (Vue: the `item` slot, which receives `{ item, index }`; Svelte: the `item` snippet; Angular: `@for` over the Viewport's `window()`), each holding a `LightboxImage` and a `LightboxCaption` of its `index`. A control without content draws lucide's icon for its job; the autoplay and fullscreen controls hold two, swapped on `data-playing` and `data-fullscreen`. A `LightboxTitle` names the viewer for assistive technology without showing. The gestures, the keys, the zoom, the preloading, the announcements and the focus handling come from the headless [Lightbox](/docs/lightbox).

## Examples

| Example | Shows                                                                                                 |
| ------- | ----------------------------------------------------------------------------------------------------- |
| Default | A gallery of five landscapes opening into the viewer with zoom, slideshow, fullscreen and thumbnails. |

## Notes

The viewer is dark in light and dark mode alike, as a photograph is judged on black: the Backdrop is `black/90`, and the controls, the position and the captions are white or white at 80%, at least 12:1 against it (WCAG 1.4.3). A control is a 36 pixel circle with its icon (WCAG 2.5.8) and shows a white focus ring (WCAG 2.4.7); a control that does not apply stays focusable and is drawn at 40% opacity with `aria-disabled`. The current thumbnail is ringed and fully opaque, not only brighter, and carries `aria-current` (WCAG 1.4.1). Previous and Next are hidden under the `sm` breakpoint, where the swipe and the thumbnails move between items; in a right-to-left page they sit on the mirrored sides with their chevrons turned. The slides and the image stop moving under `prefers-reduced-motion`. `LightboxBar` and `LightboxStage` are layout parts of this item only, with no role. This item takes the component ID as its slug and one name per part.
