# CameraCapture

## Intro

A live picture from the camera, one photo of it, a look at the photo, and a `File`. The `Root` holds the camera and one `status`: `idle`, `starting`, `live`, `captured` or `error`, on every part as `data-status`. The `Video` is rendered while the camera starts and runs, the `Preview` while there is a photo, and each trigger only while it applies (`keepMounted` keeps it, `hidden`). `onCapture` gets the file when the photo is confirmed. It is not a form control: give the file to a [FileUpload](file-upload) with its `actionsRef.add`, to an [ImageCropper](image-cropper) as its `src`, or to your own request. It records no video or audio.

The platform alone is often enough. When all you need is one photo on a phone, `<input type="file" accept="image/*" capture="environment">` (or `capture="user"`) opens the system camera, with its flash and zoom, and needs no script and no permission of the page. Desktop browsers ignore `capture` and show the file picker. Use CameraCapture when the picture has to be in the page: a preview inside your own layout, a camera on a desktop, a choice of cameras, a framing guide, or codes read from the live picture.

The camera needs a secure (HTTPS) page, and in a cross-origin frame `allow="camera"`. It is asked for on a press on `StartTrigger`, or on mount with `autoStart`; nothing reads it while the server renders. `error` says why it cannot be used: `unsupported`, `insecure-context`, `not-allowed`, `not-found`, `in-use`, `interrupted` or `failed`, and `ErrorMessage` shows a text for it, which your children replace and `labels` translates. A browser may report a missing camera as `not-allowed`. Keep a file input or a FileUpload next to it, as the first example does: it is the way through for someone with no camera, who refuses it or who cannot aim it.

The camera is turned off on `StopTrigger`, on confirm, when `disabled`, on unmount, on `pagehide` and when the Root is no longer displayed, and a stream that arrives after the request was given up is stopped at once. A start on a Root that is not displayed waits until it is. A hidden tab does not turn the camera off, and a Root that is scrolled or moved off the screen, or hidden with `visibility` or `opacity`, keeps it on: unmount the Root or call `actionsRef.current.stop()`. During the review the picture is off and the camera is still held, so a retake needs no new permission; whether its light goes out meanwhile is up to the browser. A track that ends, or stays muted for three seconds on a visible page, is `interrupted`; nothing restarts on its own.

The photo holds the whole frame, also where your CSS crops the picture with `object-fit: cover`. A front camera is mirrored on screen (`mirror="auto"`) and the file is not, unless `mirrorCapture` is set; the Preview looks as the live picture did.

To read codes, pass `detector`: a `BarcodeDetector`, or any object with the same `detect`, such as a WebAssembly polyfill. No decoder is bundled and the browser's own is not picked up by itself, since several browsers have none. `onDetect` gets each value once until it leaves the frame.



## Pattern

Buttons and a native select around a native video; the APG has no camera pattern

## Keyboard

| Keys               | Does                                                    | Part         | Test                                                                                 |
| ------------------ | ------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------ |
| `Tab`, `Shift+Tab` | Moves through the triggers that apply and the camera choice | Root     | `../../ui/src/camera-capture/CameraCapture.test.tsx` "shows the parts of each status"                                               |
| `Enter`, `Space`   | Presses the trigger, as any button                      | StartTrigger | `../../ui/src/camera-capture/CameraCapture.test.tsx` "renders the elements of each part, named by the default labels"               |

No keys are added: there is no shortcut for the shutter, and `Escape` stays the surrounding dialog's.

## Accessibility

| Part                     | Sets                                                  | So that                                                                   |
| ------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------- |
| Root                     | `role="group"`, named "Camera"; a hidden polite status | the controls belong together, and each change is said once              |
| Video                    | an `aria-label`, "Camera preview"                     | the picture is identified                                                 |
| Preview                  | a native `img` with an `alt`                          | the photo has a text alternative                                          |
| Triggers                 | native buttons; a name only when they have no text    | a visible label is the accessible name                                    |
| CaptureTrigger           | `aria-disabled` until the first frame                 | it keeps focus while it cannot be used yet                                |
| DeviceSelect             | a native `select`, named "Camera"                     | the cameras are chosen as any option is                                   |
| ErrorMessage             | visible text                                          | the reason and what to do are read in place                               |

- The status region says "Starting camera", "Camera on", "Photo taken", "Camera off", "Using {camera}", "Code found" and the error text. It does not read a code's value: announce it yourself if it means something to the person.
- Put framing instructions in visible text, and give a guide drawn over the picture `aria-hidden="true"`. Nothing tells a blind person whether the subject is in the frame, so keep the file alternative.
- Keep controls outside the picture, or on an opaque bar, so their contrast does not depend on what the camera sees.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read a named video, the permission prompt and the camera select has not been tested by hand.

## Focus order

1. Nothing takes focus on mount, and a late permission does not pull focus from elsewhere.
2. When the focused trigger goes, focus follows the status: `StopTrigger` while starting, then `CaptureTrigger`, after a capture `ConfirmTrigger`, after a retake `CaptureTrigger`, and after a stop, a confirm or an error `StartTrigger`. The test is `../../ui/src/camera-capture/CameraCapture.test.tsx` "follows the trigger that goes: Stop while starting, then Capture, Use, Capture and Start".

## Or something else

| Component                     | Pick it when                                                                |
| ----------------------------- | --------------------------------------------------------------------------- |
| [FileUpload](file-upload)     | files are picked, dropped or pasted, or the system camera of a phone is enough |
| [ImageCropper](image-cropper) | the photo is already a file and needs a crop                                |
| [QRCode](qr-code)             | a code is shown, not read                                                   |
| [MediaPlayer](media-player)   | a recorded video is played                                                  |

## Examples

| Example    | How                                                                                                                                 |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `hero`     | A photo that goes into a FileUpload through `actionsRef.add`, with the FileUpload's trigger as the fallback.                         |
| `avatar`   | The confirmed photo is cropped to a circle with ImageCropper.                                                                        |
| `document` | The rear camera (`facingMode="environment"`), a framing guide drawn by the page and a file input with `capture`.                     |
| `scan`     | Codes read through `detector` with the browser's `BarcodeDetector` where there is one, and a field to type the code.                  |
| `dialog`   | A dialog that starts the camera as it opens; closing it unmounts the camera.                                                         |

## Animation

Parts come and go with the status at once: CameraCapture has no enter or exit styles. The `Root` writes the camera's ratio to `--camera-capture-aspect-ratio` after the first frame and keeps it after a stop, so a box can be reserved for the picture; give it a fallback for before.

```css
.Frame {
  aspect-ratio: var(--camera-capture-aspect-ratio, 4 / 3);
}
.Video,
.Preview {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
```
