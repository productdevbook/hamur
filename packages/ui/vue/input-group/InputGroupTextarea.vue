<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { inputGroupTextareaClassName } from '../../styles/input-group.ts'
import { cn } from '../../styles/utils.ts'
import { Textarea } from '../textarea'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <Textarea data-slot="input-group-control" :class="cn(inputGroupTextareaClassName, props.class)" />
</template>
