# ZoomableView

## Intro

A box in the page that shows a picture, a drawing or any element larger than it is fitted. The reader zooms it with the wheel, two fingers, a double tap, buttons or keys, and moves it by dragging, with the arrow keys or with the Pan buttons. A zoom of 1 is the fitted size, the pan never goes past an edge, and `minZoom` (1) and `maxZoom` (4) are the limits.

It lives in a page that scrolls. While the content is fitted, one finger, the plain wheel and the arrow keys stay the page's; a pinch and the wheel with Ctrl or Cmd zoom the box. Once zoomed, one finger and the wheel move the content, and at an edge the next turn of the wheel scrolls the page again. Keep some of the page beside a full-width box, so that a finger can still scroll past a zoomed one.

You may not need it. A picture that only has to be readable can be an `img` with `srcset` and `sizes`: the browser's own pinch and Ctrl or Cmd with `+` already magnify the page, and a link to the full size file opens it alone. Use this component when one box has to zoom on its own while the rest of the page keeps its size.

## Pattern

No APG pattern: a named group that takes keys while focused, buttons for every gesture and a status region

## Keyboard

The keys work while focus is on the Viewport itself, not on a control inside the Content. A key with Ctrl, Cmd or Alt is the browser's.

| Keys | Does | Part | Test |
| --- | --- | --- | --- |
| `+`, `=`, `-`, `_`, `0` | Zooms in, zooms out, fits | Viewport | `../../ui/src/zoomable-view/ZoomableView.test.tsx` "zooms with plus and minus and fits with zero" |
| `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Home`, `End` | While zoomed, moves the content by a tenth of the box, or to the left or right edge | Viewport | `../../ui/src/zoomable-view/ZoomableView.test.tsx` "pans a zoomed content with the arrows, Home and End" |
| the arrows, `Home`, `End`, `Escape` | While fitted, left to the page | Viewport | `../../ui/src/zoomable-view/ZoomableView.test.tsx` "leaves the arrows, Home, End and Escape to the page when fitted" |
| `Escape` | While zoomed, fits and keeps the key from a Dialog around it; the next one closes the Dialog | Viewport | `../../ui/src/zoomable-view/ZoomableView.test.tsx` "fits on the first Escape in a Dialog and closes on the second" |

`Tab` reaches the Viewport and then each button. A button with nothing to do stays focusable, with `aria-disabled`.

## Accessibility

| Part | Sets | So that |
| --- | --- | --- |
| Viewport | `role="group"`, a name, `aria-roledescription`, a description of the keys, `aria-keyshortcuts`, `tabindex="0"` | the box is found, named and operated by keyboard |
| Content | nothing of its own | the `alt` of a picture and the text of a drawing are read as they are |
| ZoomIn, ZoomOut, Reset, Pan | a name, `aria-controls`, `aria-disabled` | every gesture has a single press that does it |
| Value | the zoom as text | the level can be seen; it is not a live region |
| Root | a hidden status region | the level is said once after a key, a button, a double tap or an action, not while the wheel or two fingers move |

- Keep the Pan buttons. Dragging needs a way without dragging (WCAG 2.2, 2.5.7), and keys alone do not count. Pinching needs one too (2.5.1), which ZoomIn and ZoomOut are.
- Zoom and pan buttons are at least 24 by 24 px (2.5.8).
- Name the Viewport for what it shows, with `labels.viewport` or `aria-labelledby`, and give a picture its own `alt`.
- Every text is in `labels`. An empty `zoomStatus` announces nothing.

## Focus order

1. Nothing takes focus on mount and the component never moves it.
2. The Viewport is one tab stop, none while `disabled`.
3. The buttons follow in the order you write them.

## Or something else

| Component | Pick it when |
| --- | --- |
| [Lightbox](lightbox) | the pictures open full screen, one after another |
| [ImageCropper](image-cropper) | the result is a rectangle cut from the image |
| [ImageCompare](image-compare) | two pictures are compared under one divider |
| [ScrollArea](scroll-area) | the content is laid out at its size and only has to scroll |

It is not a map viewer: it has no tiles, markers or levels of detail.

## Examples

| Example | How |
| --- | --- |
| `hero` | A picture with ZoomOut, Value, ZoomIn, Reset and the four Pan buttons. The Content is the `img` itself, so a double tap goes to the picture's own pixels; in HTML the Content element wraps the `img`. |
| `controlled` | The page holds the zoom: `zoom` with its change event, buttons that set a level and a readout. |
| `diagram` | A drawing instead of a picture, with `wheelZoom` "always", so the plain wheel zooms, and the Viewport named by a heading. |

## Styling

The component measures and reports; your CSS draws. Give the Viewport a size and clip it, fit the Content in it, and write its `transform` from the three variables about the default, central, origin.

```css
.Viewport {
  aspect-ratio: 3 / 2;
  overflow: hidden;
}
.Content {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  transform: translate(var(--zoomable-view-pan-x), var(--zoomable-view-pan-y))
    scale(var(--zoomable-view-zoom));
}
```

`touch-action` is written on the Viewport by the component, once the page is interactive; without script the browser's own pinch works on the box.

## Animation

A step of a button or a key can be eased. Turn the transition off while a drag or a pinch moves the content, and for a reader who asks for reduced motion.

```css
@media (prefers-reduced-motion: no-preference) {
  .Content {
    transition: transform 0.15s;
  }
  .Viewport[data-panning] .Content,
  .Viewport[data-pinching] .Content {
    transition: none;
  }
}
```
