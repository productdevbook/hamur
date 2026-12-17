<script lang="ts">
  import {
    TimeRangePicker,
    TimeRangePickerClear,
    TimeRangePickerColumn,
    TimeRangePickerColumnLabel,
    TimeRangePickerColumns,
    TimeRangePickerControl,
    TimeRangePickerInput,
    TimeRangePickerList,
    TimeRangePickerPopup,
    TimeRangePickerPortal,
    TimeRangePickerPositioner,
    TimeRangePickerSeparator,
    TimeRangePickerTrigger,
  } from '../../../svelte/time-range-picker'

  let { onValueChange, columns = false }: { onValueChange?: (value: unknown) => void; columns?: boolean } = $props()
</script>

<TimeRangePicker locale="en-US" min="09:00" max="11:00" {onValueChange}>
  <TimeRangePickerControl aria-label="Shift" class="mt-7">
    <TimeRangePickerInput type="start" />
    <TimeRangePickerSeparator />
    <TimeRangePickerInput type="end" />
    <TimeRangePickerClear />
    <TimeRangePickerTrigger />
  </TimeRangePickerControl>
  <TimeRangePickerPortal>
    <TimeRangePickerPositioner>
      <TimeRangePickerPopup>
        {#if columns}
          <TimeRangePickerColumns>
            {#each ['hour', 'minute'] as const as type (type)}
              <div>
                <TimeRangePickerColumnLabel {type} />
                <TimeRangePickerColumn {type} />
              </div>
            {/each}
          </TimeRangePickerColumns>
        {:else}
          <TimeRangePickerList step={3600} />
        {/if}
      </TimeRangePickerPopup>
    </TimeRangePickerPositioner>
  </TimeRangePickerPortal>
</TimeRangePicker>
