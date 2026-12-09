<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-vue/media-player'
import { mediaPlayerSliderIndicatorClassName } from '../../styles/media-player.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MediaPlayerPrimitive.VolumeIndicator
    data-slot="media-player-volume-indicator"
    :class="cn(mediaPlayerSliderIndicatorClassName, props.class)"
  >
    <slot />
  </MediaPlayerPrimitive.VolumeIndicator>
</template>
