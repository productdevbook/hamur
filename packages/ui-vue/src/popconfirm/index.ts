import {
  createPopconfirmHandle,
  PopconfirmHandle,
  popconfirmPrimitive,
  popconfirmTags,
} from '@hamur/ui-dom/popconfirm'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import type { PopoverChangeEventDetails } from '../popover'

const parts = anchoredPopupParts(popconfirmPrimitive, popconfirmTags, 'Popconfirm')

export type { PopconfirmConfirmDetails } from '@hamur/ui-core'
export type PopconfirmChangeEventDetails = PopoverChangeEventDetails

export const PopconfirmRoot = parts.Root
export const PopconfirmTrigger = parts.Trigger
export const PopconfirmPortal = parts.Portal
export const PopconfirmPositioner = parts.Positioner
export const PopconfirmPopup = parts.Popup
export const PopconfirmArrow = parts.Arrow
export const PopconfirmTitle = parts.Title
export const PopconfirmDescription = parts.Description
export const PopconfirmCancel = parts.Cancel
export const PopconfirmConfirm = parts.Confirm

export { PopconfirmHandle, createPopconfirmHandle }

export const Popconfirm = {
  Root: parts.Root,
  Trigger: parts.Trigger,
  Portal: parts.Portal,
  Positioner: parts.Positioner,
  Popup: parts.Popup,
  Arrow: parts.Arrow,
  Title: parts.Title,
  Description: parts.Description,
  Cancel: parts.Cancel,
  Confirm: parts.Confirm,
  Handle: PopconfirmHandle,
  createHandle: createPopconfirmHandle,
}
