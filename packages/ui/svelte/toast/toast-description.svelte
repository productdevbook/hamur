<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Toast as ToastPrimitive, type ToastDescriptionProps } from '@hamur/ui-svelte/toast'
  import { toastDescriptionClassName } from '../../styles/toast.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ToastDescriptionProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['p'] | null } = $props()
</script>

<ToastPrimitive.Description
  bind:ref
  data-slot="toast-description"
  class={cn(toastDescriptionClassName, className)}
  {...restProps}
/>
