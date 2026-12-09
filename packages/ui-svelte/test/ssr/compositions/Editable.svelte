<script lang="ts">
  import { Editable } from '../../../src/editable'
  import { Field } from '../../../src/field'
</script>

<form>
  <Field.Root>
    <Field.Label>Display name</Field.Label>
    <Editable.Root defaultValue="Jane Doe" name="displayName">
      <Editable.Preview />
      <Editable.Input />
      <Editable.EditTrigger>Edit</Editable.EditTrigger>
      <Editable.SubmitTrigger>Save</Editable.SubmitTrigger>
      <Editable.CancelTrigger>Cancel</Editable.CancelTrigger>
    </Editable.Root>
  </Field.Root>
</form>
<Editable.Root defaultEditing placeholder="Nickname">
  <Editable.Preview />
  <Editable.Input aria-label="Nickname" />
</Editable.Root>
<p>after</p>
