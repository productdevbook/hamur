<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-vue/media-player'
import { mediaPlayerClassName } from '../../styles/media-player.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MediaPlayerPrimitive.Root
    data-slot="media-player"
    :class="cn(mediaPlayerClassName, props.class)"
  >
    <slot />
  </MediaPlayerPrimitive.Root>
</template>
