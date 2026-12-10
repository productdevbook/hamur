<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { MaskedInput } from '@hamur/ui-vue/masked-input'
import { play } from './_play'

const withoutCountryCode = (text: string) => text.replace(/^\+1\s*/, '')
</script>

<template>
  <Field.Root name="phone" class="field">
    <Field.Label>Phone number</Field.Label>
    <MaskedInput.Root
      class="masked-input"
      mask="(999) 999-9999"
      :normalize-value="withoutCountryCode"
      v-bind="play('Root')"
    >
      <MaskedInput.Input
        class="input masked-input-input"
        autocomplete="tel-national"
        v-bind="play('Input')"
      />
      <MaskedInput.Guide class="masked-input-guide" v-bind="play('Guide')" />
    </MaskedInput.Root>
    <Field.Description class="muted">10 digits, area code first.</Field.Description>
  </Field.Root>
</template>
