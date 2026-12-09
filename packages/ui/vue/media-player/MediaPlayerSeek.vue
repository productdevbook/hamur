<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-vue/media-player'
import { mediaPlayerSeekClassName } from '../../styles/media-player.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MediaPlayerPrimitive.Seek
    data-slot="media-player-seek"
    :class="cn(mediaPlayerSeekClassName, props.class)"
  >
    <slot />
  </MediaPlayerPrimitive.Seek>
</template>
