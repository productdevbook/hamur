<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Toast as ToastPrimitive, type ToastContentProps } from '@hamur/ui-svelte/toast'
  import { toastContentClassName } from '../../styles/toast.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ToastContentProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ToastPrimitive.Content
  bind:ref
  data-slot="toast-content"
  class={cn(toastContentClassName, className)}
  {...restProps}
/>
