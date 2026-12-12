import { Directive, ElementRef, computed, effect, inject, input, untracked } from '@angular/core'
import type { Signal } from '@angular/core'
import type { DateFieldKind } from '@hamur/ui-core'
import {
  getPickerAnchor,
  getPickerCalendarProps,
  getPickerFieldProps,
  getPickerPopupProps,
  getPickerTriggerProps,
  isPickerDisabled,
} from '@hamur/ui-dom/picker-primitive'
import {
  CALENDAR_PRIMITIVES,
  injectCalendarRoot,
  provideCalendarOwner,
} from '../calendar/calendarParts'
import { CalendarRootBase } from '../calendar/parts'
import type { CalendarRootState } from '../calendar/parts'
import { DateFieldRootBase } from '../date-field/DateFieldRoot'
import type { DateFieldKindInputs, DateFieldRootSource } from '../date-field/DateFieldRoot'
import { provideSegmentFieldOwner } from '../date-field/segmentFieldParts'

import { provideDefaultInputs } from '../internals/defaultInputs'
import type { ClassNameInput, StyleInput } from '../internals/hostProps'
import { createRoot, injectPart } from '../internals/primitive'
import { withAdded } from '../internals/popupAdded'
import type { PartHooks } from '../internals/primitive'
import { providePopupPortal } from '../internals/primitive-popup'
import { providePopupPositioner } from '../internals/primitive-popup-anchored'
import {
  PopoverClose,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTrigger,
} from '../popover/parts'
import { provideMutedField } from './context'
import { pickerOf, pickerShapeOf } from './pickerParts'

type PickerFieldValue = string

/** The field's options before the Root's inputs are bound: controlled, and empty. */
const EARLY: Record<string, any> = {
  value: null,
  onValueChange: () => false,
  onIncompleteChange: () => {},
}

/**
 * The options of the date field that is a picker's Control (no `type`) or a range's Input: the
 * primitive's `getPickerFieldProps`, read each time the picker changes.
 */
export function pickerFieldSource(
  owner: object,
  type: () => 'start' | 'end' | undefined,
): { source: DateFieldRootSource<PickerFieldValue>; props: Signal<Record<string, any>> } {
  const picker = pickerOf(owner)
  const props = computed(() => {
    if (!picker.ready()) return EARLY
    const [state, options] = picker.view()
    return getPickerFieldProps(picker.instance(), type(), [state, options]) as Record<string, any>
  })
  return {
    props,
    source: {
      value: () => props()['value'],
      defaultValue: () => undefined,
      locale: () => props()['locale'],
      forceLeadingZeros: () => props()['forceLeadingZeros'],
      placeholderValue: () => props()['placeholderValue'],
      today: () => props()['today'],
      timeZone: () => props()['timeZone'],
      autoAdvance: () => props()['autoAdvance'],
      segmentRole: () => props()['segmentRole'],
      labels: () => props()['labels'],
      disabled: () => props()['disabled'],
      readOnly: () => props()['readOnly'],
      required: () => props()['required'],
      invalid: () => props()['invalid'],
      name: () => props()['name'],
      form: () => props()['form'],
      inputRef: () => props()['inputRef'],
      isFocusInside: () => props()['isFocusInside'],
      commit: (value, details) => {
        const kept = props()['onValueChange'](value, details)
        return kept !== false && !details.isCanceled
      },
      incompleteChange: (parts, details) => props()['onIncompleteChange'](parts, details),
    },
  }
}

/** The kind inputs of a picker's date field: the limits and the unavailable values. */
export function pickerKindInputs(props: Record<string, any>): DateFieldKindInputs {
  return {
    min: props['min'],
    max: props['max'],
    step: props['step'],
    hourCycle: props['hourCycle'],
    granularity: props['granularity'],
    isDateUnavailable: props['isDateUnavailable'],
    autoComplete: props['autoComplete'],
  }
}

export function pickerFieldKindOf(owner: object): DateFieldKind {
  const { unit } = pickerShapeOf(pickerOf(owner).root.primitive)
  return (unit === 'day' ? 'date' : unit) as DateFieldKind
}

/**
 * The group that holds the field and the trigger, and the element the popup is anchored to. It is
 * the field's root (`DateField.Root` with the picker's options): it is named by the Field label,
 * shows the Field's validity, and counts the popup as inside it, so moving focus into the calendar
 * neither touches nor validates the field. Alt+Down on a segment opens the popup. Apply it to a
 * `div`; the parts inside are DateField's (`hamurDatePickerInput`, `hamurDatePickerSegment`,
 * `hamurDatePickerClear`, or the `hamurDateField*` ones).
 */
