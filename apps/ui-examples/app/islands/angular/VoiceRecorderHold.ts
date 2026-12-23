import { Component, signal } from '@angular/core'
import { MediaPlayer } from '@hamur/ui-angular/media-player'
import { VoiceRecorder } from '@hamur/ui-angular/voice-recorder'
import type { VoiceRecording } from '@hamur/ui-angular/voice-recorder'

@Component({
  selector: 'voice-recorder-hold-example',
  imports: [MediaPlayer, VoiceRecorder],
  template: `
    <div
      hamurVoiceRecorderRoot
      class="voice-recorder" mode="hold" [maxDuration]="120"
      (valueChange)="value.set($event.value)"
    >
      <div class="voice-recorder-bar">
        <button hamurVoiceRecorderTrigger class="voice-recorder-button">
          <svg class="voice-recorder-icon-record" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="6" />
          </svg>
          <svg class="voice-recorder-icon-stop" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 7h10v10H7z" />
          </svg>
        </button>
        <button hamurVoiceRecorderPause class="voice-recorder-button">
          <svg class="voice-recorder-icon-pause" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5v14M16 5v14" />
          </svg>
          <svg class="voice-recorder-icon-resume" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 5v14l11-7z" />
          </svg>
        </button>
        <button hamurVoiceRecorderCancel class="voice-recorder-button">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <svg hamurVoiceRecorderWaveform class="voice-recorder-waveform"></svg>
        <span hamurVoiceRecorderTime class="voice-recorder-time" type="remaining"></span>
      </div>
      <p class="voice-recorder-hint" aria-hidden="true">
        <span class="voice-recorder-slide-cancel">Slide back to discard</span>
        <span class="voice-recorder-slide-lock">Slide up to lock</span>
      </p>
      <div hamurVoiceRecorderError class="voice-recorder-error"></div>
      @if (value(); as value) {
        <div
          hamurMediaPlayerRoot
          class="voice-recorder-player"
          aria-label="Your recording"
          [fallbackDuration]="value.duration"
        >
          <audio hamurMediaPlayerMedia hamurVoiceRecorderAudio></audio>
          <button hamurMediaPlayerPlayButton class="voice-recorder-button">
            <svg class="voice-recorder-icon-play" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 5v14l11-7z" />
            </svg>
            <svg class="voice-recorder-icon-halt" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 5v14M16 5v14" />
            </svg>
          </button>
          <div hamurMediaPlayerSeek class="voice-recorder-seek">
            <div hamurMediaPlayerSeekControl class="voice-recorder-control">
              <div hamurMediaPlayerSeekTrack class="voice-recorder-track">
                <div hamurMediaPlayerSeekIndicator class="voice-recorder-indicator"></div>
                <div hamurMediaPlayerSeekThumb class="voice-recorder-thumb"></div>
              </div>
            </div>
          </div>
          <time hamurMediaPlayerTime class="voice-recorder-time" type="duration"></time>
        </div>
      }
      <div hamurVoiceRecorderStatus></div>
    </div>
  `,
})
export default class Example {
  value = signal<VoiceRecording | null>(null)
}
