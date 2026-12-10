<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Dialog as DialogPrimitive, type DialogBackdropProps } from '@hamur/ui-svelte/dialog'
  import { dialogOverlayClassName } from '../../styles/dialog.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DialogBackdropProps & { class?: ClassValue } = $props()
</script>

<DialogPrimitive.Backdrop
  bind:ref
  data-slot="dialog-overlay"
  class={cn(dialogOverlayClassName, className)}
  {...restProps}
/>
