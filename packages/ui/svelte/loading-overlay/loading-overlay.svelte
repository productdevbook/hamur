<script lang="ts">
  import { LoadingOverlay as LoadingOverlayPrimitive } from '@hamur/ui-svelte/loading-overlay'
  import type { LoadingOverlayRootProps } from '@hamur/ui-svelte/loading-overlay'
  import { loadingOverlayClassName } from '../../styles/loading-overlay.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: LoadingOverlayRootProps & {
    class?: ClassValue
  } = $props()
</script>

<LoadingOverlayPrimitive.Root
  bind:ref
  data-slot="loading-overlay"
  class={cn(loadingOverlayClassName, className)}
  {...restProps}
/>
