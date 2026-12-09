<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Editable as EditablePrimitive,
    type EditablePreviewProps,
  } from '@hamur/ui-svelte/editable'
  import { editablePreviewClassName } from '../../styles/editable.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: EditablePreviewProps & {
    class?: ClassValue
  } = $props()
</script>

<EditablePrimitive.Preview
  bind:ref
  data-slot="editable-preview"
  class={cn(editablePreviewClassName, className)}
  {...restProps}
/>
