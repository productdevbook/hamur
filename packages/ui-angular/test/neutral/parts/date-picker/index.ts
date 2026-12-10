import {
  DatePickerCalendar,
  DatePickerClose,
  DatePickerControl,
  DatePickerPopup,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerRoot,
  DatePickerTrigger,
  DatePickerPortal,
} from '../../../../src/date-picker'
import type { PartDef } from '../../renderer'
import { DATE_FIELD_PARTS } from '../date-field'
import { popoverBasedPortal } from '../popover/based'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const ROOT_OUTPUTS: PartDef['outputs'] = {
  onValueChange: ['valueChange', (event) => [event.value, event.details]],
  onOpenChange: ['openChange', (event) => [event.open, event.details]],
  onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
  onVisibleMonthChange: ['visibleMonthChange', (event) => [event.value, event.details]],
  onVisibleYearChange: ['visibleYearChange', (event) => [event.value, event.details]],
  onViewChange: ['viewChange', (event) => [event.value, event.details]],
  onIncompleteChange: ['incompleteChange', (event) => [event.value, event.details]],
}

/** The parts both pickers share after their Control and inputs. */
export const DATE_PICKER_PARTS = {
  Trigger: part(DatePickerTrigger, 'button'),
  Portal: popoverBasedPortal(DatePickerPortal, 'hamurDatePickerPortal', 'DatePicker'),
  Positioner: part(DatePickerPositioner, 'div'),
  Popup: part(DatePickerPopup, 'div'),
  Calendar: part(DatePickerCalendar, 'div'),
  Preset: part(DatePickerPreset, 'button'),
  Close: part(DatePickerClose, 'button'),
}

export const DatePicker = {
  Root: { ...part(DatePickerRoot, 'div', ROOT_OUTPUTS), noElement: true } satisfies PartDef,
  Control: part(DatePickerControl, 'div'),
  ...DATE_FIELD_PARTS,
  ...DATE_PICKER_PARTS,
}
