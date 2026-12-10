<script lang="ts">
  import {
    YearField,
    YearFieldClear,
    YearFieldInput,
  } from '@hamur/ui/svelte/year-field/index.js'
  import { Field, FieldLabel } from '@hamur/ui/svelte/field/index.js'
</script>

<Field>
  <FieldLabel>Birth year</FieldLabel>
  <YearField defaultValue="1990" today="2026-11-07" locale="en-US">
    <YearFieldInput />
    <YearFieldClear />
  </YearField>
</Field>
