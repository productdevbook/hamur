<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Field as FieldPrimitive, type FieldErrorProps } from '@hamur/ui-svelte/field'
  import { formMessageClassName } from '../../styles/form.ts'
  import { cn } from '../../styles/utils.ts'

  // Base UI's field error: the validation message or the server's error for the field's name,
  // shown while the field is invalid.
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FieldErrorProps & { class?: ClassValue } = $props()
</script>

<FieldPrimitive.Error
  bind:ref
  data-slot="form-message"
  class={cn(formMessageClassName, className)}
  {...restProps}
/>
