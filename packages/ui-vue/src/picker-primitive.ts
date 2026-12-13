/**
 * What the six pickers share in Vue: the Root (the Popover's Root around the picker's instance),
 * its capability (the Field side) and the parts, which read the instance of whichever of the six
 * Roots they are placed in. The Control of a single picker and the Inputs of a range are the
 * segment field Roots, the Calendar is a calendar Root, and the Trigger, Portal, Positioner, Popup
 * and Close are the Popover's.
 */
import {
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  provide,
  watch,
} from 'vue'
import type { PropType, VNode } from 'vue'
import type {
  CalendarLabels,
  ChangeEventDetails,
  DateFieldLabels,
  DatePickerLabels,
} from '@hamur/ui-core'
import type {
  AnyInstance,
  OptionsOf,
  Primitive,
  PrimitiveOptions,
} from '@hamur/ui-core/primitive/index'
import { dateRangePickerPrimitive, dateRangePickerTags } from '@hamur/ui-dom/date-range-picker'
import {
  PickerFieldLink,
  getPickerAnchor,
  getPickerCalendarProps,
  getPickerFieldKind,
  getPickerFieldProps,
  getPickerPopupProps,
  getPickerTriggerProps,
  pickerModel,
  pickerPopoverOf,
} from '@hamur/ui-dom/picker-primitive'
import type { PickerApi, PickerPopover } from '@hamur/ui-dom/picker-primitive'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import type { WeekPickerApi } from '@hamur/ui-dom/week-picker'
import { CalendarRoot } from './calendar'
import { CalendarHostKey, keyed, stateSlot } from './calendar-primitive'
import { DateFieldInput, DateFieldRoot } from './date-field'
import {
  defaultFieldContext,
  defaultLabelableContext,
  FieldKey,
  LabelableKey,
  useBaseUiId,
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useLabelableContext,
} from './internals'
import { MonthCalendarRoot } from './month-calendar'
import { MonthFieldRoot } from './month-field'
import { TimeFieldRoot } from './time-field'
import { MonthRangeCalendarRoot } from './month-range-calendar'
import {
  PopoverClose,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverRoot,
} from './popover'
import { PopoverTrigger, usePopoverRootContext } from './popover'
import { createParts, instanceKey, modelChange, useOption, withoutModels } from './primitive'
import type { PartLife, RootCapability } from './primitive'
import { toFieldLike, toLabelableLike, useHiddenInput } from './primitive-form'
import type { InputRef } from './primitive-form'
import { RangeCalendarRoot } from './range-calendar'
import { SegmentFieldHostKey } from './segment-field'
import { elementProps } from './valuePopup'
import { YearCalendarRoot } from './year-calendar'
import { YearFieldRoot } from './year-field'
import { YearRangeCalendarRoot } from './year-range-calendar'

export type DatePickerRootChangeEventReason =
  | 'type'
  | 'step'
  | 'paste'
  | 'clear'
  | 'blur'
  | 'pointer'
  | 'keyboard'
  | 'item-press'

export type DatePickerRootChangeEventDetails = ChangeEventDetails<DatePickerRootChangeEventReason>

export type DatePickerRootOpenChangeEventReason =
  | 'trigger-press'
  | 'outside-press'
  | 'escape-key'
  | 'close-press'
  | 'focus-out'
  | 'imperative-action'
  | 'item-press'
  | 'keyboard'
  | 'none'

export type DatePickerRootOpenChangeEventDetails =
  ChangeEventDetails<DatePickerRootOpenChangeEventReason> & { preventUnmountOnClose(): void }

export type DatePickerVisibleMonthChangeEventDetails = ChangeEventDetails<
  'pointer' | 'keyboard' | 'none'
>

export type DatePickerVisibleYearChangeEventDetails = ChangeEventDetails<
  'pointer' | 'keyboard' | 'none'
>

export type DatePickerViewChangeEventDetails = ChangeEventDetails<'pointer' | 'keyboard' | 'none'>

export type DatePickerUnitChangeEventReason = DatePickerRootChangeEventReason | 'none'

export type DatePickerUnitChangeEventDetails = ChangeEventDetails<DatePickerUnitChangeEventReason>

