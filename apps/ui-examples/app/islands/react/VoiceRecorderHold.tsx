import * as React from 'react'
import { MediaPlayer } from '@hamur/ui-react/media-player'
import { VoiceRecorder } from '@hamur/ui-react/voice-recorder'
import type { VoiceRecording } from '@hamur/ui-react/voice-recorder'

export default function VoiceRecorderHoldExample() {
  const [value, setValue] = React.useState<VoiceRecording | null>(null)
  return (
    <VoiceRecorder.Root
      className="voice-recorder"
      mode="hold"
      maxDuration={120}
      value={value}
      onValueChange={setValue}
    >
      <div className="voice-recorder-bar">
        <VoiceRecorder.Trigger className="voice-recorder-button">
          <svg className="voice-recorder-icon-record" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="6" />
          </svg>
          <svg className="voice-recorder-icon-stop" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 7h10v10H7z" />
          </svg>
        </VoiceRecorder.Trigger>
        <VoiceRecorder.Pause className="voice-recorder-button">
          <svg className="voice-recorder-icon-pause" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5v14M16 5v14" />
          </svg>
          <svg className="voice-recorder-icon-resume" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 5v14l11-7z" />
          </svg>
        </VoiceRecorder.Pause>
        <VoiceRecorder.Cancel className="voice-recorder-button">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </VoiceRecorder.Cancel>
        <VoiceRecorder.Waveform className="voice-recorder-waveform" />
        <VoiceRecorder.Time className="voice-recorder-time" type="remaining" />
      </div>
      <p className="voice-recorder-hint" aria-hidden="true">
        <span className="voice-recorder-slide-cancel">Slide back to discard</span>
        <span className="voice-recorder-slide-lock">Slide up to lock</span>
      </p>
      <VoiceRecorder.Error className="voice-recorder-error" />
      {value ? (
        <MediaPlayer.Root
          className="voice-recorder-player"
          aria-label="Your recording"
          duration={value.duration}
        >
          <MediaPlayer.Media render={<VoiceRecorder.Audio />} />
          <MediaPlayer.PlayButton className="voice-recorder-button">
            <svg className="voice-recorder-icon-play" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 5v14l11-7z" />
            </svg>
            <svg className="voice-recorder-icon-halt" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 5v14M16 5v14" />
            </svg>
          </MediaPlayer.PlayButton>
          <MediaPlayer.Seek className="voice-recorder-seek">
            <MediaPlayer.SeekControl className="voice-recorder-control">
              <MediaPlayer.SeekTrack className="voice-recorder-track">
                <MediaPlayer.SeekIndicator className="voice-recorder-indicator" />
                <MediaPlayer.SeekThumb className="voice-recorder-thumb" />
              </MediaPlayer.SeekTrack>
            </MediaPlayer.SeekControl>
          </MediaPlayer.Seek>
          <MediaPlayer.Time className="voice-recorder-time" type="duration" />
        </MediaPlayer.Root>
      ) : null}
      <VoiceRecorder.Status />
    </VoiceRecorder.Root>
  )
}
