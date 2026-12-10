<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Progress as ProgressPrimitive,
    type ProgressRootProps,
  } from '@hamur/ui-svelte/progress'
  import { progressClassName } from '../../styles/progress.ts'
  import { cn } from '../../styles/utils.ts'
  import ProgressIndicator from './progress-indicator.svelte'
  import ProgressTrack from './progress-track.svelte'

  // The root renders its children (a label, a value) and then the track and indicator, as in
  // base-vega's Progress.
  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: ProgressRootProps & { class?: ClassValue } = $props()
</script>

<ProgressPrimitive.Root
  bind:ref
  data-slot="progress"
  class={cn(progressClassName, className)}
  {...restProps}
>
  {@render children?.()}
  <ProgressTrack>
    <ProgressIndicator />
  </ProgressTrack>
</ProgressPrimitive.Root>
