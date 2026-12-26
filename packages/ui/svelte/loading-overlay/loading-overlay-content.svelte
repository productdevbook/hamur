<script lang="ts">
  import { LoadingOverlay as LoadingOverlayPrimitive } from '@hamur/ui-svelte/loading-overlay'
  import type { LoadingOverlayContentProps } from '@hamur/ui-svelte/loading-overlay'
  import { loadingOverlayContentClassName } from '../../styles/loading-overlay.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: LoadingOverlayContentProps & {
    class?: ClassValue
  } = $props()
</script>

<LoadingOverlayPrimitive.Content
  bind:ref
  data-slot="loading-overlay-content"
  class={cn(loadingOverlayContentClassName, className)}
  {...restProps}
/>
