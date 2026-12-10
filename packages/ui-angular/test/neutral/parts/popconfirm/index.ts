import {
  PopconfirmArrow,
  PopconfirmCancel,
  PopconfirmConfirm,
  PopconfirmDescription,
  PopconfirmHandle,
  PopconfirmPopup,
  PopconfirmPortal,
  PopconfirmPositioner,
  PopconfirmRoot,
  PopconfirmTitle,
  PopconfirmTrigger,
  createPopconfirmHandle,
} from '../../../../src/popconfirm'
import type { PartDef } from '../../renderer'
import { popoverBasedPortal } from '../popover/based'

const openChange: PartDef['outputs'] = {
  onOpenChange: ['openChange', (event) => [event.open, event.details]],
  onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
}

export const Popconfirm = {
  Root: {
    kind: 'part',
    directive: PopconfirmRoot,
    tag: 'div',
    outputs: openChange,
    noElement: true,
  } satisfies PartDef,
  Trigger: {
    kind: 'part',
    directive: PopconfirmTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Portal: popoverBasedPortal(PopconfirmPortal, 'hamurPopconfirmPortal', 'Popconfirm'),
  Positioner: {
    kind: 'part',
    directive: PopconfirmPositioner,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Popup: { kind: 'part', directive: PopconfirmPopup, tag: 'div', outputs: {} } satisfies PartDef,
  Arrow: { kind: 'part', directive: PopconfirmArrow, tag: 'div', outputs: {} } satisfies PartDef,
  Title: { kind: 'part', directive: PopconfirmTitle, tag: 'h2', outputs: {} } satisfies PartDef,
  Description: {
    kind: 'part',
    directive: PopconfirmDescription,
    tag: 'p',
    outputs: {},
  } satisfies PartDef,
  Cancel: {
    kind: 'part',
    directive: PopconfirmCancel,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Confirm: {
    kind: 'part',
    directive: PopconfirmConfirm,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Handle: PopconfirmHandle,
  createHandle: createPopconfirmHandle,
}
