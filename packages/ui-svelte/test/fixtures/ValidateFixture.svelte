<script lang="ts">
  import { Field } from '../../src/field'
</script>

<Field.Root
  validationMode="onBlur"
  validate={(value) => (value === 'bad' ? 'Not allowed' : null)}
>
  <Field.Control data-testid="control" />
  <Field.Error data-testid="error" />
</Field.Root>
