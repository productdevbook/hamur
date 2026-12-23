<script setup lang="ts">
import { h, shallowRef } from 'vue'
import { MediaPlayer } from '@hamur/ui-vue/media-player'
import { VoiceRecorder } from '@hamur/ui-vue/voice-recorder'
import type { VoiceRecording } from '@hamur/ui-vue/voice-recorder'
import { play } from './_play'

const audio = h(VoiceRecorder.Audio)
const value = shallowRef<VoiceRecording | null>(null)
</script>

<template>
  <VoiceRecorder.Root
    class="voice-recorder"
    v-model:value="value"
    v-bind="play('Root')"
  >
    <div class="voice-recorder-bar">
      <VoiceRecorder.Trigger class="voice-recorder-button" v-bind="play('Trigger')">
        <svg class="voice-recorder-icon-record" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="6" />
        </svg>
        <svg class="voice-recorder-icon-stop" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 7h10v10H7z" />
        </svg>
      </VoiceRecorder.Trigger>
      <VoiceRecorder.Pause class="voice-recorder-button" v-bind="play('Pause')">
        <svg class="voice-recorder-icon-pause" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 5v14M16 5v14" />
        </svg>
        <svg class="voice-recorder-icon-resume" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 5v14l11-7z" />
        </svg>
      </VoiceRecorder.Pause>
      <VoiceRecorder.Cancel class="voice-recorder-button" v-bind="play('Cancel')">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </VoiceRecorder.Cancel>
      <VoiceRecorder.Waveform class="voice-recorder-waveform" v-bind="play('Waveform')" />
      <VoiceRecorder.Time class="voice-recorder-time" v-bind="play('Time')" />
    </div>
    <VoiceRecorder.Error class="voice-recorder-error" v-bind="play('Error')" />
    <MediaPlayer.Root
      v-if="value"
      class="voice-recorder-player"
      aria-label="Your recording"
      :duration="value.duration"
    >
      <MediaPlayer.Media :render="audio" />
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
    <VoiceRecorder.Status />
  </VoiceRecorder.Root>
</template>
