# Attachment

A card for one file or image: its media, name, details, upload state and actions.

## Usage

Put `AttachmentMedia` (an icon, or `variant="image"` with an `img`), `AttachmentContent` (with `AttachmentTitle` and `AttachmentDescription`) and `AttachmentActions` (with `AttachmentAction` buttons) inside `Attachment`. `state` (`idle`, `uploading`, `processing`, `error` or `done`) dims the image, pulses the title and colours an error; `size` and `orientation` set the card's spacing and layout. `AttachmentTrigger` covers the card with one button or link; `AttachmentGroup` scrolls a row of attachments. The card shows a file; to pick or drop files, use [File Upload](/ui/components/file-upload).

## Examples

| Example | Shows                                              |
| ------- | -------------------------------------------------- |
| Default | A PDF being uploaded and an image, each removable. |
