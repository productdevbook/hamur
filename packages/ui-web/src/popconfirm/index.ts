import {
  createPopconfirmHandle,
  PopconfirmHandle,
  popconfirmPrimitive,
  popconfirmTags,
} from '@hamur/ui-dom/popconfirm'
import { definePopup } from '../internals/popup'
import type { PopupEntry } from '../internals/popup'

/** A popover that asks to confirm an action: `<hamur-popconfirm>` and its parts. */
export const Popconfirm: PopupEntry<
  typeof popconfirmPrimitive,
  typeof popconfirmTags,
  typeof PopconfirmHandle,
  typeof createPopconfirmHandle
> = {
  ...definePopup(popconfirmPrimitive, popconfirmTags),
  Handle: PopconfirmHandle,
  createHandle: createPopconfirmHandle,
}

export { PopconfirmHandle, createPopconfirmHandle }