/** The labels of the picker, the field and the calendar, merged. */
export type DatePickerAllLabels = Partial<DatePickerLabels & DateFieldLabels & CalendarLabels>

export interface DatePickerPresetState {
  /** Whether the preset equals the current value. */
  selected: boolean
  /** Whether the preset is disabled. */
  disabled: boolean
}

export interface DateRangePickerClearState {
  /** Whether no segment has a value. */
  empty: boolean
  /** Whether the picker is disabled. */
  disabled: boolean
}

export interface DateRangePickerSeparatorState {}

const OUTSIDE =
  'Base UI: DatePickerRootContext is missing. DatePicker parts must be placed within <DatePicker.Root> or <DateRangePicker.Root>.'

const pickerApi = (instance: AnyInstance) => instance.api as unknown as PickerApi

const selectModel = (state: unknown, options: unknown) => pickerModel(state, options)
const selectAnchor = (state: unknown) => getPickerAnchor(state)

const memoized = <V>(make: (instance: AnyInstance) => V) => {
  const made = new WeakMap<AnyInstance, V>()
  return (instance: AnyInstance) => {
    let value = made.get(instance)
    if (value === undefined) made.set(instance, (value = make(instance)))
    return value
  }
}

const fieldSelects = memoized((instance) => ({
  single: (state: unknown, options: unknown) =>
    getPickerFieldProps(instance, undefined, [state, options]),
  start: (state: unknown, options: unknown) =>
    getPickerFieldProps(instance, 'start', [state, options]),
  end: (state: unknown, options: unknown) => getPickerFieldProps(instance, 'end', [state, options]),
}))

const calendarSelects = memoized((instance) => [
  (state: unknown, options: unknown) => getPickerCalendarProps(instance, false, [state, options]),
  (state: unknown, options: unknown) => getPickerCalendarProps(instance, true, [state, options]),
])

/** Gives the parts below the default Field and labelable contexts, so they register nothing. */
export function provideMutedField(field?: ReturnType<typeof useFieldContext>) {
  const muted = defaultFieldContext()
  if (field) {
    muted.state = field.state
    muted.disabled = field.disabled
  }
  provide(FieldKey, muted)
  provide(LabelableKey, defaultLabelableContext())
}

/** Calls a Vue listener attr (one handler or a list of them). */
function callListener(listener: unknown, event: Event) {
  for (const fn of ([] as unknown[]).concat(listener ?? [])) (fn as (event: Event) => void)(event)
}

/** The attrs without their keydown listener, which the part calls itself before its own. */
export function splitKeydown(attrs: Record<string, any>) {
  const { onKeydown, onKeyDown, ...rest } = attrs
  return { rest, keydown: onKeydown ?? onKeyDown }
}

/** The Popover's open state and store, as the options a picker's Root reads (in its `before`). */
export function usePopoverOptions() {
  const store = usePopoverRootContext()
  const open = store.use('open')
  const popover = pickerPopoverOf(store)
  return () => ({ open: open.value, popover })
}

/**
 * The capability of a picker's Root: it is inside the Popover's Root, whose open state and store
 * it reads as options, and gives the instance its Field's state (`PickerFieldLink`). It provides
 * the instance to the parts all six pickers share.
 */
