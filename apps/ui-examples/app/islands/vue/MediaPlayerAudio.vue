<script setup lang="ts">
import { h } from 'vue'
import { MediaPlayer } from '@hamur/ui-vue/media-player'
import tone from '../../assets/media-player-tone.webm'
import { play } from './_play'

const audio = h('audio')
</script>

<template>
  <MediaPlayer.Root
    class="media-player media-player-audio"
    aria-label="Test tone"
    v-bind="play('Root')"
  >
    <MediaPlayer.Media :render="audio" :src="tone" preload="metadata" v-bind="play('Media')" />
    <MediaPlayer.Controls class="media-player-controls" v-bind="play('Controls')">
      <MediaPlayer.Seek class="media-player-seek" v-bind="play('Seek')">
        <MediaPlayer.SeekControl class="media-player-control" v-bind="play('SeekControl')">
          <MediaPlayer.SeekTrack class="media-player-track" v-bind="play('SeekTrack')">
            <MediaPlayer.SeekBuffered class="media-player-buffered" v-bind="play('SeekBuffered')" />
            <MediaPlayer.SeekIndicator
              class="media-player-indicator"
              v-bind="play('SeekIndicator')"
            />
            <MediaPlayer.SeekThumb class="media-player-thumb" v-bind="play('SeekThumb')" />
          </MediaPlayer.SeekTrack>
        </MediaPlayer.SeekControl>
      </MediaPlayer.Seek>
      <MediaPlayer.PlayButton class="media-player-button" v-bind="play('PlayButton')">
        <svg class="media-player-icon-play" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 4v16l14-8z" />
        </svg>
        <svg class="media-player-icon-pause" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 4v16M17 4v16" />
        </svg>
      </MediaPlayer.PlayButton>
      <MediaPlayer.Time class="media-player-time" v-bind="play('Time')" />
      <MediaPlayer.Time class="media-player-time" type="duration" v-bind="play('Time')" />
      <MediaPlayer.MuteButton class="media-player-button" v-bind="play('MuteButton')">
        <svg class="media-player-icon-volume" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M11 5 6 9H3v6h3l5 4zM16 9a5 5 0 0 1 0 6" />
        </svg>
        <svg class="media-player-icon-muted" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M11 5 6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6" />
        </svg>
      </MediaPlayer.MuteButton>
      <MediaPlayer.Volume class="media-player-volume" v-bind="play('Volume')">
        <MediaPlayer.VolumeControl class="media-player-control" v-bind="play('VolumeControl')">
          <MediaPlayer.VolumeTrack class="media-player-track" v-bind="play('VolumeTrack')">
            <MediaPlayer.VolumeIndicator
              class="media-player-indicator"
              v-bind="play('VolumeIndicator')"
            />
            <MediaPlayer.VolumeThumb class="media-player-thumb" v-bind="play('VolumeThumb')" />
          </MediaPlayer.VolumeTrack>
        </MediaPlayer.VolumeControl>
      </MediaPlayer.Volume>
    </MediaPlayer.Controls>
    <MediaPlayer.Error class="media-player-error" v-bind="play('Error')" />
  </MediaPlayer.Root>
</template>
