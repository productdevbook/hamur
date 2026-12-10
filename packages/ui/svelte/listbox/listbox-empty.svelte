<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Listbox as ListboxPrimitive,
    type ListboxEmptyProps,
  } from '@hamur/ui-svelte/listbox'
  import { listboxEmptyClassName } from '../../styles/listbox.ts'
  import { cn } from '../../styles/utils.ts'
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListboxEmptyProps & {
    class?: ClassValue
  } = $props()
</script>

<ListboxPrimitive.Empty
  bind:ref
  data-slot="listbox-empty"
  class={cn(listboxEmptyClassName, className)}
  {...restProps}
/>