export const pickerCapability: RootCapability<{ inputRef?: InputRef | undefined }> = {
  props: { inputRef: { type: [Object, Function] as PropType<InputRef>, default: undefined } },
  outside: OUTSIDE,
  before(props, attrs) {
    const popover = usePopoverOptions()
    const onVisibleMonthChange = modelChange(props, attrs, 'visibleMonth')
    const onVisibleYearChange = modelChange(props, attrs, 'visibleYear')
    return () => ({
      ...popover(),
      inputRef: props.inputRef,
      onVisibleMonthChange,
      onVisibleYearChange,
    })
  },
  setup(instance, props) {
    const field = useFieldContext()
    const form = useFormContext()
    const labelable = toLabelableLike(useLabelableContext())
    const fieldset = useFieldsetContext()
    provide(instanceKey(dateRangePickerPrimitive), instance)
    const link = new PickerFieldLink(instance)
    const generated = useBaseUiId()
    const model = useOption(instance, selectModel)
    const input = () =>
      ({
        id: generated.value,
        field: toFieldLike(field),
        form,
        labelable,
        scope: undefined,
        legendId: fieldset?.legendId.value,
      }) as unknown as GroupFieldInput
    let latest: GroupFieldInput | undefined
    const sync = () => latest && link.sync(latest)
    onMounted(sync)
    onUpdated(sync)
    watch(
      () => props.disabled || field.disabled.value,
      (disabled) => disabled && latest && link.sync(input()),
      { flush: 'pre' },
    )
    return {
      attrs(rest) {
        void model.value
        latest = input()
        link.write(latest)
        return withoutModels(rest, ['visibleMonth', 'visibleYear'])
      },
      after: () => [],
    }
  },
}

/** What the Root keeps for the Popover's handlers: the instance, once its Root has made it. */
const Capture = /* @__PURE__ */ defineComponent({
  name: 'PickerCapture',
  props: {
    primitive: { type: Object as PropType<Primitive>, required: true },
    holder: { type: Object as PropType<{ instance: AnyInstance | null }>, required: true },
  },
  setup(props, { slots }) {
    props.holder.instance = inject<AnyInstance | null>(instanceKey(props.primitive), null)
    return () => slots.default?.()
  },
})

/**
 * The props of each picker Root, declared so that `createPickerRoot` consumes them and hands them to
 * the primitive's Root, whose options they name (and so that the docs reader sees them). The
 * defaults are the primitive's: every prop is `undefined` here.
 */
const any = { type: null as unknown as PropType<any>, default: undefined }

/** What the six pickers share. */
const sharedProps = {
  value: any,
  defaultValue: any,
  onValueChange: any,
  closeOnSelect: any,
  locale: any,
  timeZone: any,
  labels: any,
  forceLeadingZeros: any,
  placeholderValue: any,
  autoAdvance: any,
  segmentRole: any,
  onIncompleteChange: any,
  disabled: any,
  readOnly: any,
  required: any,
  invalid: any,
  name: any,
  form: any,
  inputRef: any,
  min: any,
  max: any,
  today: any,
}

/** A day picker's. */
const dayProps = {
  isDateUnavailable: any,
  isDateDisabled: any,
  firstDayOfWeek: any,
  visibleMonth: any,
  onVisibleMonthChange: any,
  visibleMonths: any,
  pageBehavior: any,
  fixedWeeks: any,
  view: any,
  defaultView: any,
  onViewChange: any,
  views: any,
  columns: any,
  yearsPerPage: any,
}

/** A month picker's. */
const monthProps = {
  visibleYear: any,
  defaultVisibleYear: any,
  onVisibleYearChange: any,
  columns: any,
  yearsPerPage: any,
  isMonthUnavailable: any,
  isMonthDisabled: any,
  visibleYears: any,
  pageBehavior: any,
  view: any,
  defaultView: any,
  onViewChange: any,
  views: any,
}

/** A year picker's. */
const yearProps = {
  visibleYear: any,
  defaultVisibleYear: any,
  onVisibleYearChange: any,
  columns: any,
  yearsPerPage: any,
  isYearUnavailable: any,
  isYearDisabled: any,
}

/** A time picker's: the shared ones but `today` and `timeZone`, and its own. */
const { today: _today, timeZone: _timeZone, ...timeShared } = sharedProps
const timeProps = {
  ...timeShared,
  step: any,
  isTimeUnavailable: any,
  hourCycle: any,
  granularity: any,
  now: any,
}

/** A week picker's. */
const weekProps = {
  min: any,
  max: any,
  isWeekDisabled: any,
  isWeekUnavailable: any,
  disabled: any,
  readOnly: any,
  required: any,
  name: any,
  form: any,
  locale: any,
  weekRule: any,
  firstDayOfWeek: any,
  minimalDays: any,
  visibleMonth: any,
  onVisibleMonthChange: any,
  fixedWeeks: any,
  today: any,
  timeZone: any,
  inputRef: any,
  value: any,
  defaultValue: any,
  onValueChange: any,
  closeOnSelect: any,
  defaultVisibleMonth: any,
  highlightedWeek: any,
  onHighlightChange: any,
  labels: any,
}

