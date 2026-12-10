<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import SchedulerAgendaContent from './SchedulerAgendaContent.svelte'
  import { DELEGATED, useSchedulerAgenda } from './schedulerParts.svelte'
  import type { SchedulerAgendaProps } from './types'

  /**
   * The list of the days of the agenda view. `children` is a snippet that receives the agenda's
   * data. Renders a `<div>`.
   */
  let { ref = $bindable(null), children, ...rest }: SchedulerAgendaProps = $props()

  const hooked = useSchedulerAgenda(() => ({}), () => rest)
  const part = usePart(
    'scheduler',
    'agenda',
    hooked.slot,
    () => ({ ...hooked.rest(), children: content }),
    { ref: (node) => (ref = node as typeof ref), props: () => DELEGATED },
  )
</script>

{#snippet content()}<SchedulerAgendaContent {children} />{/snippet}<Part {part} tag="div" />
