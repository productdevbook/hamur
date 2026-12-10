<script lang="ts">
  import {
    DatePicker,
    DatePickerCalendar,
    DatePickerClear,
    DatePickerClose,
    DatePickerControl,
    DatePickerInput,
    DatePickerPopup,
    DatePickerPortal,
    DatePickerPositioner,
    DatePickerPreset,
    DatePickerTrigger,
  } from '../../../svelte/date-picker'

  type DateString = `${number}-${number}-${number}`

  let {
    onValueChange,
    defaultValue,
    defaultOpen,
    months,
    class: className,
  }: {
    onValueChange?: (value: DateString | null) => void
    defaultValue?: DateString
    defaultOpen?: boolean
    months?: number
    class?: string
  } = $props()
</script>

<DatePicker
  locale="en-US"
  today="2026-11-07"
  {defaultValue}
  {defaultOpen}
  visibleMonths={months}
  {onValueChange}
>
  <DatePickerControl aria-label="Due date" class={className}>
    <DatePickerInput />
    <DatePickerClear />
    <DatePickerTrigger />
  </DatePickerControl>
  <DatePickerPortal>
    <DatePickerPositioner>
      <DatePickerPopup>
        <DatePickerCalendar {months} />
        <DatePickerPreset value={(today: DateString) => today}>Today</DatePickerPreset>
        <DatePickerClose>Close</DatePickerClose>
      </DatePickerPopup>
    </DatePickerPositioner>
  </DatePickerPortal>
</DatePicker>