/** The props of a picker's Root by kind, which `createPickerRoot` is given. */
const ROOT_PROPS = {
  date: { ...sharedProps, ...dayProps, autoComplete: any },
  'date-range': { ...sharedProps, ...dayProps },
  month: { ...sharedProps, ...monthProps, autoComplete: any },
  'month-range': { ...sharedProps, ...monthProps },
  year: { ...sharedProps, ...yearProps, autoComplete: any },
  'year-range': { ...sharedProps, ...yearProps },
  time: { ...timeProps, autoComplete: any },
  'time-range': { ...timeProps, overnight: any },
  week: { ...weekProps },
}

export interface PickerRootProps {
  open?: boolean | undefined
  defaultOpen?: boolean | undefined
  modal?: boolean | 'trap-focus' | undefined
  actionsRef?: { current: unknown } | undefined
  onOpenChange?:
    | ((open: boolean, details: DatePickerRootOpenChangeEventDetails) => void)
    | undefined
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  inputRef?: InputRef | undefined
}

/**
 * The Root of a picker's primitive inside the Popover's Root, which owns the open state; it renders
 * no element. `V` is the type of the value.
 */
export function createPickerRoot<P extends Primitive, V>(
  primitive: P,
  name: string,
  kind: keyof typeof ROOT_PROPS,
  capability: RootCapability<any> = pickerCapability,
  week = false,
) {
  const Inner = createParts(primitive, {} as never, capability).Root as any
  const Root = defineComponent({
    name,
    inheritAttrs: false,
    props: {
      ...ROOT_PROPS[kind],
      open: { type: Boolean, default: undefined },
      defaultOpen: { type: Boolean, default: false },
      modal: {
        type: [Boolean, String] as PropType<boolean | 'trap-focus'>,
        default: false,
      },
      actionsRef: { type: Object as PropType<{ current: unknown }>, default: undefined },
      onOpenChange: { type: Function as PropType<(...args: any[]) => void>, default: undefined },
      onOpenChangeComplete: {
        type: Function as PropType<(open: boolean) => void>,
        default: undefined,
      },
    },
    setup(props, { attrs, slots }) {
      const holder: { instance: AnyInstance | null } = { instance: null }
      const handleOpenChange = (open: boolean, details: any) => {
        const api = holder.instance?.api as PickerApi | WeekPickerApi | undefined
        if (api) api.openChange(open, details, props.onOpenChange)
        else props.onOpenChange?.(open, details)
      }
      const handleOpenChangeComplete = (open: boolean) => {
        if (!week && holder.instance) {
          pickerApi(holder.instance).openChangeComplete(open, props.onOpenChangeComplete)
        } else props.onOpenChangeComplete?.(open)
      }
      return () => {
        const { 'onUpdate:open': update, 'onUpdate:openOnce': updateOnce, ...rest } = attrs
        return h(
          PopoverRoot as any,
          {
            open: props.open,
            defaultOpen: props.defaultOpen,
            modal: props.modal,
            actionsRef: props.actionsRef,
            onOpenChange: handleOpenChange,
            onOpenChangeComplete: handleOpenChangeComplete,
            'onUpdate:open': update,
            'onUpdate:openOnce': updateOnce,
          },
          {
            default: () =>
              h(
                Inner,
                { ...props, ...rest },
                {
                  default: () => h(Capture, { primitive, holder }, slots),
                },
              ),
          },
        )
      }
    },
  })
  return Root as unknown as new () => {
    $props: PickerRootProps &
      Omit<
        OptionsOf<PrimitiveOptions<P>>,
        'renderer' | 'value' | 'defaultValue' | 'onValueChange' | 'open' | 'popover' | 'inputRef'
      > & {
        value?: V | null | undefined
        defaultValue?: V | null | undefined
        onValueChange?: ((value: V | null, details: any) => void) | undefined
      }
    $slots: { default?: () => VNode[] }
  }
}

