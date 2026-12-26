<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { VoiceRecorder as VoiceRecorderPrimitive } from '@hamur/ui-vue/voice-recorder'
import { voiceRecorderTimeClassName } from '../../styles/voice-recorder.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <VoiceRecorderPrimitive.Time
    data-slot="voice-recorder-time"
    :class="cn(voiceRecorderTimeClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </VoiceRecorderPrimitive.Time>
</template>