@Directive({
  selector:
    '[hamurDatePickerControl], [hamurMonthPickerControl], [hamurYearPickerControl], [hamurTimePickerControl]',
  exportAs: 'hamurDatePickerControl',
  providers: [...provideSegmentFieldOwner(() => DatePickerControl)],
  host: {
    '[attr.data-popup-open]': "popupOpen() ? '' : null",
    '(keydown)': 'onKeyDown($event)',
  },
})
export class DatePickerControl extends DateFieldRootBase<PickerFieldValue> {
  private fieldProps: Signal<Record<string, any>> | undefined

  protected createSource(): DateFieldRootSource<PickerFieldValue> {
    const { source, props } = pickerFieldSource(this, () => undefined)
    this.fieldProps = props
    return source
  }

  protected override readyGate() {
    return pickerOf(this).ready
  }

  protected readKind(): DateFieldKind {
    return pickerFieldKindOf(this)
  }

  protected readKindInputs(): DateFieldKindInputs {
    return pickerKindInputs(this.fieldProps!())
  }

  protected popupOpen() {
    return pickerOf(this).view()[1].open
  }

  protected onKeyDown(event: KeyboardEvent) {
    pickerOf(this).api().controlKeyDown(event)
  }

  constructor() {
    super()
    const picker = pickerOf(this)
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    effect((onCleanup) => {
      untracked(() => picker.api().setControl(host))
      onCleanup(() => {
        if (picker.view()[0].control === host) picker.api().setControl(null)
      })
    })
  }
}

/**
 * A button that opens the popup. It is named "Choose date", or "Change date, Saturday, November 7,
 * 2026" once a date is chosen; `aria-disabled` while the picker is read only. Apply it to a
 * `button` inside the control.
 */
@Directive({
  selector:
    '[hamurDatePickerTrigger], [hamurMonthPickerTrigger], [hamurYearPickerTrigger], [hamurTimePickerTrigger]',
  exportAs: 'hamurDatePickerTrigger',
})
export class DatePickerTrigger extends PopoverTrigger {
  protected partHooks(): PartHooks {
    const picker = pickerOf(this)
    return withAdded(
      {
        props: () => {
          const [state, options] = picker.view()
          return { disabled: isPickerDisabled(state, options) || this.disabled() }
        },
      },
      () => {
        if (!picker.ready()) return {}
        picker.view()
        const { disabled: _disabled, ...props } = getPickerTriggerProps(
          picker.instance(),
          this.disabled(),
        ) as Record<string, unknown>
        return props
      },
    )
  }

  constructor() {
    super()
    const picker = pickerOf(this)
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    effect((onCleanup) => {
      untracked(() => picker.api().setTrigger(host))
      onCleanup(() => picker.api().setTrigger(null))
    })
  }
}

/**
 * Renders the popup in a `div` appended to the container while it is mounted: `Popover.Portal`.
 * Apply it to an `ng-template`.
 */
@Directive({
  selector:
    'ng-template[hamurDatePickerPortal], ng-template[hamurMonthPickerPortal], ng-template[hamurYearPickerPortal], ng-template[hamurTimePickerPortal]',
  exportAs: 'hamurDatePickerPortal',
  providers: [providePopupPortal(() => DatePickerPortal)],
})
export class DatePickerPortal extends PopoverPortal {}

/**
 * Positions the popup against the control (the field and the trigger together), aligned to its
 * start. Apply it to a `div` inside the portal.
 */
@Directive({
  selector:
    '[hamurDatePickerPositioner], [hamurMonthPickerPositioner], [hamurYearPickerPositioner], [hamurTimePickerPositioner]',
  exportAs: 'hamurDatePickerPositioner',
  providers: [
    providePopupPositioner(() => DatePickerPositioner),
    provideDefaultInputs(PopoverPositioner, { align: 'start' }),
  ],
})
export class DatePickerPositioner extends PopoverPositioner {
  protected partHooks(): PartHooks {
    const picker = pickerOf(this)
    return { defaults: { anchor: () => getPickerAnchor(picker.view()[0]) ?? null } }
  }

