<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Editable as EditablePrimitive,
    type EditableRootProps,
  } from '@hamur/ui-svelte/editable'
  import { editableClassName } from '../../styles/editable.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: EditableRootProps & {
    class?: ClassValue
  } = $props()
</script>

<EditablePrimitive.Root
  bind:ref
  data-slot="editable"
  class={cn(editableClassName, className)}
  {...restProps}
/>
