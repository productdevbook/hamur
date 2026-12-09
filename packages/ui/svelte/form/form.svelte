<script lang="ts">
  import { Form as FormPrimitive, type FormProps } from '@hamur/ui-svelte/form'

  // shadcn's form wraps a form library; here the parts are Base UI's Form and Field, so there is
  // none. Validation (`validate`, the constraint attributes) and the server's errors
  // (`Form`'s `errors`, by field name) both reach `FormMessage` through the field (10 · As built,
  // BN-324).

  // Base UI's form: a `<form>` with `errors`, `onFormSubmit` and `validationMode`.
  let { ref = $bindable(null), ...restProps }: FormProps = $props()
</script>

<FormPrimitive bind:ref data-slot="form" {...restProps} />
