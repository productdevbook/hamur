<script lang="ts">
  import { MonthCalendar } from '../../../svelte/month-calendar'
  import { MonthField, MonthFieldInput } from '../../../svelte/month-field'
  import {
    MonthPicker,
    MonthPickerCalendar,
    MonthPickerControl,
    MonthPickerInput,
    MonthPickerPopup,
    MonthPickerPortal,
    MonthPickerPositioner,
    MonthPickerTrigger,
  } from '../../../svelte/month-picker'
  import { MonthRangeCalendar } from '../../../svelte/month-range-calendar'
  import {
    MonthRangePicker,
    MonthRangePickerControl,
    MonthRangePickerInput,
    MonthRangePickerSeparator,
  } from '../../../svelte/month-range-picker'
  import { YearCalendar } from '../../../svelte/year-calendar'
  import { YearField, YearFieldInput } from '../../../svelte/year-field'
  import {
    YearPicker,
    YearPickerCalendar,
    YearPickerControl,
    YearPickerInput,
    YearPickerPopup,
    YearPickerPortal,
    YearPickerPositioner,
    YearPickerTrigger,
  } from '../../../svelte/year-picker'
  import { YearRangeCalendar } from '../../../svelte/year-range-calendar'
  import {
    YearRangePicker,
    YearRangePickerControl,
    YearRangePickerInput,
    YearRangePickerSeparator,
  } from '../../../svelte/year-range-picker'

  let {
    which,
    own = false,
    ...props
  }: { which: string; own?: boolean } & Record<string, any> = $props()
</script>

{#if which === 'month-calendar'}
  {#if own}
    <MonthCalendar today="2026-11-07" locale="en-US" aria-label="Billing month" {...props}>
      <span data-slot="own">own</span>
    </MonthCalendar>
  {:else}
    <MonthCalendar today="2026-11-07" locale="en-US" aria-label="Billing month" {...props} />
  {/if}
{:else if which === 'month-range-calendar'}
  <MonthRangeCalendar today="2026-11-07" locale="en-US" aria-label="Reporting period" {...props} />
{:else if which === 'year-calendar'}
  <YearCalendar today="2026-11-07" locale="en-US" aria-label="Graduation year" {...props} />
{:else if which === 'year-range-calendar'}
  <YearRangeCalendar today="2026-11-07" locale="en-US" aria-label="Seasons" {...props} />
{:else if which === 'month-field'}
  <MonthField today="2026-11-07" locale="en-US" aria-label="Expiry">
    <MonthFieldInput />
  </MonthField>
{:else if which === 'year-field'}
  <YearField today="2026-11-07" locale="en-US" aria-label="Birth year">
    <YearFieldInput />
  </YearField>
{:else if which === 'month-picker'}
  <MonthPicker today="2026-11-07" locale="en-US" {...props}>
    <MonthPickerControl aria-label="Billing month">
      <MonthPickerInput />
      <MonthPickerTrigger />
    </MonthPickerControl>
    <MonthPickerPortal>
      <MonthPickerPositioner>
        <MonthPickerPopup>
          <MonthPickerCalendar />
        </MonthPickerPopup>
      </MonthPickerPositioner>
    </MonthPickerPortal>
  </MonthPicker>
{:else if which === 'month-range-picker'}
  <MonthRangePicker today="2026-11-07" locale="en-US">
    <MonthRangePickerControl aria-label="Reporting period">
      <MonthRangePickerInput type="start" />
      <MonthRangePickerSeparator>–</MonthRangePickerSeparator>
      <MonthRangePickerInput type="end" />
    </MonthRangePickerControl>
  </MonthRangePicker>
{:else if which === 'year-range-picker'}
  <YearRangePicker today="2026-11-07" locale="en-US">
    <YearRangePickerControl aria-label="Seasons">
      <YearRangePickerInput type="start" />
      <YearRangePickerSeparator>–</YearRangePickerSeparator>
      <YearRangePickerInput type="end" />
    </YearRangePickerControl>
  </YearRangePicker>
{:else if which === 'year-picker'}
  <YearPicker today="2026-11-07" locale="en-US" {...props}>
    <YearPickerControl aria-label="Birth year">
      <YearPickerInput />
      <YearPickerTrigger />
    </YearPickerControl>
    <YearPickerPortal>
      <YearPickerPositioner>
        <YearPickerPopup>
          <YearPickerCalendar />
        </YearPickerPopup>
      </YearPickerPositioner>
    </YearPickerPortal>
  </YearPicker>
{/if}
