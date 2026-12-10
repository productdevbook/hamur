<script lang="ts">
  import { DateField, DateFieldClear, DateFieldInput } from '@hamur/ui/svelte/date-field'
  import { Field, FieldLabel } from '@hamur/ui/svelte/field/index.js'
</script>

<!-- shadcn has no Date Field; its box is the Input's, its segments the text inside. -->
<Field>
  <FieldLabel>Due date</FieldLabel>
  <DateField defaultValue="2026-11-07">
    <DateFieldInput />
    <DateFieldClear />
  </DateField>
</Field>
