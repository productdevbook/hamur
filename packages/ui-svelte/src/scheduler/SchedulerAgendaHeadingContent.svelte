<script lang="ts">
  import type { Snippet } from 'svelte'
  import { schedulerAgendaDayOf } from '@hamur/ui-dom/scheduler-primitive'
  import { useSelect } from '../internals/primitive.svelte'
  import { useSchedulerDay, useSchedulerInstance } from './schedulerParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()

  const day = useSchedulerDay()
  const label = useSelect(
    useSchedulerInstance('AgendaHeading'),
    (state, options) => schedulerAgendaDayOf(state, options, day?.date)?.label,
  )
</script>

{#if children}{@render children()}{:else if day && label.value}<time datetime={day.date}
    >{label.value}</time
  >{/if}
