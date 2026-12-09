<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-vue/media-player'
import { mediaPlayerSeekBufferedClassName } from '../../styles/media-player.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MediaPlayerPrimitive.SeekBuffered
    data-slot="media-player-seek-buffered"
    :class="cn(mediaPlayerSeekBufferedClassName, props.class)"
  >
    <slot />
  </MediaPlayerPrimitive.SeekBuffered>
</template>
