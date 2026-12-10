<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { MaskedInput } from '@hamur/ui-vue/masked-input'
import { play } from './_play'

const mask = '(999) 999-9999'
const value = ref('212555')
const change = ref('none yet')
function onValueChange(next: string, details: { reason: string; complete: boolean }) {
  value.value = next
  change.value = `${details.reason}, ${details.complete ? 'complete' : 'incomplete'}`
}
</script>

<template>
  <div class="stack">
    <Field.Root name="phone" class="field">
      <Field.Label>Phone number</Field.Label>
      <MaskedInput.Root
        class="masked-input"
        :mask="mask"
        :value="value"
        v-bind="play('Root')"
        @value-change="onValueChange"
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
    <div class="row">
      <button class="button" type="button" @click="value = '2125550123'">Fill</button>
      <button class="button" type="button" @click="value = ''">Clear</button>
    </div>
    <p class="muted masked-input-raw">Raw: {{ value || '(empty)' }}</p>
    <p class="muted masked-input-formatted">
      Formatted: {{ MaskedInput.format(value, mask) || '(empty)' }}
    </p>
    <p class="muted masked-input-change">Last change: {{ change }}</p>
  </div>
</template>
