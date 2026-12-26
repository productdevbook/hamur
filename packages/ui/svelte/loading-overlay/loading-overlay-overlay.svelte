<script lang="ts">
  import { LoadingOverlay as LoadingOverlayPrimitive } from '@hamur/ui-svelte/loading-overlay'
  import type { LoadingOverlayOverlayProps } from '@hamur/ui-svelte/loading-overlay'
  import { loadingOverlayOverlayClassName } from '../../styles/loading-overlay.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: LoadingOverlayOverlayProps & {
    class?: ClassValue
  } = $props()
</script>

<LoadingOverlayPrimitive.Overlay
  bind:ref
  data-slot="loading-overlay-overlay"
  class={cn(loadingOverlayOverlayClassName, className)}
  {...restProps}
/>
