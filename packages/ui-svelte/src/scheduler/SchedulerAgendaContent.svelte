<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { SchedulerAgendaData } from '@hamur/ui-core'
  import { schedulerAgendaOf } from '@hamur/ui-dom/scheduler-primitive'
  import { useSelect } from '../internals/primitive.svelte'
  import { useSchedulerInstance } from './schedulerParts.svelte'

  let { children }: { children?: Snippet<[agenda: SchedulerAgendaData]> | undefined } = $props()

  const agenda = useSelect(useSchedulerInstance('Agenda'), schedulerAgendaOf)
</script>

{@render children?.(agenda.value)}
