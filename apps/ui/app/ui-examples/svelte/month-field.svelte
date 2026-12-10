<script lang="ts">
  import {
    MonthField,
    MonthFieldClear,
    MonthFieldInput,
  } from '#lib/components/ui/month-field/index.js'
  import { Field, FieldLabel } from '#lib/components/ui/field/index.js'
</script>

<Field>
  <FieldLabel>Card expiry</FieldLabel>
  <MonthField defaultValue="2028-04" today="2026-11-07" locale="en-US">
    <MonthFieldInput />
    <MonthFieldClear />
  </MonthField>
</Field>
