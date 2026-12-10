<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { SchedulerGridData } from '@hamur/ui-core'
  import { schedulerGridOf } from '@hamur/ui-dom/scheduler-primitive'
  import { useSelect } from '../internals/primitive.svelte'
  import { useSchedulerInstance } from './schedulerParts.svelte'

  let { children }: { children?: Snippet<[grid: SchedulerGridData]> | undefined } = $props()

  const grid = useSelect(useSchedulerInstance('Grid'), schedulerGridOf)
</script>

{@render children?.(grid.value)}
