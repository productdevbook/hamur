<script lang="ts">
  import { MediaPlayer } from '../../src/media-player'
  import { VoiceRecorder } from '../../src/voice-recorder'
  import type { VoiceRecording } from '../../src/voice-recorder'

  let value = $state.raw<VoiceRecording | null>(null)
</script>

{#snippet audio(props: Record<string, unknown>)}
  <VoiceRecorder.Audio {...props} />
{/snippet}

<VoiceRecorder.Root data-testid="root" bind:value>
  <VoiceRecorder.Trigger data-testid="trigger" />
  <VoiceRecorder.Pause data-testid="pause" />
  <VoiceRecorder.Cancel data-testid="cancel" />
  {#if value}
    <MediaPlayer.Root data-testid="player" aria-label="Take" duration={value.duration}>
      <MediaPlayer.Media render={audio} />
      <MediaPlayer.Time data-testid="length" type="duration" />
    </MediaPlayer.Root>
  {/if}
  <VoiceRecorder.Status />
</VoiceRecorder.Root>