const injectPicker = () => {
  const instance = inject<AnyInstance | null>(instanceKey(dateRangePickerPrimitive), null)
  if (!instance) throw new Error(OUTSIDE)
  return instance
}

const FIELD_ROOTS = {
  day: DateFieldRoot,
  month: MonthFieldRoot,
  year: YearFieldRoot,
  time: TimeFieldRoot,
} as const
const CALENDAR_ROOTS = {
  day: [CalendarRoot, RangeCalendarRoot],
  month: [MonthCalendarRoot, MonthRangeCalendarRoot],
  year: [YearCalendarRoot, YearRangeCalendarRoot],
} as const
const UNAVAILABLE = { month: 'isMonthUnavailable', year: 'isYearUnavailable' } as const

const unitOf = (instance: AnyInstance) =>
  getPickerFieldKind(instance) === 'date'
    ? 'day'
    : (getPickerFieldKind(instance) as 'month' | 'year' | 'time')

/** The props the picker's field Root takes: what the segment field does not declare is left out. */
function fieldPropsOf(instance: AnyInstance, props: Record<string, unknown>) {
  const { kind: _kind, isFocusInside: _inside, ...rest } = props
  const unit = unitOf(instance)
  if (unit === 'time') return rest
  if (unit !== 'day') {
    const { isDateUnavailable, ...others } = rest
    return { ...others, [UNAVAILABLE[unit]]: isDateUnavailable }
  }
  return rest
}

/**
 * The group that holds the field and the trigger, and the element the popup is anchored to. It is
 * the field's root: it is named by the Field label, shows the Field's validity, and counts the
 * popup as inside it, so moving focus into the calendar neither touches nor validates the field.
 * Renders a `<div>` element.
 */
export const DatePickerControl = /* @__PURE__ */ defineComponent({
  name: 'DatePickerControl',
  inheritAttrs: false,
  props: { ...elementProps, id: { type: String, default: undefined } },
  setup(props, { attrs, slots, expose }) {
    const instance = injectPicker()
    const api = pickerApi(instance)
    let root: HTMLElement | null = null
    provide(SegmentFieldHostKey, {
      isFocusInside: (element) => api.isFocusInside(element),
      onRoot: (element) => {
        root = element
        api.setControl(element)
      },
    })
    expose({
      get $el() {
        return root
      },
    })
    return () => {
      const field = useOption(instance, fieldSelects(instance).single).value
      const { rest, keydown } = splitKeydown(attrs)
      const own = fieldPropsOf(instance, field)
      return h(
        FIELD_ROOTS[unitOf(instance)] as any,
        {
          ...own,
          ...rest,
          id: props.id,
          render: props.render,
          onValueChange: own.onValueChange,
          onIncompleteChange: own.onIncompleteChange,
          onKeydown(event: KeyboardEvent) {
            callListener(keydown, event)
            api.controlKeyDown(event)
          },
        },
        slots,
      )
    }
  },
})

/**
 * A button that opens the popup. It is named "Choose date", or "Change date, Saturday, November 7,
 * 2026" once a date is chosen. It sits inside the control.
 * Renders a `<button>` element.
 */
export const DatePickerTrigger = /* @__PURE__ */ defineComponent({
  name: 'DatePickerTrigger',
  inheritAttrs: false,
  props: {
    ...elementProps,
    disabled: { type: Boolean, default: false },
    nativeButton: { type: Boolean, default: true },
    id: { type: String, default: undefined },
  },
  setup(props, { attrs, slots, expose }) {
    const instance = injectPicker()
    let element: HTMLElement | null = null
    expose({
      get $el() {
        return element
      },
    })
    const setRef = (value: any) => {
      const next = value?.$el ?? value
      element = next instanceof HTMLElement ? next : null
      pickerApi(instance).setTrigger(element)
    }
    return () => {
      void useOption(instance, selectModel).value
      const triggerProps = getPickerTriggerProps(instance, props.disabled)
      return h(
        PopoverTrigger as any,
        {
          ...triggerProps,
          ...attrs,
          id: props.id,
          render: props.render,
          nativeButton: props.nativeButton,
          disabled: triggerProps.disabled,
          ref: setRef,
        },
        slots,
      )
    }
  },
})

