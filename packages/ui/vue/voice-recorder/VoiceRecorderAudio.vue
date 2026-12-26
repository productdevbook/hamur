<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { VoiceRecorder as VoiceRecorderPrimitive } from '@hamur/ui-vue/voice-recorder'
import { voiceRecorderAudioClassName } from '../../styles/voice-recorder.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <VoiceRecorderPrimitive.Audio
    data-slot="voice-recorder-audio"
    :class="cn(voiceRecorderAudioClassName, props.class)"
  />
</template>
