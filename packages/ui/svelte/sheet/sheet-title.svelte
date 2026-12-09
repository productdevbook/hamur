<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Dialog as SheetPrimitive, type DialogTitleProps } from '@hamur/ui-svelte/dialog'
  import { sheetTitleClassName } from '../../styles/sheet.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DialogTitleProps & { class?: ClassValue } = $props()
</script>

<SheetPrimitive.Title
  bind:ref
  data-slot="sheet-title"
  class={cn(sheetTitleClassName, className)}
  {...restProps}
/>
