<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { TextareaAutosize } from '@hamur/ui-vue/textarea-autosize'
import { play } from '../play'

const BIO =
  'Product designer in Lisbon.\nI draw interfaces.\nOff screen: tiles and trams.\nAsk me about type.'
const value = ref('')
</script>

<template>
  <div class="stack">
    <Field.Root name="bio" class="field">
      <Field.Label>Bio</Field.Label>
      <TextareaAutosize
        v-model:value="value"
        class="textarea-autosize"
        :min-rows="2"
        :max-rows="8"
        :maxlength="280"
        v-bind="play('TextareaAutosize')"
      />
      <Field.Description class="muted">{{ value.length }} of 280 characters</Field.Description>
    </Field.Root>
    <div class="row">
      <button class="button" type="button" @click="value = BIO">Fill</button>
      <button class="button" type="button" @click="value = ''">Clear</button>
    </div>
  </div>
</template>
