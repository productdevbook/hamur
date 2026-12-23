<script lang="ts">
  import { VoiceRecorder } from '../../../src/voice-recorder'
</script>

<VoiceRecorder.Root name="message">
  <VoiceRecorder.Trigger>Record</VoiceRecorder.Trigger>
  <VoiceRecorder.Pause />
  <VoiceRecorder.Cancel />
  <VoiceRecorder.Time />
  <VoiceRecorder.Waveform />
  <VoiceRecorder.Audio />
  <VoiceRecorder.Error />
  <VoiceRecorder.Status />
</VoiceRecorder.Root>
