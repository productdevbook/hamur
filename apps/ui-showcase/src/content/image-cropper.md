# ImageCropper

## Intro

A crop rectangle over an image, moved and resized by pointer, touch or keys, with zoom, rotation and flips. `Root` holds the crop, `value` or `defaultValue`, as `{ x, y, width, height }` in whole pixels of the image after its flip and rotation, and calls `onValueChange` before it changes and `onValueCommitted` once a drag, a key press or a wheel gesture ends. `Viewport` is the box the image is fitted into, `Image` the picture, `Area` the crop with its `Grid` and eight `Handle`s, and `Status` an optional live region. Zoom, rotation and flip are each controlled or not, with `zoom`, `rotation` and `flip` and their `onZoomChange`, `onRotationChange` and `onFlipChange`.

There are two modes. By default the crop is anchored to the image: zoom and pan are a view and never change the value. With `fixedArea` the crop stays fixed and centred, the image moves and zooms under it, and the value follows; `shape="circle"` with `aspectRatio` 1 makes a round avatar frame. `aspectRatio` locks or limits the ratio, `minWidth`, `minHeight`, `maxWidth` and `maxHeight` bound the size, and `restrictToImage` keeps every corner inside the image. The component draws nothing on a canvas while it renders: `actionsRef` gives setValue, reset, getDetails, and toBlob and toCanvas for the export of the cropped pixels. In a form, `name` (or the Field's) sends one hidden input holding the JSON of the crop, the rotation, the flip and the zoom.

## Pattern

An image crop area with resize handles

## Keyboard

| Keys                              | Does                                                                                        | Part   | Test                                                                                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowLeft`, `ArrowRight`         | Moves the crop left or right by the step; with `Shift` by `largeStep`                       | Area   | `../behavior-tests/src/image-cropper/ImageCropperArea.test.tsx` "moves the crop with $name and prevents it"                                    |
| `ArrowUp`, `ArrowDown`            | Moves the crop up or down; the keys stay physical in a right-to-left page                   | Area   | `../behavior-tests/src/image-cropper/ImageCropperArea.test.tsx` "keeps the keys physical under $name"                                          |
| `Home`, `End`                     | Moves the crop to the left or right edge of the image                                       | Area   | `../behavior-tests/src/image-cropper/ImageCropperArea.test.tsx` "moves the crop with $name and prevents it"                                    |
| `PageUp`, `PageDown`              | Moves the crop up or down by `largeStep`                                                    | Area   | `../behavior-tests/src/image-cropper/ImageCropperArea.test.tsx` "stops at the top edge with PageUp"                                            |
| `Alt+ArrowRight`, `Alt+ArrowDown` | Widens or heightens the crop, anchored at its top-left; `ArrowLeft` and `ArrowUp` shrink it | Area   | `../behavior-tests/src/image-cropper/ImageCropperArea.test.tsx` "$name, anchored at the top-left"                                              |
| `+`, `-`                          | Zooms in or out by `zoomStep` about the crop's centre                                       | Area   | `../behavior-tests/src/image-cropper/ImageCropperArea.test.tsx` "zooms by zoomStep with $name and leaves the value in free mode"               |
| `Escape`                          | During a drag, puts the crop back where it was and keeps a Dialog open                      | Area   | `../behavior-tests/src/image-cropper/ImageCropperArea.test.tsx` "restores the crop on Escape mid-drag with escape-key and keeps a Dialog open" |
| `Escape`                          | Without a drag, is left to what is around the cropper                                       | Area   | `../behavior-tests/src/image-cropper/ImageCropperArea.test.tsx` "is not handled and propagates"                                                |
| `Tab`                             | Stops on the Area once; the Handles are never a Tab stop                                    | Handle | `../behavior-tests/src/image-cropper/ImageCropperHandle.test.tsx` "leaves the Area the only control: Tab goes from the Area to what follows"    |

## Accessibility

| Part     | Sets                                                                                                                                                         | So that                                                                                                          |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Root     | `role="group"` named by the Field's label or `labels`, and the hidden input of the form                                                                      | the cropper is one named control in the page and in the form                                                     |
| Area     | `role="slider"` with the role description "crop area", one Tab stop, `aria-valuenow` the crop's x and `aria-valuetext` the whole rectangle, and instructions | a screen reader hears the size and the position of the crop on every key, and how to move, resize and zoom it    |
| Handle   | `aria-hidden`, no role and no tab index, pointer only                                                                                                        | the Area, a slider whose children are presentational, stays the one control, and no control nests in another     |
| Image    | the native `img` with the app's `alt`, never hidden, and `draggable="false"`                                                                                 | the picture keeps its text alternative, and a drag never turns into the browser's own image drag                 |
| Grid     | `aria-hidden="true"` and no pointer events                                                                                                                   | the thirds are a picture, not something to read or press                                                         |
| Status   | a visually hidden polite `role="status"`, empty at first                                                                                                     | a zoom, turn or flip made with another control is announced once, after 500 ms                                   |
| Viewport | no role; `touch-action` that lets the page scroll unless the image can pan or pinch                                                                          | a one-finger swipe on a picture that cannot move still scrolls the page                                          |

- Name: inside a Field, `Field.Label` names the Root and the Area; outside one, `labels` gives "Image cropper" and "Crop area", and every text the component writes, for a translated app.
- Alternatives: dragging is not the only way. The keys move, resize and zoom the crop, a press on the image outside the crop centres it there, and the examples add a zoom Slider and buttons for the turns and flips (WCAG 2.5.1 and 2.5.7). A screen reader on a touch device has no Alt key to resize with: give it width and height inputs or buttons beside the cropper that set the value.
- Target size: the examples draw the Handles at 10 px with a 24 by 24 CSS px hit area, the minimum of WCAG 2.5.8.
- Contrast: the crop's border is light over a dark shade, so it stays visible on any photograph (WCAG 1.4.11).
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the Area on each key and its role description have not been tested by hand.
- Server rendering: the server writes the Root, the hidden input, the Viewport, the Image and the empty Status; the Area, the Handles and the Grid mount once the image and the Viewport are measured.

## Focus order

1. The Area is the only Tab stop; the Handles never take focus.
2. A press on the Area, on a Handle or on the image focuses the Area, without scrolling the page.
3. Nothing takes focus on mount, on a change of `src`, or on a form reset.

## Or something else

| Component                  | Pick it when                                                          |
| -------------------------- | --------------------------------------------------------------------- |
| [File Upload](file-upload) | the reader picks or drops the image file first                        |
| [Slider](slider)           | a single number is chosen, such as the zoom or the rotation beside it |
| [Avatar](avatar)           | the cropped picture is only shown, with a fallback while it loads     |
| [Splitter](splitter)       | the reader resizes panels of a layout rather than a crop of an image  |

## Examples

| Example      | How                                                                                                                                           |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`       | The Area with its Grid and eight Handles over a photo, a zoom Slider, buttons that turn and flip it, and Crop, which shows the cropped image. |
| `avatar`     | `fixedArea` with `shape="circle"` and `aspectRatio` 1: the round frame stays still while the photo pans and zooms under it.                   |
| `controlled` | A controlled `value` shown as numbers with the reason of each change, a select for the aspect ratio and a Reset button.                       |
| `form`       | A 16:9 crop in a Form with a `name` on the Field: Save shows the JSON the hidden input sends.                                                 |

## Coming from @base-ui/react

`@base-ui/react` has no Image Cropper; this section lists the changes to this package's own API. Decision 201 (`BREAKING.md`): every Handle, edge or corner, is hidden from assistive technology, with no role and no tab index, and takes no keys. The Area stays the one control: a slider whose arrow keys move the crop and whose Alt and arrow keys resize it. A slider's children are presentational, so the edge sliders that used to sit inside it were not exposed anyway. The Handle's tab index prop and the five handle labels (top, right, bottom and left edge names, and the handle value text) are gone.

Before:

```tsx
<ImageCropper.Root labels={{ handleTop: 'Haut' }}>
  …
  <ImageCropper.Handle position="right" tabIndex={0} />
</ImageCropper.Root>
```

After:

```tsx
<ImageCropper.Root>
  …
  <ImageCropper.Handle position="right" />
</ImageCropper.Root>
```

In Angular, drop the tab index input from the Handle, so that it reads:

```html
<div hamurImageCropperHandle position="right"></div>
```

A screen reader on a touch device has no Alt key: to let it resize, put width and height inputs or buttons beside the cropper that set `value` or call `actionsRef.current.setValue`.

## Animation

ImageCropper has nothing to animate: the crop follows the pointer and the keys at once. `data-dragging` and `data-resizing` on the Area and the Grid let the app show the thirds only during a gesture, and `data-zoomed` on the Viewport a grab cursor, with its own CSS.
