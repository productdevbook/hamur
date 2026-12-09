<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Dialog as SheetPrimitive, type DialogDescriptionProps } from '@hamur/ui-svelte/dialog'
  import { sheetDescriptionClassName } from '../../styles/sheet.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DialogDescriptionProps & { class?: ClassValue } = $props()
</script>

<SheetPrimitive.Description
  bind:ref
  data-slot="sheet-description"
  class={cn(sheetDescriptionClassName, className)}
  {...restProps}
/>
