<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-vue/media-player'
import { mediaPlayerControlsClassName } from '../../styles/media-player.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MediaPlayerPrimitive.Controls
    data-slot="media-player-controls"
    :class="cn(mediaPlayerControlsClassName, props.class)"
  >
    <slot />
  </MediaPlayerPrimitive.Controls>
</template>
