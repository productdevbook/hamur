<script lang="ts">
  import { Calendar } from '../../src/calendar'
  import { DatePicker } from '../../src/date-picker'
  import { DateRangePicker } from '../../src/date-range-picker'
  import type { DateRange, DateString } from '@hamur/ui-core'
  import PickerDays from './PickerDays.svelte'

  let {
    range = false,
    controlled = false,
    /** With `controlled`, the parent ignores changes and keeps its value. */
    keep = false,
    snippet = false,
    value: valueProp = null,
    onValueChange,
    onControlKeyDown,
    onPopupKeyDown,
    ...props
  }: {
    range?: boolean
    controlled?: boolean
    keep?: boolean
    snippet?: boolean
    value?: DateString | DateRange | null
    onValueChange?: (value: any, details: any) => void
    onControlKeyDown?: (event: KeyboardEvent) => void
    onPopupKeyDown?: (event: KeyboardEvent) => void
    [key: string]: unknown
  } = $props()

  // svelte-ignore state_referenced_locally
  let value = $state<any>(valueProp)
  let controlRef = $state<HTMLDivElement | null>(null)

  function handleChange(next: any, details: any) {
    onValueChange?.(next, details)
    if (!keep) {
      value = next
    }
  }
</script>

{#snippet popup(Parts: typeof DatePicker)}
  <Parts.Portal>
    <Parts.Positioner>
      <Parts.Popup data-testid="popup" onkeydown={onPopupKeyDown}>
        <Parts.Calendar>
          <Calendar.PrevButton />
          <Calendar.Heading />
          <Calendar.NextButton />
          <PickerDays />
        </Parts.Calendar>
        <Parts.Close>Close</Parts.Close>
      </Parts.Popup>
    </Parts.Positioner>
  </Parts.Portal>
{/snippet}

{#if range}
  <DateRangePicker.Root
    locale="en-US"
    today="2026-11-07"
    {...props}
    {...controlled ? { value } : {}}
    onValueChange={controlled ? handleChange : onValueChange}
  >
    <DateRangePicker.Control
      aria-label="Stay"
      data-testid="control"
      onkeydown={onControlKeyDown}
      bind:ref={controlRef}
    >
      {#if snippet}
        <DateRangePicker.Input type="start" data-testid="start">
          {#snippet children({ segments })}
            {#each segments as segment (segment.index)}
              <DateRangePicker.Segment {segment} data-testid={`start-${segment.type}`} />
            {/each}
          {/snippet}
        </DateRangePicker.Input>
      {:else}
        <DateRangePicker.Input type="start" data-testid="start" />
      {/if}
      <DateRangePicker.Separator data-testid="separator">–</DateRangePicker.Separator>
      <DateRangePicker.Input type="end" data-testid="end" />
      <DateRangePicker.Clear data-testid="clear" />
      <DateRangePicker.Trigger data-testid="trigger">Open</DateRangePicker.Trigger>
    </DateRangePicker.Control>
    {@render popup(DatePicker)}
  </DateRangePicker.Root>
{:else}
  <DatePicker.Root
    locale="en-US"
    today="2026-11-07"
    {...props}
    {...controlled ? { value } : {}}
    onValueChange={controlled ? handleChange : onValueChange}
  >
    <DatePicker.Control
      aria-label="Due date"
      data-testid="control"
      onkeydown={onControlKeyDown}
      bind:ref={controlRef}
    >
      <DatePicker.Input data-testid="input" />
      <DatePicker.Clear data-testid="clear" />
      <DatePicker.Trigger data-testid="trigger">Open</DatePicker.Trigger>
    </DatePicker.Control>
    {@render popup(DatePicker)}
  </DatePicker.Root>
{/if}
<span data-testid="value">{value == null ? '' : typeof value === 'string' ? value : `${value.start}/${value.end}`}</span>
<span data-testid="ref">{controlRef?.dataset.testid ?? ''}</span>
