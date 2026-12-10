<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Listbox as ListboxPrimitive,
    type ListboxGroupLabelProps,
  } from '@hamur/ui-svelte/listbox'
  import { listboxGroupLabelClassName } from '../../styles/listbox.ts'
  import { cn } from '../../styles/utils.ts'
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListboxGroupLabelProps & {
    class?: ClassValue
  } = $props()
</script>

<ListboxPrimitive.GroupLabel
  bind:ref
  data-slot="listbox-group-label"
  class={cn(listboxGroupLabelClassName, className)}
  {...restProps}
/>
