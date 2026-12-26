<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Field as FieldPrimitive } from '@hamur/ui-svelte/field'
  import { fieldItemClassName } from '../../styles/field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof FieldPrimitive.Item> = $props()
</script>

<FieldPrimitive.Item
  bind:ref
  data-slot="field-item"
  class={cn(fieldItemClassName, className)}
  {...restProps}
/>
