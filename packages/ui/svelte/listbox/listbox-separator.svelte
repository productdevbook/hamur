<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Listbox as ListboxPrimitive,
    type ListboxSeparatorProps,
  } from '@hamur/ui-svelte/listbox'
  import { listboxSeparatorClassName } from '../../styles/listbox.ts'
  import { cn } from '../../styles/utils.ts'
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListboxSeparatorProps & {
    class?: ClassValue
  } = $props()
</script>

<ListboxPrimitive.Separator
  bind:ref
  data-slot="listbox-separator"
  class={cn(listboxSeparatorClassName, className)}
  {...restProps}
/>
