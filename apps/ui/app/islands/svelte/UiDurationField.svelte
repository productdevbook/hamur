<script lang="ts">
  import { DurationField, DurationFieldClear, DurationFieldInput } from '@hamur/ui/svelte/duration-field'
  import { Field, FieldLabel } from '@hamur/ui/svelte/field/index.js'
</script>

<Field>
  <FieldLabel>Travel time</FieldLabel>
  <DurationField defaultValue="PT1H30M" granularity="minute">
    <DurationFieldInput />
    <DurationFieldClear />
  </DurationField>
</Field>
