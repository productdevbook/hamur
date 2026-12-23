import { createSignal, Show } from 'solid-js'
import { MediaPlayer } from '@hamur/ui-solid/media-player'
import { VoiceRecorder } from '@hamur/ui-solid/voice-recorder'
import type { VoiceRecording } from '@hamur/ui-solid/voice-recorder'

const audio = (props: Record<string, unknown>) => <VoiceRecorder.Audio {...props} />

export default function VoiceRecorderHoldExample() {
  const [value, setValue] = createSignal<VoiceRecording | null>(null)
  return (
    <VoiceRecorder.Root
      class="voice-recorder"
      mode="hold"
      maxDuration={120}
      value={value()}
      onValueChange={setValue}
    >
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
        <VoiceRecorder.Time class="voice-recorder-time" type="remaining" />
      </div>
      <p class="voice-recorder-hint" aria-hidden="true">
        <span class="voice-recorder-slide-cancel">Slide back to discard</span>
        <span class="voice-recorder-slide-lock">Slide up to lock</span>
      </p>
      <VoiceRecorder.Error class="voice-recorder-error" />
      <Show when={value()}>
        {(value) => (
          <MediaPlayer.Root
            class="voice-recorder-player"
            aria-label="Your recording"
            duration={value().duration}
          >
            <MediaPlayer.Media render={audio} />
            <MediaPlayer.PlayButton class="voice-recorder-button">
              <svg class="voice-recorder-icon-play" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 5v14l11-7z" />
              </svg>
              <svg class="voice-recorder-icon-halt" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5v14M16 5v14" />
              </svg>
            </MediaPlayer.PlayButton>
            <MediaPlayer.Seek class="voice-recorder-seek">
              <MediaPlayer.SeekControl class="voice-recorder-control">
                <MediaPlayer.SeekTrack class="voice-recorder-track">
                  <MediaPlayer.SeekIndicator class="voice-recorder-indicator" />
                  <MediaPlayer.SeekThumb class="voice-recorder-thumb" />
                </MediaPlayer.SeekTrack>
              </MediaPlayer.SeekControl>
            </MediaPlayer.Seek>
            <MediaPlayer.Time class="voice-recorder-time" type="duration" />
          </MediaPlayer.Root>
        )}
      </Show>
      <VoiceRecorder.Status />
    </VoiceRecorder.Root>
  )
}
