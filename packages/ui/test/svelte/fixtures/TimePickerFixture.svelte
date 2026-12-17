<script lang="ts">
  import {
    TimePicker,
    TimePickerClear,
    TimePickerColumn,
    TimePickerColumnLabel,
    TimePickerColumns,
    TimePickerControl,
    TimePickerInput,
    TimePickerList,
    TimePickerPopup,
    TimePickerPortal,
    TimePickerPositioner,
    TimePickerTrigger,
  } from '../../../svelte/time-picker'

  let { onValueChange, columns = false }: { onValueChange?: (value: unknown) => void; columns?: boolean } = $props()
</script>

<TimePicker locale="en-US" min="09:00" max="11:00" {onValueChange}>
  <TimePickerControl aria-label="Start" class="mt-7">
    <TimePickerInput />
    <TimePickerClear />
    <TimePickerTrigger />
  </TimePickerControl>
  <TimePickerPortal>
    <TimePickerPositioner>
      <TimePickerPopup>
        {#if columns}
          <TimePickerColumns>
            {#each ['hour', 'minute'] as const as type (type)}
              <div>
                <TimePickerColumnLabel {type} />
                <TimePickerColumn {type} />
              </div>
            {/each}
          </TimePickerColumns>
        {:else}
          <TimePickerList step={3600} />
        {/if}
      </TimePickerPopup>
    </TimePickerPositioner>
  </TimePickerPortal>
</TimePicker>
