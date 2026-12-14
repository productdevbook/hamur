# FileUpload

## Intro

A drop zone and the list of the files it holds. The `Dropzone` is a button named by its content: a press, `Enter` or `Space` opens the file picker, a drop adds the dropped files, and a paste adds pasted files while focus is inside the Root. In a text field inside the Root, a paste that also holds text is text: Word, Excel and some pages put a picture of the copied content beside the text, and that picture is not attached. Text that only names the pasted files (their names or paths, as a file manager's copy may carry) or gives an address (a copied image's) does not count, so those files are still attached. A `Trigger` opens the picker too, alone or inside the `Dropzone`; with a `Trigger` inside, the `Dropzone` drops its role and the `Trigger` is the one Tab stop. One real `input type="file"`, hidden from sight and from assistive technology, holds the files, so a form submits them under `name`.

The value is always a `File[]`, `[]` by default: without `multiple` a new file replaces it, with `multiple` new files are appended. `accept` takes the input's string (`image/*`, `.pdf,application/pdf`), and `maxFiles`, `maxSize`, `minSize` and `validate` set the limits. A file that fails a check is not added: it goes to the rejections with its reasons (`file-invalid-type`, `file-too-large`, `file-too-small`, `too-many-files`, `duplicate`, `custom`), which `List` with `rejected` shows. A dropped folder is read into its files. `onValueChange` reports the reason: `input-change`, `drop`, `input-paste`, `item-remove-press`, `clear-press` or `none` (a form reset).

`List` renders one `Item` per file. `ItemName` shows the name, `ItemSize` the size in decimal units ("1.23 MB", formatted with `locale`), `ItemPreview` an image file's preview, `ItemError` a rejection's reasons, and `ItemRemove` a button named "Remove {name}" that removes its file, or "Dismiss {name}" on a rejection. `Clear` removes every file and rejection. A built-in status region announces what was added, removed and rejected. While files are dragged over it the `Dropzone` gets `data-dragging` and `data-drag-accept` or `data-drag-reject`, and the Root gets `data-dragging`; `data-max-reached` marks a full Root. In a [Field](field) the `Dropzone` takes its label, its description, its errors and `required`; a rejection never makes the Field invalid.

## Pattern

Button (the Dropzone and the Trigger open the file picker) with a list of files

## Keyboard

