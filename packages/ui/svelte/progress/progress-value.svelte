<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Progress as ProgressPrimitive,
    type ProgressValueProps,
  } from '@hamur/ui-svelte/progress'
  import { progressValueClassName } from '../../styles/progress.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ProgressValueProps & { class?: ClassValue } = $props()
</script>

<ProgressPrimitive.Value
  bind:ref
  data-slot="progress-value"
  class={cn(progressValueClassName, className)}
  {...restProps}
/>
