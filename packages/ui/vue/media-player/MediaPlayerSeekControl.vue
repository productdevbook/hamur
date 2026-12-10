<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-vue/media-player'
import { mediaPlayerSliderControlClassName } from '../../styles/media-player.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MediaPlayerPrimitive.SeekControl
    data-slot="media-player-seek-control"
    :class="cn(mediaPlayerSliderControlClassName, props.class)"
  >
    <slot />
  </MediaPlayerPrimitive.SeekControl>
</template>
