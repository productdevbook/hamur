<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-vue/media-player'
import { mediaPlayerSliderThumbClassName } from '../../styles/media-player.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MediaPlayerPrimitive.VolumeThumb
    data-slot="media-player-volume-thumb"
    :class="cn(mediaPlayerSliderThumbClassName, props.class)"
  >
    <slot />
  </MediaPlayerPrimitive.VolumeThumb>
</template>
