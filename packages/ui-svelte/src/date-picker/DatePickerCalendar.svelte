<script lang="ts">
  import { getPickerCalendarProps } from '@hamur/ui-dom/picker-primitive'
  import CalendarRootImpl from '../calendar/CalendarRootImpl.svelte'
  import {
    provideDefaultFieldContext,
    provideDefaultLabelableContext,
  } from '../internals/internals.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import { usePickerInstance } from './pickerParts.svelte'
  import type { DatePickerCalendarProps } from './types'

  /**
   * The calendar of the popup: `Calendar.Root` (or `RangeCalendar.Root`) wired to the picker's
   * value, limits, locale and visible month. Compose it with the `Calendar` parts. It takes no
   * part in the Field: the control already submits and validates the value. Renders a `<div>`.
   */
  let { ref = $bindable(null), ...rest }: DatePickerCalendarProps = $props()

  const instance = usePickerInstance()
  // The calendar registers nothing in the Field and is not named by its label.
  provideDefaultFieldContext()
  provideDefaultLabelableContext()

  const unnamed = useSelect(instance, (state, options) =>
    getPickerCalendarProps(instance, false, [state, options]),
  )
  const named = useSelect(instance, (state, options) =>
    getPickerCalendarProps(instance, true, [state, options]),
  )
  const calendar = $derived(
    rest['aria-label'] != null || rest['aria-labelledby'] != null ? named.value : unnamed.value,
  )
  const ariaLabel = $derived(calendar['aria-label'] as string | undefined)
  const calendarProps = $derived.by(() => {
    const { 'aria-label': _label, ...props } = calendar
    return props
  })
</script>

<CalendarRootImpl aria-label={ariaLabel} {...rest} {...calendarProps} bind:ref mode={calendarProps.mode as any} />
