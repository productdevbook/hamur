<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { VoiceRecorder as VoiceRecorderPrimitive } from '@hamur/ui-vue/voice-recorder'
import { voiceRecorderWaveformClassName } from '../../styles/voice-recorder.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <VoiceRecorderPrimitive.Waveform
    data-slot="voice-recorder-waveform"
    :class="cn(voiceRecorderWaveformClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </VoiceRecorderPrimitive.Waveform>
</template>