  constructor() {
    super()
    pickerOf(this)
  }
}

/**
 * The dialog that holds the calendar and the presets. It is named "Choose date" unless named.
 * Focus moves to the highlighted day when it opens, and returns to the trigger (or to the segment
 * Alt+Down was pressed on) when it closes; Alt+Up closes it. Apply it to a `div` inside the
 * positioner.
 */
@Directive({
  selector:
    '[hamurDatePickerPopup], [hamurMonthPickerPopup], [hamurYearPickerPopup], [hamurTimePickerPopup]',
  exportAs: 'hamurDatePickerPopup',
})
export class DatePickerPopup extends PopoverPopup {
  // The consumer's names, read before the part writes the host (its effects run later).
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly labelledBy = this.hostElement.getAttribute('aria-labelledby') ?? undefined
  private readonly ariaLabel = this.hostElement.getAttribute('aria-label') ?? undefined

  private popupProps() {
    const picker = pickerOf(this)
    picker.view()
    return getPickerPopupProps(picker.instance(), {
      'aria-label': this.ariaLabel,
      'aria-labelledby': this.labelledBy,
      initialFocus: this.initialFocus(),
      finalFocus: this.finalFocus(),
    })
  }

  protected partHooks(): PartHooks {
    const picker = pickerOf(this)
    return withAdded(
      {
        props: () => {
          const { initialFocus, finalFocus } = this.popupProps()
          return { initialFocus, finalFocus }
        },
      },
      () => ({
        'aria-label': this.popupProps()['aria-label'],
        onKeyDown: (event: KeyboardEvent) => picker.api().popupKeyDown(event),
      }),
    )
  }

  constructor() {
    super()
    pickerOf(this)
  }
}

/**
 * The calendar of the popup: `Calendar.Root` (or `RangeCalendar.Root` in a range picker) wired to
 * the picker's value, limits, locale and visible month. Its content is the Calendar parts. It takes
 * no part in the Field: the control already submits and validates the value. Apply it to a `div`.
 */
@Directive({
  selector: '[hamurDatePickerCalendar], [hamurMonthPickerCalendar], [hamurYearPickerCalendar]',
  exportAs: 'hamurDatePickerCalendar',
  providers: [...provideCalendarOwner(() => DatePickerCalendar), ...provideMutedField(false)],
})
export class DatePickerCalendar extends CalendarRootBase {
  readonly className = input<ClassNameInput<CalendarRootState>>(undefined)
  readonly styleFn = input<StyleInput<CalendarRootState>>(undefined)

  // The consumer's name, read before the part writes the host (its effects run later).
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly hasName =
    this.hostElement.hasAttribute('aria-label') || this.hostElement.hasAttribute('aria-labelledby')
  private readonly picker = pickerOf(this)
  private readonly props = computed(() => {
    const [state, options] = this.picker.view()
    return getPickerCalendarProps(this.picker.instance(), this.hasName, [state, options])
  })

  /** The Root the parts inside read: an instance of the primitive of the picker's unit and kind. */
  readonly fieldRoot = createRoot(
    CALENDAR_PRIMITIVES[
      `${pickerShapeOf(this.picker.root.primitive).unit}${
        pickerShapeOf(this.picker.root.primitive).range ? '-range' : ''
      }` as keyof typeof CALENDAR_PRIMITIVES
    ],
  )

  protected readonly part = injectPart(
    this.fieldRoot.primitive,
    'root',
    this,
    injectCalendarRoot(this.fieldRoot.primitive, this, {
      root: this.fieldRoot,
      options: () => {
        const { mode: _mode, unit: _unit, 'aria-label': _label, ...rest } = this.props()
        return rest
      },
    }),
  )
  readonly state = this.part.state as Signal<CalendarRootState>

  constructor() {
    super()
    // The Root has no `aria-label` attribute of its own: the popup's name is written unless the template names it.
    effect(() => {
      const label = this.props()['aria-label'] as string | undefined
      untracked(() => {
        if (label) this.hostElement.setAttribute('aria-label', label)
      })
    })
  }
}

/** Closes the popup: `Popover.Close`. Apply it to a `button`. */
@Directive({
  selector:
    '[hamurDatePickerClose], [hamurMonthPickerClose], [hamurYearPickerClose], [hamurTimePickerClose]',
  exportAs: 'hamurDatePickerClose',
})
export class DatePickerClose extends PopoverClose {}
