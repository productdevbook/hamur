<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ProgressGroup as ProgressGroupPrimitive,
    type ProgressGroupTrackProps,
  } from '@hamur/ui-svelte/progress-group'
  import { progressGroupTrackClassName } from '../../styles/progress-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ProgressGroupTrackProps & { class?: ClassValue } = $props()
</script>

<ProgressGroupPrimitive.Track
  bind:ref
  data-slot="progress-group-track"
  class={cn(progressGroupTrackClassName, className)}
  {...restProps}
/>
