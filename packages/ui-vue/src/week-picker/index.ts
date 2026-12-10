import { defineComponent, h, inject, onMounted, onUpdated, provide, watch } from 'vue'
import type { PropType, VNode } from 'vue'
import type { ChangeEventDetails, DateString, Week, WeekPickerLabels } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import {
  WeekPickerFieldLink,
  getWeekPickerCalendarProps,
  getWeekPickerCloseLabel,
  getWeekPickerPopupAttrs,
  getWeekPickerTriggerAttrs,
  getWeekPickerValueLabel,
  weekPickerModel,
  weekPickerPrimitive,
} from '@hamur/ui-dom/week-picker'
import type { WeekPickerApi } from '@hamur/ui-dom/week-picker'
import { useBaseUiId, useFieldContext, useFormContext, useLabelableContext } from '../internals'
import { createPickerRoot, provideMutedField, usePopoverOptions } from '../picker-primitive'
import {
  PopoverClose,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTrigger,
} from '../popover'
import { createParts, instanceKey, modelChange, useOption, withoutModels } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { toFieldLike, toLabelableLike, useHiddenInput } from '../primitive-form'
import type { InputRef } from '../primitive-form'
import { elementProps } from '../valuePopup'
import { WeekCalendarHiddenInputKey, WeekCalendarRoot } from '../week-calendar/parts'
import type { WeekCalendarRootChangeEventDetails } from '../week-calendar/parts'

export type WeekPickerRootChangeEventReason = 'pointer' | 'keyboard'

export type WeekPickerRootChangeEventDetails = WeekCalendarRootChangeEventDetails

export type WeekPickerRootOpenChangeEventReason =
  | 'trigger-press'
  | 'outside-press'
  | 'escape-key'
  | 'close-press'
  | 'focus-out'
  | 'imperative-action'
  | 'item-press'
  | 'none'

export type WeekPickerRootOpenChangeEventDetails =
  ChangeEventDetails<WeekPickerRootOpenChangeEventReason> & { preventUnmountOnClose(): void }

export type WeekPickerVisibleMonthChangeEventDetails = ChangeEventDetails<
  'pointer' | 'keyboard' | 'none'
>

export interface WeekPickerValueState {
  placeholder: boolean
}

export type { WeekPickerLabels }

const OUTSIDE =
  'Base UI: WeekPickerRootContext is missing. WeekPicker parts must be placed within <WeekPicker.Root>.'

const weekApi = (instance: AnyInstance) => instance.api as unknown as WeekPickerApi
const selectModel = (state: unknown, options: unknown) => weekPickerModel(state, options)
const selectValue = (state: { value: unknown }) => state.value
const selectField = (state: { field: unknown }) => state.field
const selectLabelledBy = (state: { labelledBy: unknown }) => state.labelledBy

const weekPickerRoot: RootCapability<{ inputRef?: InputRef | undefined }> = {
  props: { inputRef: { type: [Object, Function] as PropType<InputRef>, default: undefined } },
  outside: OUTSIDE,
  before(props, attrs) {
    const popover = usePopoverOptions()
    const onVisibleMonthChange = modelChange(props, attrs, 'visibleMonth')
    return () => ({ ...popover(), onVisibleMonthChange })
  },
  setup(instance, props) {
    const field = useFieldContext()
    const form = useFormContext()
    const labelable = toLabelableLike(useLabelableContext())
    const link = new WeekPickerFieldLink(instance)
    const generated = useBaseUiId()
    const value = useOption(instance, selectValue)
    const input = () =>
      ({
        id: generated.value,
        field: toFieldLike(field),
        form,
        labelable,
        scope: undefined,
        legendId: undefined,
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
    const hiddenInput = useHiddenInput(
      instance,
      field.validation,
      () => props.inputRef as InputRef | undefined,
      'hiddenInput',
      true,
    )
    return {
      attrs(rest) {
        void value.value
        latest = input()
        link.write(latest)
        return withoutModels(rest, ['visibleMonth'])
      },
      after: () => [hiddenInput({}, {})],
    }
  },
}

/**
 * Groups all parts of a field with a week calendar popup. It renders no element. The value is the
 * week's first day as an ISO 8601 string such as `'2026-11-08'`; any day is read as the first day
 * of its week.
 */
export const WeekPickerRoot = /* @__PURE__ */ createPickerRoot<
  typeof weekPickerPrimitive,
  DateString
>(weekPickerPrimitive, 'WeekPickerRoot', 'week', weekPickerRoot, true)

const injectPicker = () => {
  const instance = inject<AnyInstance | null>(instanceKey(weekPickerPrimitive), null)
  if (!instance) throw new Error(OUTSIDE)
  return instance
}

function callListener(listener: unknown, event: Event) {
  for (const fn of ([] as unknown[]).concat(listener ?? [])) (fn as (event: Event) => void)(event)
}

/**
 * A button that shows the chosen week and opens the popup. Inside a Field it is named by the
 * Field's label and its own text.
 * Renders a `<button>` element.
 */
export const WeekPickerTrigger = /* @__PURE__ */ defineComponent({
  name: 'WeekPickerTrigger',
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
      weekApi(instance).setTrigger(element)
    }
    return () => {
      void useOption(instance, selectModel).value
      void useOption(instance, selectField).value
      void useOption(instance, selectLabelledBy).value
      const { disabled, ...triggerAttrs } = getWeekPickerTriggerAttrs(instance, {
        'aria-label': attrs['aria-label'] as string | undefined,
        'aria-labelledby': attrs['aria-labelledby'] as string | undefined,
        disabled: props.disabled,
      })
      return h(
        PopoverTrigger as any,
        {
          ...triggerAttrs,
          ...attrs,
          ...(props.id === undefined ? {} : { id: props.id }),
          render: props.render,
          nativeButton: props.nativeButton,
          disabled: disabled as boolean | undefined,
          onFocus(event: FocusEvent) {
            callListener(attrs.onFocus, event)
            weekApi(instance).triggerFocus()
          },
          onBlur(event: FocusEvent) {
            callListener(attrs.onBlur, event)
            weekApi(instance).triggerBlur(event.relatedTarget as Element | null)
          },
          ref: setRef,
        },
        slots,
      )
    }
  },
})

