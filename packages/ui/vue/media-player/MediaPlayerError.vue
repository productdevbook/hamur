<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-vue/media-player'
import { mediaPlayerErrorClassName } from '../../styles/media-player.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

const element = () =>
  h(
    MediaPlayerPrimitive.Error,
    {
      'data-slot': 'media-player-error',
      ...attrs,
      class: cn(mediaPlayerErrorClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
