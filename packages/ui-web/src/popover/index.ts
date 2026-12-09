import {
  createPopoverHandle,
  PopoverHandle,
  popoverPrimitive,
  popoverTags,
} from '@hamur/ui-dom/popover'
import { definePopup } from '../internals/popup'
import type { PopupEntry } from '../internals/popup'

/** A popup anchored to its trigger: `<hamur-popover>` and its parts. */
export const Popover: PopupEntry<
  typeof popoverPrimitive,
  typeof popoverTags,
  typeof PopoverHandle,
  typeof createPopoverHandle
> = {
  ...definePopup(popoverPrimitive, popoverTags),
  Handle: PopoverHandle,
  createHandle: createPopoverHandle,
}

export { PopoverHandle, createPopoverHandle }
