<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Progress as ProgressPrimitive,
    type ProgressTrackProps,
  } from '@hamur/ui-svelte/progress'
  import { progressTrackClassName } from '../../styles/progress.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ProgressTrackProps & { class?: ClassValue } = $props()
</script>

<ProgressPrimitive.Track
  bind:ref
  data-slot="progress-track"
  class={cn(progressTrackClassName, className)}
  {...restProps}
/>
