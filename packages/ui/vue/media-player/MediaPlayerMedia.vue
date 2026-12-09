<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-vue/media-player'
import { mediaPlayerMediaClassName } from '../../styles/media-player.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MediaPlayerPrimitive.Media
    data-slot="media-player-media"
    :class="cn(mediaPlayerMediaClassName, props.class)"
  >
    <slot />
  </MediaPlayerPrimitive.Media>
</template>
