<script lang="ts">
  import { Field, FieldDescription, FieldLabel } from '@hamur/ui/svelte/field/index.js'
  import {
    MaskedInput,
    MaskedInputGuide,
    MaskedInputInput,
  } from '@hamur/ui/svelte/masked-input/index.js'
</script>

<Field class="w-64">
  <FieldLabel>Phone number</FieldLabel>
  <MaskedInput name="phone" mask="(999) 999-9999" defaultValue="555123">
    <MaskedInputInput autocomplete="tel-national" />
    <MaskedInputGuide />
  </MaskedInput>
  <FieldDescription>10-digit phone number</FieldDescription>
</Field>
