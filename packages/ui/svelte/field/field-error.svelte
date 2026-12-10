<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Field as FieldPrimitive, type FieldErrorProps } from '@hamur/ui-svelte/field'
  import { fieldErrorClassName } from '../../styles/field.ts'
  import { cn } from '../../styles/utils.ts'

  // Base UI's field error: shown while the field is invalid (or as its `match` prop says).
  // shadcn's `errors` prop, a form library's error list, belongs to Form (BN-324).
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FieldErrorProps & { class?: ClassValue } = $props()
</script>

<FieldPrimitive.Error
  bind:ref
  role="alert"
  data-slot="field-error"
  class={cn(fieldErrorClassName, className)}
  {...restProps}
/>