/**
 * Positions the popup against the control (the field and the trigger together).
 * Renders a `<div>` element.
 */
export const DatePickerPositioner = /* @__PURE__ */ defineComponent({
  name: 'DatePickerPositioner',
  inheritAttrs: false,
  props: {
    anchor: { type: null as unknown as PropType<any>, default: undefined },
    align: {
      type: String as PropType<'start' | 'center' | 'end'>,
      default: 'start',
    },
  },
  setup(props, { attrs, slots, expose }) {
    const instance = injectPicker()
    const control = useOption(instance, selectAnchor)
    let element: { $el?: unknown } | null = null
    expose({
      get $el() {
        return element?.$el ?? null
      },
    })
    return () =>
      h(
        PopoverPositioner as any,
        {
          ...attrs,
          anchor: props.anchor ?? control.value ?? undefined,
          align: props.align,
          ref: (value: any) => {
            element = value
          },
        },
        slots,
      )
  },
})

/**
 * The dialog that holds the calendar and the presets. It is named "Choose date" unless you name
 * it. Focus moves to the highlighted day when it opens, and returns to the trigger (or to the
 * segment Alt+Down was pressed on) when it closes.
 * Renders a `<div>` element.
 */
export const DatePickerPopup = /* @__PURE__ */ defineComponent({
  name: 'DatePickerPopup',
  inheritAttrs: false,
  props: {
    initialFocus: { type: null as unknown as PropType<any>, default: undefined },
    finalFocus: { type: null as unknown as PropType<any>, default: undefined },
  },
  setup(props, { attrs, slots, expose }) {
    const instance = injectPicker()
    expose({
      get $el() {
        return (instance.options as { popover?: PickerPopover }).popover?.getPopup() ?? null
      },
    })
    return () => {
      void useOption(instance, selectModel).value
      const { rest, keydown } = splitKeydown(attrs)
      const popup = getPickerPopupProps(instance, {
        'aria-label': rest['aria-label'] as string | undefined,
        'aria-labelledby': rest['aria-labelledby'] as string | undefined,
        initialFocus: props.initialFocus,
        finalFocus: props.finalFocus,
      })
      return h(
        PopoverPopup as any,
        {
          'aria-label': popup['aria-label'],
          ...rest,
          initialFocus: popup.initialFocus,
          finalFocus: popup.finalFocus,
          onKeydown(event: KeyboardEvent) {
            callListener(keydown, event)
            pickerApi(instance).popupKeyDown(event)
          },
        },
        slots,
      )
    }
  },
})

/**
 * The calendar of the popup: `Calendar.Root` (or `RangeCalendar.Root`) wired to the picker's
 * value, limits, locale and visible month. Compose it with the `Calendar` parts. It takes no part
 * in the Field: the control already submits and validates the value.
 * Renders a `<div>` element.
 */
export const DatePickerCalendar = /* @__PURE__ */ defineComponent({
  name: 'DatePickerCalendar',
  inheritAttrs: false,
  setup(_props, { attrs, slots, expose }) {
    const instance = injectPicker()
    provideMutedField()
    let componentName: string | undefined
    provide(CalendarHostKey, {
      get componentName() {
        return componentName
      },
    })
    let element: { $el?: unknown } | null = null
    expose({
      get $el() {
        return element?.$el ?? null
      },
    })
    return () => {
      const named = attrs['aria-label'] != null || attrs['aria-labelledby'] != null
      const {
        mode,
        unit,
        componentName: name,
        'aria-label': ariaLabel,
        ...calendar
      } = useOption(instance, calendarSelects(instance)[named ? 1 : 0]).value as Record<string, any>
      componentName = name
      return h(
        CALENDAR_ROOTS[(unit as 'day' | 'month' | 'year' | undefined) ?? 'day'][
          mode === 'range' ? 1 : 0
        ] as any,
        {
          'aria-label': ariaLabel,
          ...attrs,
          ...calendar,
          ref: (value: any) => {
            element = value
          },
        },
        slots,
      )
    }
  },
})

