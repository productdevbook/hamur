<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { textareaClassName } from '../../styles/textarea.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <textarea data-slot="textarea" :class="cn(textareaClassName, props.class)" />
</template>
