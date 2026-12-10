<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getSchedulerHeaderCellText } from '@hamur/ui-core'
  import { schedulerModelOf } from '@hamur/ui-dom/scheduler-primitive'
  import { useSelect } from '../internals/primitive.svelte'
  import { useSchedulerInstance } from './schedulerParts.svelte'

  let {
    children,
    date,
    weekday,
  }: { children?: Snippet | undefined; date?: string | undefined; weekday?: number | undefined } =
    $props()

  const model = useSelect(useSchedulerInstance('HeaderCell'), schedulerModelOf)
  const text = $derived(getSchedulerHeaderCellText(model.value, { date, weekday }))
</script>

{#if children}{@render children()}{:else if text.datetime}<time datetime={text.datetime}
    >{text.short}</time
  >{:else}{text.short}{/if}