| Keys                             | Does                                                                                                        | Part       | Test                                                                                                                                              |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Tab`                            | Moves to the `Dropzone`, one Tab stop; the hidden input is skipped                                          | Dropzone   | `../behavior-tests/src/file-upload/FileUpload.test.tsx` "is one Tab stop: the hidden input is skipped"                                            |
| `Enter`, `Space`                 | Opens the file picker once: `Enter` on keydown, `Space` on keyup; focus stays on the `Dropzone`             | Dropzone   | `../behavior-tests/src/file-upload/FileUpload.test.tsx` "opens the picker once on Enter (keydown) and once on Space (keyup)"                      |
| `Tab` with a `Trigger` inside    | Moves to the `Trigger`, the one Tab stop; the `Dropzone` has no role and no Tab stop                        | Dropzone   | `../behavior-tests/src/file-upload/FileUpload.test.tsx` "has no role and no tab stop, and the Trigger is the one Tab stop"                        |
| `Enter`, `Space` on `Trigger`    | Opens the file picker                                                                                       | Trigger    | `../behavior-tests/src/file-upload/FileUpload.test.tsx` "is a type="button" button named by its content that opens the picker on click and Enter" |
| `Control+V`, `Meta+V`            | Adds the pasted files while focus is inside the Root, with reason `input-paste`; a text paste, or a paste into a text field that also holds text, is left alone | Root       | `../behavior-tests/src/file-upload/FileUpload.test.tsx` "adds pasted files while the Dropzone is focused, with reason input-paste"                |
| `Enter`, `Space` on `ItemRemove` | Removes its file; focus moves to the next remove button, then the previous one, then the `Dropzone`         | ItemRemove | `../behavior-tests/src/file-upload/FileUpload.test.tsx` "moves focus to the next remove button, then the previous one, then the Dropzone"         |
| `Enter`, `Space` on `Clear`      | Empties the value and the rejections with reason `clear-press`; focus stays on `Clear`                      | Clear      | `../behavior-tests/src/file-upload/FileUpload.test.tsx` "empties the value and the rejections with reason clear-press and keeps focus"            |

## Accessibility

| Part       | Sets                                                                                                                              | So that                                                                                                     |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Dropzone   | `role="button"`, `tabindex="0"`, named by its content and `Field.Label`, described by `Field.Description`; no `aria-label`        | the drop zone is read as the button it is, with the text it shows; a development build warns without a name |
| Dropzone   | no role and no Tab stop when a `Trigger` is inside it, or with `openOnPress={false}`                                              | there is never a button inside a button                                                                     |
| Trigger    | a `button` with `type="button"`, named by its content, labelled by `Field.Label` when it is the only control                      | the picker opens from a real button that never submits the form                                             |
| Root       | one `input type="file"` with `aria-hidden="true"` and `tabindex="-1"`; focus that reaches it moves to the `Dropzone` or `Trigger` | the files are submitted with the form while the input is never a stop of its own                            |
| List       | a `ul`                                                                                                                            | the files are read as a list with a count                                                                   |
| Item       | an `li` for each file, in the order of the value                                                                                  | each file is one entry of the list                                                                          |
| ItemRemove | a `button` with `type="button"`, named "Remove {name}" or, on a rejection, "Dismiss {name}" (`labels`), or by its text            | each button says which file it removes                                                                      |
| ItemError  | an id that is the `aria-describedby` of the item's `ItemRemove`                                                                   | the reason a file was not added is read with the button that dismisses it                                   |
| Clear      | a `button` named "Remove all files" (`labels.clear`) or by its text; disabled but focusable while there is nothing to clear       | clearing is reached without a press on each file                                                            |
| Root       | one polite, atomic `role="status"` region, empty on mount, always mounted                                                         | "brief.pdf added", "2 files added", a removal and a rejection with its reason are announced                 |

- Rejections: a file that fails a check is listed and announced with its reason, and the Field stays valid; no button gets `aria-invalid`. A Field error, such as the one for a missing file with `required`, describes the `Dropzone`.
- Drag state: `data-dragging`, `data-drag-accept` and `data-drag-reject` are for sight only, and drag enter and leave are not announced (`labels.dragEnter` turns that on). The examples draw a rejected drag with a dashed frame and the words "Not accepted here", not with colour alone (WCAG 1.4.1).
- Names: `labels` sets every text in one place (the remove, dismiss and clear names, the rejection messages and the announcements, with `{name}`, `{count}` and `{reason}` replaced), and `locale` formats the sizes in them. Text or an `aria-label` on an `ItemRemove` or `Clear` names it instead.
- Previews: `ItemPreview` has `alt=""` by default, since `ItemName` says the name next to it; give it an `alt` when the image is the only thing that names the file.
- Target size: the examples draw every remove button at 32 by 32 CSS px, above the 24 by 24 of WCAG 2.5.8, and the drop zone far larger.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the status region after a drop has not been tested by hand. A drop is a pointer gesture; the `Dropzone` or `Trigger` opens the picker for everyone else (WCAG 2.5.7 is about drags that move things, and here the picker is the alternative).
- Server rendering: the parts, the list of a `defaultValue` and the empty status region are rendered on the server; the input takes its files after mount, since a file input cannot be given files in markup.

## Focus order

1. The `Dropzone` is one Tab stop, or the `Trigger` when there is no button `Dropzone`. Nothing takes focus on mount, and the hidden input is never a stop.
2. Every `ItemRemove` is a Tab stop after it, in the order of the files, then `Clear`.
3. After a removal focus moves to the next remove button, else the previous one, else the `Dropzone` (or the `Trigger` without one). After `Clear` focus stays on it.
4. A read-only upload keeps its Tab stops with `aria-disabled`; a disabled one has none. A required, empty upload in a [Form](form) gets focus on submit, on its `Dropzone`.

## Or something else

| Component        | Pick it when                                                                         |
| ---------------- | ------------------------------------------------------------------------------------ |
| [Input](input)   | the value is text, such as a link to a file that is already online                   |
| [Button](button) | one action starts an upload that your own code handles, with no list of files kept   |
| [Field](field)   | you only need a label, a description and an error around a plain `input type="file"` |

## Examples

| Example   | How                                                                                                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`    | A `multiple` drop zone that starts with `brief.pdf`, a list of names and sizes with a remove button each, the rejections below, and "Remove all".                                     |
| `images`  | `accept="image/*"`, `maxFiles={4}` and `maxSize` of 1 MB: a "Choose images" `Trigger` inside the drop zone, previews in a grid, and the files past the limits listed with the reason. |
| `form`    | A required PDF in a [Field](field) of a [Form](form): Send without a file shows "Attach your résumé before you send.", and with one the form submits `resume=` and the file's name.   |
| `compact` | A `Trigger` alone, without `multiple`: "Upload avatar" picks one image, a new pick replaces it, and the file shows as a chip with its size.                                           |

## Animation

File Upload has no open or close state to animate; transition the `Dropzone` on `data-dragging` and `data-drag-reject`, and the items as they enter the `List`.
