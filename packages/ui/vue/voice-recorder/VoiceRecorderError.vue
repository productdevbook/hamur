<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { VoiceRecorder as VoiceRecorderPrimitive } from '@hamur/ui-vue/voice-recorder'
import { voiceRecorderErrorClassName } from '../../styles/voice-recorder.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <VoiceRecorderPrimitive.Error
    data-slot="voice-recorder-error"
    :class="cn(voiceRecorderErrorClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </VoiceRecorderPrimitive.Error>
</template>
