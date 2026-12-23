<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { VoiceRecorder } from '@hamur/ui-vue/voice-recorder'

function describe(form: HTMLFormElement) {
  const file = new FormData(form).get('message') as File
  return `message=${file.name} (${file.size} bytes, ${file.type})`
}

const sent = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  sent.value = describe(details.event.target as HTMLFormElement)
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit" @reset="sent = ''">
    <Field.Root name="message" class="field">
      <Field.Label>Voice message</Field.Label>
      <VoiceRecorder.Root class="voice-recorder" :max-duration="120" required>
        <div class="voice-recorder-bar">
          <VoiceRecorder.Trigger class="voice-recorder-button">
            <svg class="voice-recorder-icon-record" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="6" />
            </svg>
            <svg class="voice-recorder-icon-stop" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 7h10v10H7z" />
            </svg>
          </VoiceRecorder.Trigger>
          <VoiceRecorder.Pause class="voice-recorder-button">
            <svg class="voice-recorder-icon-pause" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 5v14M16 5v14" />
            </svg>
            <svg class="voice-recorder-icon-resume" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 5v14l11-7z" />
            </svg>
          </VoiceRecorder.Pause>
          <VoiceRecorder.Cancel class="voice-recorder-button">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </VoiceRecorder.Cancel>
          <VoiceRecorder.Waveform class="voice-recorder-waveform" />
          <VoiceRecorder.Time class="voice-recorder-time" />
        </div>
        <VoiceRecorder.Error class="voice-recorder-error" />
        <VoiceRecorder.Status />
      </VoiceRecorder.Root>
      <Field.Description class="muted">
        Up to two minutes. The form sends the recording as a file.
      </Field.Description>
      <Field.Error class="voice-recorder-error" match="valueMissing">
        Record a message before you send.
      </Field.Error>
    </Field.Root>
    <div class="row">
      <button class="button" type="reset">Reset</button>
      <button class="button" type="submit">Send</button>
    </div>
    <pre v-if="sent" class="voice-recorder-output">{{ sent }}</pre>
  </Form>
</template>
