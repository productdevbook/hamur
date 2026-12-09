<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Field as FieldPrimitive, type FieldDescriptionProps } from '@hamur/ui-svelte/field'
  import { formDescriptionClassName } from '../../styles/form.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FieldDescriptionProps & { class?: ClassValue } = $props()
</script>

<FieldPrimitive.Description
  bind:ref
  data-slot="form-description"
  class={cn(formDescriptionClassName, className)}
  {...restProps}
/>
