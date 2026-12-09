<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Listbox as ListboxPrimitive,
    type ListboxRootProps,
  } from '@hamur/ui-svelte/listbox'
  import { listboxClassName } from '../../styles/listbox.ts'
  import { cn } from '../../styles/utils.ts'

  // No shadcn item: one name per Base UI part (docs/design/log/listbox.md).
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListboxRootProps & {
    class?: ClassValue
  } = $props()
</script>

<ListboxPrimitive.Root
  bind:ref
  data-slot="listbox"
  class={cn(listboxClassName, className)}
  {...restProps}
/>
