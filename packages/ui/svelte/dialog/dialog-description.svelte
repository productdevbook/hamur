<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Dialog as DialogPrimitive,
    type DialogDescriptionProps,
  } from '@hamur/ui-svelte/dialog'
  import { dialogDescriptionClassName } from '../../styles/dialog.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DialogDescriptionProps & { class?: ClassValue } = $props()
</script>

<DialogPrimitive.Description
  bind:ref
  data-slot="dialog-description"
  class={cn(dialogDescriptionClassName, className)}
  {...restProps}
/>
