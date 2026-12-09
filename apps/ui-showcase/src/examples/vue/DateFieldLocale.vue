<script setup lang="ts">
import { DateField } from '@hamur/ui-vue/date-field'
import { Field } from '@hamur/ui-vue/field'
</script>

<template>
  <div class="date-field-locales">
    <Field.Root class="field">
      <Field.Label>German (de-DE)</Field.Label>
      <DateField.Root
        class="date-field"
        locale="de-DE"
        today="2026-11-07"
        default-value="2026-11-12"
      >
        <DateField.Input class="date-field-input" />
      </DateField.Root>
    </Field.Root>
    <Field.Root class="field">
      <Field.Label>Arabic, Egypt (ar-EG)</Field.Label>
      <DateField.Root
        class="date-field"
        dir="rtl"
        locale="ar-EG"
        today="2026-11-07"
        default-value="2026-11-12"
      >
        <DateField.Input class="date-field-input" />
      </DateField.Root>
    </Field.Root>
  </div>
</template>
