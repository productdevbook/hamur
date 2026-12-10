<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-vue/media-player'
import { mediaPlayerVolumeClassName } from '../../styles/media-player.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MediaPlayerPrimitive.Volume
    data-slot="media-player-volume"
    :class="cn(mediaPlayerVolumeClassName, props.class)"
  >
    <slot />
  </MediaPlayerPrimitive.Volume>
</template>