/** The Inputs: the segment field Root below the muted Field the outer part provides. */
const RangeInputField = /* @__PURE__ */ defineComponent({
  name: 'DateRangePickerInputField',
  inheritAttrs: false,
  props: {
    ...elementProps,
    type: { type: String as PropType<'start' | 'end'>, required: true },
    id: { type: String, default: undefined },
  },
  setup(props, { attrs, slots, expose }) {
    const instance = injectPicker()
    const api = pickerApi(instance)
    let root: HTMLElement | null = null
    let release: (() => void) | undefined
    onBeforeUnmount(() => release?.())
    provide(SegmentFieldHostKey, {
      isFocusInside: (element) => api.isFocusInside(element),
      onRoot: (element) => void (root = element),
      onController(controller) {
        release?.()
        release = api.registerInput(props.type, controller)
      },
    })
    expose({
      get $el() {
        return root
      },
    })
    return () => {
      const field = useOption(instance, fieldSelects(instance)[props.type]).value
      const own = fieldPropsOf(instance, field)
      return h(
        FIELD_ROOTS[unitOf(instance)] as any,
        {
          ...own,
          ...attrs,
          id: props.id,
          render: props.render,
          onValueChange: own.onValueChange,
          onIncompleteChange: own.onIncompleteChange,
        },
        { default: () => [h(DateFieldInput as any, null, slots)] },
      )
    }
  },
})

/**
 * One of the two inputs of the range: a group named "Start date" or "End date" that holds the
 * segments. An end typed before the start is not swapped: the end input is invalid and the Field
 * shows "End date is before start date". The default slot is called with `{ segments }`, as
 * `DateField.Input`'s.
 * Renders a `<div>` element.
 */
export const DateRangePickerInput = /* @__PURE__ */ defineComponent({
  name: 'DateRangePickerInput',
  inheritAttrs: false,
  props: {
    ...elementProps,
    type: {
      type: String as PropType<'start' | 'end'>,
      default: 'start',
    },
    id: { type: String, default: undefined },
  },
  setup(props, { attrs, slots, expose }) {
    const real = useFieldContext()
    provideMutedField(real)
    let element: { $el?: unknown } | null = null
    expose({
      get $el() {
        return element?.$el ?? null
      },
    })
    return () =>
      h(
        RangeInputField,
        {
          ...attrs,
          key: props.type,
          type: props.type,
          id: props.id,
          render: props.render,
          ref: (value: any) => {
            element = value
          },
        },
        slots,
      )
  },
})

const presetLife: PartLife<{}, { default?: (preset: DatePickerPresetState) => VNode[] }> = (
  _instance,
  props,
) => ({ props: keyed(props), children: stateSlot as never })

const clearLife: PartLife<
  {},
  { default?: (clear: DateRangePickerClearState) => VNode[] }
> = () => ({
  children: stateSlot as never,
})

/** A range's Control: it is its Field's control, and the validity input follows it. */
const controlLife: PartLife = (instance, props, attrs) => {
  const field = useFieldContext()
  const hidden = useHiddenInput(instance, field.validation, () => undefined, 'hiddenInput')
  return {
    props: new Proxy(props, {
      get: (target, name, receiver) =>
        name === 'id'
          ? attrs.id
          : name === 'ariaLabel'
            ? attrs['aria-label']
            : Reflect.get(target, name, receiver),
    }),
    ref: (element) => pickerApi(instance).setControl((element as HTMLElement | undefined) ?? null),
    after: () => [hidden({}, {})],
  }
}

const rangeParts = createParts(
  dateRangePickerPrimitive,
  {
    control: dateRangePickerTags.control,
    separator: dateRangePickerTags.separator,
    clear: dateRangePickerTags.clear,
    preset: dateRangePickerTags.preset,
  },
  pickerCapability,
  { control: controlLife, preset: presetLife, clear: clearLife },
)

export const DatePickerPreset = rangeParts.Preset
export const DateRangePickerControl = rangeParts.Control
export const DateRangePickerSeparator = rangeParts.Separator
export const DateRangePickerClear = rangeParts.Clear

export { PopoverPortal as DatePickerPortal, PopoverClose as DatePickerClose }
