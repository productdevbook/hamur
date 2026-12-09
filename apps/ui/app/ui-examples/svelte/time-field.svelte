<script lang="ts">
  import { TimeField, TimeFieldClear, TimeFieldInput } from '@/components/ui/time-field'
  import { Field, FieldLabel } from '#lib/components/ui/field/index.js'
</script>

<!-- shadcn has no Time Field; its box is the Input's, its segments the text inside. -->
<Field>
  <FieldLabel>Start time</FieldLabel>
  <TimeField defaultValue="14:30" hourCycle={12}>
    <TimeFieldInput />
    <TimeFieldClear />
  </TimeField>
</Field>
