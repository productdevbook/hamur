<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Toast as ToastPrimitive, type ToastViewportProps } from '@hamur/ui-svelte/toast'
  import { toastViewportClassName } from '../../styles/toast.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ToastViewportProps & { class?: ClassValue } = $props()
</script>

<ToastPrimitive.Viewport
  bind:ref
  data-slot="toast-viewport"
  class={cn(toastViewportClassName, className)}
  {...restProps}
/>
