<script lang="ts">
  import { Field as FieldPrimitive, type FieldControlProps } from '@hamur/ui-svelte/field'

  // Base UI's field control (an `<input>`, or the element `render` gives). The Input, Textarea,
  // Select, Checkbox and other items are field controls already and need no FormControl.
  let { ref = $bindable(null), ...restProps }: FieldControlProps = $props()
</script>

<FieldPrimitive.Control bind:ref data-slot="form-control" {...restProps} />
