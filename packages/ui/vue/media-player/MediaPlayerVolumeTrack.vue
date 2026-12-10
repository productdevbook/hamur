<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-vue/media-player'
import { mediaPlayerSliderTrackClassName } from '../../styles/media-player.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MediaPlayerPrimitive.VolumeTrack
    data-slot="media-player-volume-track"
    :class="cn(mediaPlayerSliderTrackClassName, props.class)"
  >
    <slot />
  </MediaPlayerPrimitive.VolumeTrack>
</template>
