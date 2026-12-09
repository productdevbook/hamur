<script lang="ts">
  import { getWeekPickerCalendarProps } from '@hamur/ui-dom/week-picker'
  import {
    provideDefaultFieldContext,
    provideDefaultLabelableContext,
  } from '../internals/internals.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import WeekCalendarRoot from '../week-calendar/parts/WeekCalendarRoot.svelte'
  import { setWeekPickerCalendarContext } from '../week-calendar/context'
  import { useWeekPickerInstance } from './weekPickerParts.svelte'
  import type { WeekPickerCalendarProps } from './types'

  /**
   * The calendar of the popup: a `WeekCalendar.Root` wired to the picker's value, limits, rule and
   * visible month. Compose it with the `WeekCalendar` parts. It takes no part in the Field: the
   * picker's root already submits and validates the value. Renders a `<div>`.
   */
  let { ref = $bindable(null), ...rest }: WeekPickerCalendarProps = $props()

  const instance = useWeekPickerInstance()
  provideDefaultFieldContext()
  provideDefaultLabelableContext()
  setWeekPickerCalendarContext()

  const unnamed = useSelect(instance, (state, options) =>
    getWeekPickerCalendarProps(instance, false, [state, options]),
  )
  const named = useSelect(instance, (state, options) =>
    getWeekPickerCalendarProps(instance, true, [state, options]),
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

<WeekCalendarRoot aria-label={ariaLabel} {...rest} {...calendarProps} bind:ref />
