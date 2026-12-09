<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Field as FieldPrimitive, type FieldLabelProps } from '@hamur/ui-svelte/field'
  import { formLabelClassName } from '../../styles/form.ts'
  import { cn } from '../../styles/utils.ts'
  import { Label } from '../label'

  // The Label item renders the Base UI field label, as in the field item.
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FieldLabelProps & { class?: ClassValue } = $props()
</script>

<FieldPrimitive.Label
  bind:ref
  data-slot="form-label"
  class={cn(formLabelClassName, className)}
  {...restProps}
>
  {#snippet render(props)}
    <Label {...props} />
  {/snippet}
</FieldPrimitive.Label>
