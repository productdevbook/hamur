<script lang="ts">
  import {
    YearField,
    YearFieldClear,
    YearFieldInput,
  } from '#lib/components/ui/year-field/index.js'
  import { Field, FieldLabel } from '#lib/components/ui/field/index.js'
</script>

<Field>
  <FieldLabel>Birth year</FieldLabel>
  <YearField defaultValue="1990" today="2026-11-07" locale="en-US">
    <YearFieldInput />
    <YearFieldClear />
  </YearField>
</Field>
