<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Toast as ToastPrimitive, type ToastRootProps } from '@hamur/ui-svelte/toast'
  import { toastClassName } from '../../styles/toast.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ToastRootProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ToastPrimitive.Root
  bind:ref
  data-slot="toast"
  class={cn(toastClassName, className)}
  {...restProps}
/>
