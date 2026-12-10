<script lang="ts">
  import DateFieldRoot from './parts/DateFieldRoot.svelte'
  import { provideFocusInside } from './segmentFieldParts.svelte'
  import type { DateFieldRootImplProps } from './types'
  import DateTimeFieldRoot from '../date-time-field/parts/DateTimeFieldRoot.svelte'
  import MonthFieldRoot from '../month-field/parts/MonthFieldRoot.svelte'
  import TimeFieldRoot from '../time-field/parts/TimeFieldRoot.svelte'
  import YearFieldRoot from '../year-field/parts/YearFieldRoot.svelte'

  /**
   * The Root of a kind's field, for a picker's Control and a range's Inputs: the Root of the
   * kind's namespace, with the unavailable predicate under the kind's prop name.
   */
  let {
    kind,
    isDateUnavailable,
    isFocusInside,
    ref = $bindable(null),
    ...rest
  }: DateFieldRootImplProps = $props()

  provideFocusInside(() => isFocusInside)
</script>

{#if kind === 'date'}
  <DateFieldRoot {...(rest as any)} {isDateUnavailable} bind:ref />
{:else if kind === 'time'}
  <TimeFieldRoot {...(rest as any)} bind:ref />
{:else if kind === 'datetime'}
  <DateTimeFieldRoot {...(rest as any)} {isDateUnavailable} bind:ref />
{:else if kind === 'month'}
  <MonthFieldRoot {...(rest as any)} isMonthUnavailable={isDateUnavailable} bind:ref />
{:else}
  <YearFieldRoot {...(rest as any)} isYearUnavailable={isDateUnavailable} bind:ref />
{/if}
