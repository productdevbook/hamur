<script lang="ts">
  import {
    WeekPicker,
    WeekPickerCalendar,
    WeekPickerClose,
    WeekPickerPopup,
    WeekPickerPortal,
    WeekPickerPositioner,
    WeekPickerTrigger,
  } from '../../../svelte/week-picker'

  let {
    label,
    locale,
    today,
    defaultValue,
  }: {
    label: string
    locale: string
    today: `${number}-${number}-${number}`
    defaultValue: `${number}-${number}-${number}` | null
  } = $props()
</script>

<WeekPicker {locale} {today} {defaultValue}>
  <WeekPickerTrigger aria-label={label} class="mt-7" />
  <WeekPickerPortal>
    <WeekPickerPositioner>
      <WeekPickerPopup>
        <WeekPickerCalendar />
        <WeekPickerClose>Close</WeekPickerClose>
      </WeekPickerPopup>
    </WeekPickerPositioner>
  </WeekPickerPortal>
</WeekPicker>
