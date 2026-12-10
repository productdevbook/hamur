<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { Switch } from '@hamur/ui-vue/switch'
import { play } from '../play'

const values = ref<unknown>(null)
</script>

<template>
  <Form class="stack" @form-submit="(next: unknown) => (values = next)" v-bind="play('Form')">
    <Field.Root name="name" class="field">
      <Field.Label>Name</Field.Label>
      <Field.Control class="input" required placeholder="Ada Lovelace" />
      <Field.Error class="error" />
    </Field.Root>
    <Field.Root name="news" class="field">
      <Field.Label class="row">
        <Switch.Root class="switch">
          <Switch.Thumb class="thumb" />
        </Switch.Root>
        Send me the newsletter
      </Field.Label>
    </Field.Root>
    <button class="button" type="submit">Subscribe</button>
    <pre v-if="values" class="output">{{ JSON.stringify(values) }}</pre>
  </Form>
</template>
