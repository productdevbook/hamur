<script lang="ts">
  import type { Snippet } from 'svelte'
  import { schedulerModelOf, schedulerRowHeaderText } from '@hamur/ui-dom/scheduler-primitive'
  import { useSelect } from '../internals/primitive.svelte'
  import { useSchedulerInstance, useSchedulerSection } from './schedulerParts.svelte'

  let { children, time }: { children?: Snippet | undefined; time?: string | undefined } = $props()

  const model = useSelect(useSchedulerInstance('RowHeader'), schedulerModelOf)
  const section = useSchedulerSection()
</script>

{#if children}{@render children()}{:else}{schedulerRowHeaderText(model.value, {
    time,
    section,
  })}{/if}
