<script setup lang="ts">
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { MaskedInput, MaskedInputGuide, MaskedInputInput } from '@/components/ui/masked-input'
</script>

<template>
  <Field class="w-64">
    <FieldLabel>Phone number</FieldLabel>
    <MaskedInput name="phone" mask="(999) 999-9999" default-value="555123">
      <MaskedInputInput autocomplete="tel-national" />
      <MaskedInputGuide />
    </MaskedInput>
    <FieldDescription>10-digit phone number</FieldDescription>
  </Field>
</template>
