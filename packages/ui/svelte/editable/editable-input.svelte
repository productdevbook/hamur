<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Editable as EditablePrimitive,
    type EditableInputProps,
  } from '@hamur/ui-svelte/editable'
  import { editableInputClassName } from '../../styles/editable.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: EditableInputProps & {
    class?: ClassValue
  } = $props()
</script>

<EditablePrimitive.Input
  bind:ref
  data-slot="editable-input"
  class={cn(editableInputClassName, className)}
  {...restProps}
/>
