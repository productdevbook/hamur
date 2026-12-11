<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { MaskedInput } from '@hamur/ui-vue/masked-input'
import { play } from './_play'

const tokens = {
  A: { pattern: /[A-Z0-9]/, transform: (char: string) => char.toUpperCase() },
}
</script>

<template>
  <Field.Root name="gift-card" class="field">
    <Field.Label>Gift card code</Field.Label>
    <MaskedInput.Root
      class="masked-input"
      mask="AAAA-AAAA-AAAA"
      :tokens="tokens"
      overwrite
      v-bind="play('Root')"
    >
      <MaskedInput.Input
        class="input masked-input-input"
        autocomplete="off"
        v-bind="play('Input')"
      />
      <MaskedInput.Guide class="masked-input-guide" v-bind="play('Guide')" />
    </MaskedInput.Root>
    <Field.Description class="muted"
      >12 letters or digits, on the back of the card. Typing replaces the character after the
      cursor.</Field.Description
    >
  </Field.Root>
</template>
