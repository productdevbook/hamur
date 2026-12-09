import { weekCalendarPrimitive } from '@hamur/ui-dom/week-calendar'
import {
  WeekPickerFieldLink,
  getWeekPickerCalendarProps,
  getWeekPickerCloseLabel,
  getWeekPickerPopupAttrs,
  getWeekPickerTriggerAttrs,
  getWeekPickerValueLabel,
  weekPickerModel,
  weekPickerPrimitive,
  weekPickerTags,
} from '@hamur/ui-dom/week-picker'
import type { WeekPickerApi } from '@hamur/ui-dom/week-picker'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import '../week-calendar/index'
import { addStatus } from '../internals/commit'
import { changeEvents } from '../internals/events'
import { groupRoot, isRtl } from '../internals/field'
import { listForm } from '../internals/list-form'
import {
  definePickerPopover,
  followSelect,
  joinHooks,
  ownLabels,
  pickerLink,
  writeAttrs,
} from '../internals/picker'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import { fallbackText } from '../internals/text'

type Props = Record<string, any>
type Element = { new (): HTMLElement; prototype: HTMLElement }

const ROOT = `${ELEMENT_PREFIX}-week-picker`
const CALENDAR = `${ROOT}-calendar`
const apiOf = (picker: AnyInstance) => picker.api as unknown as WeekPickerApi

let last: unknown[] = []
let token = {}
/** What the Trigger and the Popup read: the model, the Field's state and the label's id. */
const read = (state: unknown, options: unknown) => {
  const next = [
    weekPickerModel(state, options),
    (state as Props).field,
    (state as Props).labelledBy,
  ]
  if (next.some((value, index) => value !== last[index])) {
    last = next
    token = {}
  }
  return token
}

const popover = definePickerPopover(ROOT, weekPickerPrimitive.name, {
  trigger: (picker, own) => getWeekPickerTriggerAttrs(picker, own),
  popup: (picker, own) => getWeekPickerPopupAttrs(picker, own),
  close: (picker, own) =>
    getWeekPickerCloseLabel(weekPickerModel(picker.state, picker.options), own),
  api: (picker) => apiOf(picker) as never,
  model: read,
})

const parts = defineParts(weekPickerPrimitive, weekPickerTags, {
  form: listForm({ slots: ['hiddenInput'], main: 'hiddenInput' }),
  formAssociated: true,
  parts: {
    root: joinHooks(
      groupRoot(WeekPickerFieldLink, { scoped: false, groupField: true }),
      popover.rootHooks,
      { options: (host) => changeEvents(host, ['visibleMonth', 'highlight']) },
    ),
    value: fallbackText(
      (view, host) =>
        getWeekPickerValueLabel(
          weekPickerModel(view.state, view.options),
          (host as Props).placeholder,
        ) as string | null,
    ),
  },
})
;(parts.Root.prototype as Props).onOpenChangeComplete = undefined

const { pickerOf, follow } = pickerLink(weekPickerPrimitive.name)

/** The Calendar: a WeekCalendar root that reads the picker's calendar props, with its status region. */
const calendar = defineParts(
  weekCalendarPrimitive,
  { root: 'div' },
  {
    names: { root: CALENDAR, parts: CALENDAR },
    parts: {
      root: {
        options(host) {
          const picker = pickerOf(host)
          const own = ownLabels(host)
          const named = own['aria-label'] != null || own['aria-labelledby'] != null
          const props = picker ? getWeekPickerCalendarProps(picker, named) : {}
          const { 'aria-label': _, ...rest } = props
          return { direction: isRtl(host) ? 'rtl' : 'ltr', ...rest }
        },
        bind(element, _, part) {
          const own = ownLabels(element)
          const named = own['aria-label'] != null || own['aria-labelledby'] != null
          const unstatus = addStatus(part.host, `${ELEMENT_PREFIX}-week-calendar-status`, 'append')
          const stop = follow(part.host, part.refresh, (picker) => {
            const write = () =>
              !named &&
              writeAttrs(element, {
                'aria-label': getWeekPickerCalendarProps(picker, false)['aria-label'] as string,
              })
            write()
            return followSelect(
              picker,
              (state, options) => getWeekPickerCalendarProps(picker, named, [state, options]),
              () => {
                write()
                part.refresh()
              },
            )
          })
          return () => {
            if (stop) stop()
            unstatus()
          }
        },
      },
    },
  },
)

/**
 * A button that shows the chosen week and opens a popup week calendar: `<hamur-week-picker>` (no
 * element of its own) around its Trigger with the Value, and the Portal, Positioner, Popup with
 * the `<hamur-week-picker-calendar>` and a Close. The value is the week's first day, `2026-11-08`.
 * Form-associated: the form gets it under its `name`.
 */
export const WeekPicker: Record<
  'Root' | 'Trigger' | 'Value' | 'Portal' | 'Positioner' | 'Popup' | 'Calendar' | 'Close',
  Element
> = {
  Root: parts.Root,
  Trigger: popover.parts.Trigger,
  Value: parts.Value,
  Portal: popover.parts.Portal,
  Positioner: popover.parts.Positioner,
  Popup: popover.parts.Popup,
  Calendar: calendar.Root,
  Close: popover.parts.Close,
}
