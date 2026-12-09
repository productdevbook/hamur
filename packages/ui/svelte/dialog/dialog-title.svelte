<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Dialog as DialogPrimitive, type DialogTitleProps } from '@hamur/ui-svelte/dialog'
  import { dialogTitleClassName } from '../../styles/dialog.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DialogTitleProps & { class?: ClassValue } = $props()
</script>

<DialogPrimitive.Title
  bind:ref
  data-slot="dialog-title"
  class={cn(dialogTitleClassName, className)}
  {...restProps}
/>
