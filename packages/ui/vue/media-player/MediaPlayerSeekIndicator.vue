<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-vue/media-player'
import { mediaPlayerSliderIndicatorClassName } from '../../styles/media-player.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MediaPlayerPrimitive.SeekIndicator
    data-slot="media-player-seek-indicator"
    :class="cn(mediaPlayerSliderIndicatorClassName, props.class)"
  >
    <slot />
  </MediaPlayerPrimitive.SeekIndicator>
</template>
