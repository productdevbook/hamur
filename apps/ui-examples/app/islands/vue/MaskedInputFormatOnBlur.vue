<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { MaskedInput } from '@hamur/ui-vue/masked-input'
import { play } from './_play'
</script>

<template>
  <Field.Root name="phone" class="field">
    <Field.Label>Phone number</Field.Label>
    <MaskedInput.Root
      class="masked-input"
      mask="(999) 999-9999"
      default-value="2125550123"
      format-on-blur
      v-bind="play('Root')"
    >
      <MaskedInput.Input
        class="input masked-input-input"
        autocomplete="tel-national"
        v-bind="play('Input')"
      />
      <MaskedInput.Guide class="masked-input-guide" v-bind="play('Guide')" />
    </MaskedInput.Root>
    <Field.Description class="muted"
      >10 digits. Type them without punctuation; the field adds it when you
      leave.</Field.Description
    >
  </Field.Root>
</template>
