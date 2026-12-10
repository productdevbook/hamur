<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { Week } from '@hamur/ui-core'
  import { getWeekPickerValueLabel } from '@hamur/ui-dom/week-picker'
  import { useSelect } from '../internals/primitive.svelte'
  import { selectWeekPickerModel, useWeekPickerInstance } from './weekPickerParts.svelte'

  let {
    children,
    placeholder,
  }: { children?: Snippet<[week: Week | null]> | undefined; placeholder?: string | undefined } =
    $props()
  const model = useSelect(useWeekPickerInstance(), selectWeekPickerModel)
</script>

{#if children}{@render children(model.value.week)}{:else}{getWeekPickerValueLabel(model.value, placeholder)}{/if}
