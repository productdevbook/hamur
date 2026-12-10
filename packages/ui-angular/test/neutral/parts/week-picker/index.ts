import {
  WeekPickerCalendar,
  WeekPickerClose,
  WeekPickerPopup,
  WeekPickerPositioner,
  WeekPickerRoot,
  WeekPickerTrigger,
  WeekPickerValue,
  WeekPickerPortal,
} from '../../../../src/week-picker'
import type { PartDef } from '../../renderer'
import { popoverBasedPortal } from '../popover/based'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

const ROOT_OUTPUTS: PartDef['outputs'] = {
  onValueChange: ['valueChange', (event) => [event.value, event.details]],
  onOpenChange: ['openChange', (event) => [event.open, event.details]],
  onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
  onVisibleMonthChange: ['visibleMonthChange', (event) => [event.value, event.details]],
  onHighlightChange: ['highlightChange', (value) => [value]],
}

export const WeekPicker = {
  Root: { ...part(WeekPickerRoot, 'div', ROOT_OUTPUTS), noElement: true } satisfies PartDef,
  Trigger: part(WeekPickerTrigger, 'button'),
  Value: part(WeekPickerValue, 'span'),
  Portal: popoverBasedPortal(WeekPickerPortal, 'hamurWeekPickerPortal', 'WeekPicker'),
  Positioner: part(WeekPickerPositioner, 'div'),
  Popup: part(WeekPickerPopup, 'div'),
  Calendar: part(WeekPickerCalendar, 'div'),
  Close: part(WeekPickerClose, 'button'),
}
