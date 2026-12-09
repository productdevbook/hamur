# SignaturePad

## Intro

A surface the reader signs with a mouse, a finger or a pen. `Root` holds the strokes, `value` or `defaultValue`, each a list of points with their pressure, and calls `onValueChange` once per finished stroke, Clear, Undo, Redo, shortcut, imperative action and form reset; `Control` is the surface drawn on, `Strokes` the `svg` that draws every stroke as a path filled with the text colour, and `Guide` an optional baseline or "×" under the ink. `Clear`, `Undo` and `Redo` are always rendered, and are `aria-disabled` while there is nothing to clear, undo or redo.

`minStrokeWidth` and `maxStrokeWidth` set the ink's width at no and at full pressure; a pen's own pressure is kept, and a mouse or a finger gets one from its speed. Every change is a step that Undo takes back, so Clear can be undone too. With a `name`, a hidden input submits the strokes in `format`: a PNG data URL by default, JPEG, WebP, SVG or the JSON of the points. `required` makes an empty pad invalid, and Field's `validate` receives the strokes, so `getSignatureBounds` can refuse a signature that is too small. `actionsRef` gives clear, undo and redo, and the export as SVG markup, a data URL or a Blob, trimmed to the strokes by default. `signatureToSVG`, `signatureToDataURL` and `signatureToBlob` export a value without a pad.

## Pattern

A drawing surface for a handwritten signature, with buttons to undo, redo and clear

## Keyboard

| Keys                           | Does                                                                       | Part    | Test                                                                                                                                              |
| ------------------------------ | -------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Control+z`, `Meta+z`          | Undoes the last stroke, Clear or Redo                                      | Control | `../behavior-tests/src/signature-pad/SignaturePad.test.tsx` "$name on the Control undoes, reason keyboard, and is prevented"                      |
| `Control+Shift+z`, `Control+y` | Redoes the step that was undone                                            | Control | `../behavior-tests/src/signature-pad/SignaturePad.test.tsx` "$name on the Control redoes, reason keyboard, and is prevented"                      |
| `Delete`, `Backspace`          | Clears the strokes, as one step Undo can take back                         | Control | `../behavior-tests/src/signature-pad/SignaturePad.test.tsx` "$key on the Control clears, reason keyboard, is prevented, and can be undone"        |
| `Escape`                       | During a stroke, drops it and keeps a Dialog around the pad open           | Control | `../behavior-tests/src/signature-pad/SignaturePad.test.tsx` "Escape during a stroke drops it, is prevented, and leaves a surrounding Dialog open" |
| `Escape`                       | Without a stroke, is left to what is around the pad                        | Control | `../behavior-tests/src/signature-pad/SignaturePad.test.tsx` "Escape when not drawing is not handled and closes the Dialog"                        |
| `Control+z`                    | Held down, undoes step by step                                             | Control | `../behavior-tests/src/signature-pad/SignaturePad.test.tsx` "a held Ctrl+Z undoes step by step"                                                   |
| `Enter`, `Space`               | Undoes, and keeps focus on the button when nothing is left to undo         | Undo    | `../behavior-tests/src/signature-pad/SignaturePad.test.tsx` "activating Undo from the keyboard until nothing is left keeps focus on it"           |
| `Tab`                          | Reaches Clear and Undo on an empty pad too, where they are `aria-disabled` | Clear   | `../behavior-tests/src/signature-pad/SignaturePad.test.tsx` "on an empty pad Clear and Undo are aria-disabled and stay in the tab order"          |

## Accessibility

| Part    | Sets                                                                                                                                                                                                    | So that                                                                                                   |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Control | `role="application"` with the role description "signature pad", one Tab stop, named by the Field's label, described by a hidden "Empty" or "Signed" (and "Required"), the Field's description and error | a screen reader passes the pointer through, says what the surface is, whether it is signed and what to do |
| Strokes | `aria-hidden="true"` and `focusable="false"` on the `svg`                                                                                                                                               | the ink is a picture of the value, not something to read                                                  |
| Guide   | `aria-hidden="true"`                                                                                                                                                                                    | the baseline and its "×" are not read                                                                     |
| Clear   | a `button` named "Clear" and the Field's label ("Clear Signature"), `aria-disabled` and still focusable while the pad is empty                                                                          | focus stays on the button after it has done its work, and its name says which pad it clears               |
| Undo    | the same with "Undo", `aria-disabled` while there is nothing to undo                                                                                                                                    | the same                                                                                                  |
| Redo    | the same with "Redo", `aria-disabled` until something is undone                                                                                                                                         | the same                                                                                                  |
| Root    | no role; the hidden input of the form and a polite status after it that says "Signature cleared", "Undone" or "Redone"                                                                                  | a change made with a button or a key is announced once, as focus does not move to the strokes             |

- Alternatives: drawing is path-based, and WCAG 2.5.1 allows that for a signature, "although acknowledging something or confirming your identity need not be". Where the drawing itself is not the point, give the reader a way to sign without it: the `draw-or-type` example types a name instead, and the pad is not required while the name is filled.
- No keyboard drawing: arrow keys would not make a recognisable signature, so the Control takes no drawing keys (the exception of WCAG 2.1.1 for free-hand input); the shortcuts, Clear, Undo and Redo work from the keyboard.
- Name: inside a Field, `Field.Label` names the Control and the three buttons; outside one, give the Control an `aria-label`. `labels` gives every text the component writes, for a translated app.
- Target size: the examples draw Clear, Undo and Redo at least 24 by 24 CSS px, the minimum of WCAG 2.5.8.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the Control, its role description and the announcements has not been tested by hand.
- Server rendering: the server writes the Control with its role and state text, the paths of `defaultValue` and the hidden input; a PNG, JPEG or WebP form value is written once the page runs.

## Focus order

1. The Control is one Tab stop, then Clear, Undo and Redo in their order in the page, each focusable while unavailable.
2. A press on the Control focuses it without scrolling the page, so a shortcut works right after a stroke; a press on the Field's label focuses it too.
3. Clear, Undo and Redo leave focus where it is, and nothing takes focus on mount or on a form reset.

## Or something else

| Component                      | Pick it when                                                 |
| ------------------------------ | ------------------------------------------------------------ |
| [Input](input)                 | a typed name is enough to sign, or is offered beside the pad |
| [File Upload](file-upload)     | the reader sends a photo or a scan of a signature on paper   |
| [Image Cropper](image-cropper) | an existing picture is framed, not drawn                     |

## Examples

| Example        | How                                                                                                                                    |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`         | A pad in a Field with a label, a description, a dashed baseline with an "×", and Undo, Redo and Clear.                                 |
| `form`         | A `required` pad in a Form with a `validate` that refuses a signature under 60 px wide; Send shows the PNG data URL, Reset empties it. |
| `draw-or-type` | Tabs to draw a signature or type a name in an Input; the pad is required only while the name is empty.                                 |
| `export`       | Export SVG and Export PNG show the SVG markup and the PNG data URL that `actionsRef` exports, trimmed to the strokes.                  |

## Animation

SignaturePad has nothing to animate: a stroke is drawn as the pointer moves. `data-drawing` on the Root, the Control and the stroke's own `path` lets the app style the stroke in progress, and `data-empty` a pad with no strokes, with its own CSS.
