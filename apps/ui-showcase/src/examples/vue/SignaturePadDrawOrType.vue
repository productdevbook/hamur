<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { SignaturePad } from '@hamur/ui-vue/signature-pad'
import type { SignaturePadValue } from '@hamur/ui-vue/signature-pad'
import { Tabs } from '@hamur/ui-vue/tabs'

function sent(form: HTMLFormElement) {
  return [...new FormData(form)]
    .map(([key, value]) => {
      const text = String(value)
      return `${key}=${text.length > 40 ? `${text.slice(0, 40)}… (${text.length} characters)` : text}`
    })
    .join('&')
}

const mode = ref<string | number | null>('draw')
const typed = ref('')
const drawn = ref(false)
const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  submitted.value = sent(details.event.target as HTMLFormElement)
}
function onPadChange(value: SignaturePadValue) {
  drawn.value = value.length > 0
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Tabs.Root v-model:value="mode" class="tabs">
      <Tabs.List class="tabs-list" aria-label="How to sign">
        <Tabs.Tab class="tab" value="draw">Draw</Tabs.Tab>
        <Tabs.Tab class="tab" value="type">Type</Tabs.Tab>
        <Tabs.Indicator class="tabs-indicator" />
      </Tabs.List>
      <Tabs.Panel class="tabs-panel" value="draw" keep-mounted>
        <Field.Root name="signature" class="field">
          <Field.Label>Signature</Field.Label>
          <SignaturePad.Root
            class="signature-pad"
            :required="mode === 'draw' && typed === ''"
            @value-change="onPadChange"
          >
            <SignaturePad.Control class="signature-pad-control">
              <SignaturePad.Guide class="signature-pad-guide">×</SignaturePad.Guide>
              <SignaturePad.Strokes />
            </SignaturePad.Control>
            <SignaturePad.Undo class="button signature-pad-button">Undo</SignaturePad.Undo>
            <SignaturePad.Redo class="button signature-pad-button">Redo</SignaturePad.Redo>
            <SignaturePad.Clear class="button signature-pad-button">Clear</SignaturePad.Clear>
          </SignaturePad.Root>
          <Field.Error class="error" match="valueMissing">
            Sign here, or type your name instead.
          </Field.Error>
        </Field.Root>
      </Tabs.Panel>
      <Tabs.Panel class="tabs-panel" value="type" keep-mounted>
        <Field.Root name="typedName" class="field">
          <Field.Label>Full name</Field.Label>
          <Field.Control
            v-model:value="typed"
            class="input"
            autocomplete="name"
            :required="mode === 'type' && !drawn"
          />
          <Field.Description class="muted">
            Your typed name signs the form as a drawn signature would.
          </Field.Description>
          <Field.Error class="error" match="valueMissing">
            Type your name, or draw your signature instead.
          </Field.Error>
        </Field.Root>
      </Tabs.Panel>
    </Tabs.Root>
    <button class="button" type="submit">Sign</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