const valueLife: PartLife<{}, { default?: (week: Week | null) => VNode[] }> = (instance, props) => {
  const model = useOption(instance, selectModel)
  return {
    children: (slot) => () =>
      slot
        ? (slot as any)(model.value.week)
        : [getWeekPickerValueLabel(model.value, props.placeholder) as unknown as VNode],
  }
}

const weekPickerParts = createParts(weekPickerPrimitive, { value: 'span' }, weekPickerRoot, {
  value: valueLife,
})

/**
 * The chosen week as text ("Week 46, Nov 8 – 14, 2026"), or the placeholder when none is chosen.
 * Renders a `<span>` element.
 */
export const WeekPickerValue = weekPickerParts.Value

/**
 * Positions the popup against the trigger.
 * Renders a `<div>` element.
 */
export const WeekPickerPositioner = /* @__PURE__ */ defineComponent({
  name: 'WeekPickerPositioner',
  inheritAttrs: false,
  props: {
    align: {
      type: String as PropType<'start' | 'center' | 'end'>,
      default: 'start',
    },
  },
  setup(props, { attrs, slots, expose }) {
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
 * The dialog that holds the week calendar, named "Choose week" unless you name it. Focus moves to
 * the calendar's tab stop week when it opens and returns to the trigger when it closes.
 * Renders a `<div>` element.
 */
export const WeekPickerPopup = /* @__PURE__ */ defineComponent({
  name: 'WeekPickerPopup',
  inheritAttrs: false,
  props: {
    ...elementProps,
    initialFocus: { type: null as unknown as PropType<any>, default: undefined },
    finalFocus: { type: null as unknown as PropType<any>, default: undefined },
  },
  setup(props, { attrs, slots, expose }) {
    const instance = injectPicker()
    let element: { $el?: unknown } | null = null
    expose({
      get $el() {
        return element?.$el ?? null
      },
    })
    return () => {
      void useOption(instance, selectModel).value
      const popup = getWeekPickerPopupAttrs(instance, {
        'aria-label': attrs['aria-label'] as string | undefined,
        'aria-labelledby': attrs['aria-labelledby'] as string | undefined,
        initialFocus: props.initialFocus,
        finalFocus: props.finalFocus,
      })
      return h(
        PopoverPopup as any,
        {
          'aria-label': popup['aria-label'],
          ...attrs,
          render: props.render,
          initialFocus: popup.initialFocus,
          finalFocus: popup.finalFocus,
          onBlur(event: FocusEvent) {
            callListener(attrs.onBlur, event)
            weekApi(instance).popupBlur(
              event.currentTarget as Element,
              event.relatedTarget as Element | null,
            )
          },
          ref: (value: any) => {
            element = value
          },
        },
        slots,
      )
    }
  },
})

/**
 * The calendar of the popup: `WeekCalendar.Root` wired to the picker's value, limits, rule and
 * visible month. Compose it with the `WeekCalendar` parts. It takes no part in the Field: the
 * picker already submits and validates the value.
 * Renders a `<div>` element.
 */
export const WeekPickerCalendar = /* @__PURE__ */ defineComponent({
  name: 'WeekPickerCalendar',
  inheritAttrs: false,
  setup(_props, { attrs, slots, expose }) {
    const instance = injectPicker()
    provideMutedField()
    provide(WeekCalendarHiddenInputKey, false)
    let element: { $el?: unknown } | null = null
    expose({
      get $el() {
        return element?.$el ?? null
      },
    })
    return () => {
      void useOption(instance, selectModel).value
      const named = attrs['aria-label'] != null || attrs['aria-labelledby'] != null
      const { 'aria-label': label, ...picked } = getWeekPickerCalendarProps(instance, named)
      return h(
        WeekCalendarRoot as any,
        {
          'aria-label': label,
          ...attrs,
          ...picked,
          ref: (value: any) => {
            element = value
          },
        },
        slots,
      )
    }
  },
})

/**
 * A button that closes the popup, named "Close" unless you name it.
 * Renders a `<button>` element.
 */
export const WeekPickerClose = /* @__PURE__ */ defineComponent({
  name: 'WeekPickerClose',
  inheritAttrs: false,
  props: {
    ...elementProps,
    disabled: { type: Boolean, default: false },
    nativeButton: { type: Boolean, default: true },
  },
  setup(props, { attrs, slots }) {
    const instance = injectPicker()
    return () =>
      h(
        PopoverClose as any,
        {
          'aria-label': getWeekPickerCloseLabel(
            useOption(instance, selectModel).value,
            attrs as Record<string, string | undefined>,
          ),
          ...attrs,
          render: props.render,
          disabled: props.disabled,
          nativeButton: props.nativeButton,
        },
        slots,
      )
  },
})

export { PopoverPortal as WeekPickerPortal }

export const WeekPicker = {
  Root: WeekPickerRoot,
  Trigger: WeekPickerTrigger,
  Value: WeekPickerValue,
  Portal: PopoverPortal,
  Positioner: WeekPickerPositioner,
  Popup: WeekPickerPopup,
  Calendar: WeekPickerCalendar,
  Close: WeekPickerClose,
}
