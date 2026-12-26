<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Toast as ToastPrimitive } from '@hamur/ui-svelte/toast'
  import { toastArrowClassName } from '../../styles/toast.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof ToastPrimitive.Arrow> = $props()
</script>

<ToastPrimitive.Arrow
  bind:ref
  data-slot="toast-arrow"
  class={cn(toastArrowClassName, className)}
  {...restProps}
/>
