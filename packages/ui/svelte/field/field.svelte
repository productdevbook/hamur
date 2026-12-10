<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Field as FieldPrimitive, type FieldRootProps } from '@hamur/ui-svelte/field'
  import { fieldVariants } from '../../styles/field.ts'
  import { cn } from '../../styles/utils.ts'

  // base-vega's field is plain elements; here the parts are Base UI's Field and Fieldset, so the
  // label, description and error are wired to the control and `data-invalid`/`data-disabled` come
  // from the field's state (10 · As built, BN-320).
  let {
    ref = $bindable(null),
    class: className,
    orientation = 'vertical',
    ...restProps
  }: FieldRootProps & { class?: ClassValue } & VariantProps<typeof fieldVariants> = $props()
</script>

<FieldPrimitive.Root
  bind:ref
  role="group"
  data-slot="field"
  data-orientation={orientation}
  class={cn(fieldVariants({ orientation }), className)}
  {...restProps}
/>
