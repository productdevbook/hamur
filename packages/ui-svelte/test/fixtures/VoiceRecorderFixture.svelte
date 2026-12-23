<script lang="ts">
  import { Field } from '../../src/field'
  import { VoiceRecorder } from '../../src/voice-recorder'
  import type { VoiceRecording } from '../../src/voice-recorder'

  let { take }: { take: VoiceRecording } = $props()
</script>

<Field.Root name="message">
  <Field.Label>Message</Field.Label>
  <VoiceRecorder.Root data-testid="root" defaultValue={take}>
    <VoiceRecorder.Trigger />
    <VoiceRecorder.Time data-testid="time" />
    <VoiceRecorder.Waveform />
    <VoiceRecorder.Audio />
    <VoiceRecorder.Error data-testid="error" />
  </VoiceRecorder.Root>
</Field.Root>
