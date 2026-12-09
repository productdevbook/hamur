<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Field as FieldPrimitive, type FieldLabelProps } from '@hamur/ui-svelte/field'
  import { fieldLabelClassName } from '../../styles/field.ts'
  import { cn } from '../../styles/utils.ts'
  import { Label } from '../label'

  // The Label item renders the Base UI field label, so its classes stay in `label`.
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FieldLabelProps & { class?: ClassValue } = $props()
</script>

<FieldPrimitive.Label
  bind:ref
  data-slot="field-label"
  class={cn(fieldLabelClassName, className)}
  {...restProps}
>
  {#snippet render(props)}
    <Label {...props} />
  {/snippet}
</FieldPrimitive.Label>
