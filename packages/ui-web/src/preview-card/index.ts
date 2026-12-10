import {
  createPreviewCardHandle,
  PreviewCardHandle,
  previewCardPrimitive,
  previewCardTags,
} from '@hamur/ui-dom/preview-card'
import { definePopup } from '../internals/popup'
import type { PopupEntry } from '../internals/popup'

/** A popup that previews a link's target on hover: `<hamur-preview-card>` and its parts. */
export const PreviewCard: PopupEntry<
  typeof previewCardPrimitive,
  typeof previewCardTags,
  typeof PreviewCardHandle,
  typeof createPreviewCardHandle
> = {
  ...definePopup(previewCardPrimitive, previewCardTags),
  Handle: PreviewCardHandle,
  createHandle: createPreviewCardHandle,
}

export { PreviewCardHandle, createPreviewCardHandle }
