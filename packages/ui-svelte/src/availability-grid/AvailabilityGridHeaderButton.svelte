<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { AvailabilityDay } from '@hamur/ui-core'
  import {
    getAvailabilityGridDayText,
    getAvailabilityGridTimeText,
  } from '@hamur/ui-dom/availability-grid'
  import Part from '../internals/Part.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import {
    selectAvailabilityGridModel,
    useAvailabilityGridInstance,
  } from './availabilityGridParts.svelte'

  let {
    children,
    day,
    time,
  }: {
    children?: Snippet | undefined
    day?: AvailabilityDay | undefined
    time?: string | undefined
  } = $props()
  const uid = $props.id()
  const instance = useAvailabilityGridInstance()
  const model = useSelect(instance, selectAvailabilityGridModel)
  const text = $derived.by(() => {
    void model.value
    return day === undefined
      ? getAvailabilityGridTimeText(instance.state, instance.options, time)
      : getAvailabilityGridDayText(instance.state, instance.options, day)
  })
  // svelte-ignore state_referenced_locally
  const button = usePart(
    'availability-grid',
    day === undefined ? 'timeButton' : 'dayButton',
    () => (day === undefined ? { time, key: uid } : { day, key: uid }),
    () => ({ children: content }),
  )
</script>

{#snippet content()}{#if children}{@render children()}{:else}{text}{/if}{/snippet}<Part part={button} tag="button" />
