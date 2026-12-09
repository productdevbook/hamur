<script lang="ts">
  import { Field as FieldPrimitive, type FieldRootProps } from '@hamur/ui-svelte/field'

  // Base UI's field root: takes the field's `name`, `validate` and `validationMode`. React's
  // `render={<FormItem />}` is a `render` snippet that spreads its props on `FormItem`, so the
  // item is the field's element.
  let { ref = $bindable(null), ...restProps }: FieldRootProps = $props()
</script>

<FieldPrimitive.Root bind:ref data-slot="form-field" {...restProps} />
