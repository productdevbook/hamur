# QrCode

## Intro

Draws a QR code for a text, such as a link, a ticket or a Wi-Fi setting, as an SVG image that scales without blurring. `Root` holds the `value` and encodes it in the smallest code that fits; `Frame` is the image, sized with CSS, and `Pattern` draws its dark modules in the Frame's text colour, with a margin of `quietZone` light modules on each side inside the image. `Overlay` sits over the code for a logo, and `DownloadTrigger` saves the same code as a PNG or an SVG file.

`errorCorrection` sets how much of the code can be damaged or covered and still read: `L` 7%, `M` 15% (the default), `Q` 25% and `H` 30%. A higher level makes a larger code for the same text; `boostErrorCorrection` raises the level for free when the code size stays the same, and `minVersion` keeps a short text from making a tiny code. A text too long for the largest code puts `data-overflow` on every part, empties the Frame and disables the DownloadTrigger, and a development warning says by how much. `encodeQrCode`, `qrCodeToSVG`, `qrCodeToDataURL` and `qrCodeToBlob` give the same code outside the parts, for an email or a print.

## Pattern

An image with a text alternative (`role="img"` named by its text)

## Keyboard

QrCode has no keys of its own. The image takes no focus; the DownloadTrigger is a native button, so `Enter` and `Space` press it, and `Tab` passes over it while the text does not fit.

## Accessibility

| Part            | Sets                                                                                                                                     | So that                                                                                 |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Frame           | an `svg` with `role="img"`, named "QR code: " and the text (`labels`), or by `aria-label` or `aria-labelledby`                           | a screen reader reads what the code holds, which a person who cannot scan it needs most |
| Frame           | while the text does not fit: no role and no name, `aria-hidden="true"`                                                                   | an empty image is not announced                                                         |
| Pattern         | a `path` with no role                                                                                                                    | the modules are not read one by one                                                     |
| Overlay         | `aria-hidden="true"`                                                                                                                     | the logo does not add a second name to the code                                         |
| DownloadTrigger | a `button` of type `button` named by its text, or "Download QR code" (`labels`) when it has none; `disabled` while the text does not fit | the button says what it saves, and cannot save an empty file                            |
| Root            | a `div` with no role                                                                                                                     | the parts are read in the order they are placed                                         |

- Contrast: keep dark modules on a light ground with a 3:1 contrast at least (WCAG 1.4.11); many scanners do not read a code drawn light on dark, so the Frame keeps its light background in a dark theme.
- Text: show the link or the text beside the code where it fits, for a person who cannot scan it; the Frame's name gives it to a screen reader.
- Overlay: cover less of the code than the level allows; at `H` keep the logo under about a fifth of the width.
- Screen readers: how VoiceOver, NVDA and JAWS read the image and its name has not been tested by hand.

## Focus order

1. The image is not focusable; focus passes over it.
2. Each DownloadTrigger is one Tab stop, in the order placed, and none while the text does not fit unless `focusableWhenDisabled` is set.

## Or something else

| Component              | Pick it when                                                         |
| ---------------------- | -------------------------------------------------------------------- |
| [Clipboard](clipboard) | the text is pasted on the same device rather than scanned by another |
| [Avatar](avatar)       | the image is a picture of a person or a place, not a code to scan    |

## Examples

| Example    | How                                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------------------- |
| `hero`     | A link drawn as a QR code, black on white with its quiet zone.                                            |
| `logo`     | The same link at level `H`, with a logo in an Overlay over the middle.                                    |
| `download` | Two DownloadTriggers that save the code as a PNG and as an SVG file named `ticket-42`.                    |
| `overflow` | A button that swaps the link for a 3000-character text, which marks every part and disables the download. |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .Frame path {
    transition: opacity 150ms;
  }
  .Frame[data-overflow] path {
    opacity: 0;
  }
}
```

QrCode has no open or close state; a new `value` redraws the Pattern at once. `data-overflow` can fade the image out when the text stops fitting.
