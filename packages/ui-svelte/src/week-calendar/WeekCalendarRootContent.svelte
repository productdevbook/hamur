<script lang="ts">
  import type { Snippet } from 'svelte'
  import { weekCalendarStatus } from '@hamur/ui-dom/week-calendar'
  import Part from '../internals/Part.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { useWeekCalendarInstance } from './weekCalendarParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const status = useSelect(useWeekCalendarInstance(), weekCalendarStatus)
  const statusPart = usePart(
    'week-calendar',
    'status',
    () => ({}),
    () => ({ children: statusText }),
    { presence: false },
  )
</script>

{#snippet statusText()}{status.value}{/snippet}

{@render children?.()}<Part part={statusPart} tag="span" />
