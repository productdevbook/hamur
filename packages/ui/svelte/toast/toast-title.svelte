<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Toast as ToastPrimitive, type ToastTitleProps } from '@hamur/ui-svelte/toast'
  import { toastTitleClassName } from '../../styles/toast.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ToastTitleProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['h2'] | null } = $props()
</script>

<ToastPrimitive.Title
  bind:ref
  data-slot="toast-title"
  class={cn(toastTitleClassName, className)}
  {...restProps}
/>
