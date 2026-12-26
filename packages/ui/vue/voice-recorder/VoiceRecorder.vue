<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { VoiceRecorder as VoiceRecorderPrimitive } from '@hamur/ui-vue/voice-recorder'
import { voiceRecorderClassName } from '../../styles/voice-recorder.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <VoiceRecorderPrimitive.Root
    data-slot="voice-recorder"
    :class="cn(voiceRecorderClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </VoiceRecorderPrimitive.Root>
</template>
