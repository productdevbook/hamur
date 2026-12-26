<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Toast as ToastPrimitive } from '@hamur/ui-svelte/toast'
  import { toastPositionerClassName } from '../../styles/toast.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof ToastPrimitive.Positioner> = $props()
</script>

<ToastPrimitive.Positioner
  bind:ref
  data-slot="toast-positioner"
  class={cn(toastPositionerClassName, className)}
  {...restProps}
/>
